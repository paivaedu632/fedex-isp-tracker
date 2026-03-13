import asyncio
from playwright.async_api import async_playwright

async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()

        print("Navigating to ISP Dashboard...")
        await page.goto("http://localhost:3002/isp/f0b60964-2c55-4a4a-8ab9-456e93deb45c", wait_until="networkidle")
        
        # Click the "Activate Compliance Tracking" button
        print("Clicking Activate button...")
        async with page.expect_navigation(wait_until="networkidle") as nav:
            await page.click("text=Activate Compliance Tracking")
        
        print(f"Navigated to: {page.url}")
        
        if "checkout.stripe.com" in page.url:
            print("Filling in Stripe Checkout...")
            # Fill email
            await page.fill("#email", "test@example.com")
            
            # Fill card number (Stripe's Elements use an iframe, but playwright can handle it if we find the iframe)
            # Actually, Playwright has a hard time with Stripe iframes directly unless using frameLocators.
            # Instead of playwright for filling Stripe, let's just trigger the success via Stripe CLI...
            pass

        await browser.close()

if __name__ == "__main__":
    asyncio.run(run())
