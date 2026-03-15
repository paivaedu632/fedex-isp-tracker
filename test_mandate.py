import requests
import json
import os
from dotenv import load_dotenv

load_dotenv()

BASE_URL = "http://localhost:8000"
STATION_ID = "c18bb254-317f-48c9-819e-a49eded3c9fa"
AUTH_TOKEN = STATION_ID

def test_mandate():
    print("--- 🚨 TESTING MANDATE SERVICE 🚨 ---")
    
    # 1. Fetch ISPs to find one to mandate
    print(f"Fetching ISPs for station {STATION_ID}...")
    headers = {"Authorization": f"Bearer {AUTH_TOKEN}"}
    resp = requests.get(f"{BASE_URL}/api/stations/{STATION_ID}/isps", headers=headers)
    
    if resp.status_code != 200:
        print(f"❌ Failed to fetch ISPs: {resp.status_code}")
        return

    isps = resp.json()
    if not isps:
        print("❌ No ISPs found in database. Run a hunt first.")
        return

    # Find VOID TRUCKING or any inactive ISP
    target_isp = next((i for i in isps if "VOID" in i["legal_name"]), isps[0])
    isp_id = target_isp["id"]
    legal_name = target_isp["legal_name"]
    
    print(f"Targeting ISP: {legal_name} ({isp_id})")
    print(f"Subscription Status: {target_isp['subscription_status']}")
    
    # 2. Trigger Mandate
    print(f"Sending mandate to {legal_name}...")
    mandate_resp = requests.post(f"{BASE_URL}/api/isps/{isp_id}/mandate", headers=headers)
    
    if mandate_resp.status_code == 200:
        result = mandate_resp.json()
        print(f"✅ MANDATE SENT SUCCESSFULLY")
        print(f"Status: {result.get('status')}")
        print(f"Checkout URL: {result.get('checkout_url')}")
    else:
        print(f"❌ MANDATE FAILED: {mandate_resp.status_code}")
        print(mandate_resp.text)

if __name__ == "__main__":
    test_mandate()
