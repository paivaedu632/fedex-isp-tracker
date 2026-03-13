import asyncio
from playwright.async_api import async_playwright

async def run():
    async with async_playwright() as p:
        # Using a real-looking user agent
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        url = "https://checkout.stripe.com/c/pay/cs_test_a1mnwbIS93vKec6LJQf6zpbbzdFSBu6u6rHbTREcSQuxFFeMtkTA5VevIo#fidnandhYHdWcXxpYCc%2FJ2FgY2RwaXEnKSd2cGd2ZndsdXFsamtQa2x0cGBrYHZ2QGtkZ2lgYSc%2FY2RpdmApJ2R1bE5gfCc%2FJ3VuWnFgdnFaMDRWTE48az1VZjw2UmdQb0lrYXdWT3xpaWl%2FRGtrMTxkdXxKfG5MS1d3NFNHSW1OUnVyU3VPRkNNaTAwa0swU01yckM1YjR%2FaUt8VVFyc0J8UVZtUH1CT2M1NXJxUmI8PDRJJyknY3dqaFZgd3Ngdyc%2FcXdwYCknZ2RmbmJ3anBrYUZqaWp3Jz8nJmNjY2NjYycpJ2lkfGpwcVF8dWAnPyd2bGtiaWBabHFgaCcpJ2BrZGdpYFVpZGZgbWppYWB3dic%2FcXdwYHgl"
        
        print(f"Navigating to Checkout...")
        await page.goto(url, wait_until="networkidle")
        
        print(f"Page Title: {await page.title()}")
        
        # Fill email
        await page.wait_for_selector('input#email', timeout=10000)
        await page.fill('input#email', 'edgar_test@carrierguard.com')
        print("Filled Email.")
        
        # Card Number
        await page.fill('input#cardNumber', '4242424242424242')
        print("Filled Card.")
        
        # Expiry
        await page.fill('input#cardExpiry', '1229')
        print("Filled Expiry.")
        
        # CVC
        await page.fill('input#cardCvc', '123')
        print("Filled CVC.")
        
        # Name
        await page.fill('input#billingName', 'Edgar Test')
        print("Filled Name.")
        
        # Click Subscribe
        # Finding the button by text to be safe
        subscribe_btn = page.get_by_role("button", name="Subscribe")
        await subscribe_btn.click()
        print("Clicked Subscribe. Waiting for redirect...")
        
        # Wait for redirect to health endpoint
        try:
            await page.wait_for_url("**/health**", timeout=20000)
            print(f"✅ REDIRECT SUCCESS: {page.url}")
        except Exception as e:
            print(f"❌ REDIRECT FAILED: {str(e)}")
            await page.screenshot(path="checkout_error.png")
            print("Saved error screenshot to checkout_error.png")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(run())
