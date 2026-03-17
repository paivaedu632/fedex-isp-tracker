from playwright.async_api import async_playwright
from bs4 import BeautifulSoup
import asyncio
import re
from typing import Optional, Dict


class FMCSAScraper:
    BASE_URL = "https://safer.fmcsa.dot.gov/CompanySnapshot.aspx"
    SMS_URL = "https://ai.fmcsa.dot.gov/SMS/Carrier/{}/Overview.aspx"

    def __init__(self):
        self._browser = None
        self._playwright = None
        self._semaphore = asyncio.Semaphore(3)  # Max 3 concurrent pages

    async def _get_browser(self):
        """Lazy-initialize a single shared browser instance."""
        if self._browser is None or not self._browser.is_connected():
            self._playwright = await async_playwright().start()
            self._browser = await self._playwright.chromium.launch(headless=True)
        return self._browser

    async def get_carrier_data(self, dot_number: str) -> Optional[Dict]:
        async with self._semaphore:  # FIX #6: Limit concurrency
            try:
                browser = await self._get_browser()
                context = await browser.new_context(
                    user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                )
                page = await context.new_page()

                try:
                    # 1. Base SAFER Data
                    await page.goto(self.BASE_URL, timeout=30000)
                    await page.fill('[id="4"]', dot_number)
                    await page.click('input[value="Search"]')
                    await page.wait_for_load_state("networkidle")
                    content = await page.content()
                    data = self._parse_html(content)

                    if not data:
                        return None

                    # 2. The Kill Shot: Driver Fitness BASIC score from SMS
                    try:
                        await page.goto(self.SMS_URL.format(dot_number), timeout=30000)
                        await page.wait_for_load_state("networkidle")
                        sms_content = await page.content()
                        data['driver_fitness_score'] = self._parse_sms_html(sms_content)
                    except Exception as e:
                        print(f"SMS scrape failed for DOT {dot_number} (non-fatal): {e}")
                        data['driver_fitness_score'] = None

                    return data

                finally:
                    await context.close()  # Close context, NOT the browser

            except Exception as e:
                print(f"Scraping error for DOT {dot_number}: {e}")
                return None

    def _parse_html(self, html: str) -> Optional[Dict]:
        soup = BeautifulSoup(html, 'html.parser')
        text = soup.get_text()
        if "Record not found" in text or "is INACTIVE" in text:
            return None

        data = {
            "legal_name": None,
            "physical_address": None,
            "operating_status": None,
            "power_units": 0,
            "driver_fitness_score": None,
            "mcs150_date": None,
            "phone": None
        }

        for row in soup.find_all('tr'):
            cells = row.find_all(['th', 'td'])
            if len(cells) < 2:
                continue

            label = cells[0].get_text(strip=True).lower()
            value = " ".join([c.get_text(separator=" ", strip=True) for c in cells[1:]]).replace("&nbsp;", " ")

            if "legal name" in label:
                data["legal_name"] = value
            elif "status" in label:
                if "AUTHORIZED" in value.upper():
                    data["operating_status"] = "AUTHORIZED"
            elif "power units" in label:
                digits = "".join(filter(str.isdigit, value))
                data["power_units"] = int(digits) if digits else 0
            elif "mcs-150 form date" in label:
                date_match = re.search(r'(\d{2}/\d{2}/\d{4})', value)
                data["mcs150_date"] = date_match.group(1) if date_match else None
            elif "phone" in label or "telephone" in label:
                data["phone"] = value.strip()

        phys_td = soup.find('td', id="physicaladdressvalue")
        if phys_td:
            data['physical_address'] = phys_td.get_text(separator=" ", strip=True).replace("&nbsp;", " ")

        if not data["legal_name"] and not data["physical_address"]:
            return None

        return data

    def _parse_sms_html(self, html: str) -> Optional[int]:
        """Extracts the Driver Fitness BASIC percentile from the FMCSA SMS system."""
        soup = BeautifulSoup(html, 'html.parser')

        # Look for the Driver Fitness BASIC section
        metrics = soup.find_all('div', class_=re.compile(r'basic_bx', re.I))
        for block in metrics:
            if 'Driver Fitness' in block.get_text():
                match = re.search(r'(\d{1,3})%', block.get_text())
                if match:
                    return int(match.group(1))

        return None

    async def find_isps_by_zip(self, zip_code: str) -> list[str]:
        """
        Geofence Hunt: Finds DOT numbers near a FedEx Hub zip code.
        MVP: Returns mock targets. Production: Wire to FMCSA bulk data or third-party API.
        """
        print(f"Hunting for ISPs around FedEx Hub Zone {zip_code}...")
        # TODO: Replace with real data source (FMCSA CSV bulk data, or carrier search API)
        mock_targets = [
            "3956733",  # Real known DOT
            "1234567",
            "9876543"
        ]
        return mock_targets

    async def close(self):
        """Graceful shutdown of shared browser."""
        if self._browser:
            await self._browser.close()
        if self._playwright:
            await self._playwright.stop()
