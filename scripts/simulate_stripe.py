import stripe
import requests
import os
import time
import json
import hmac
import hashlib
from dotenv import load_dotenv

load_dotenv()

# Configuration
WEBHOOK_URL = os.getenv("WEBHOOK_URL", "http://localhost:8000/webhooks/stripe")
WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET")

# Hub/Station ID for client_reference_id
STATION_ID = "c18bb254-317f-48c9-819e-a49eded3c9fa"

def send_event(event_type, data):
    payload_dict = {
        "id": f"evt_{int(time.time())}",
        "object": "event",
        "type": event_type,
        "data": {"object": data}
    }
    payload = json.dumps(payload_dict)
    
    # Sign the payload
    timestamp = str(int(time.time()))
    signed_payload = f"{timestamp}.{payload}"
    signature = hmac.new(
        WEBHOOK_SECRET.encode('utf-8'),
        signed_payload.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    sig_header = f"t={timestamp},v1={signature}"
    
    print(f"Sending {event_type}...")
    response = requests.post(
        WEBHOOK_URL,
        data=payload,
        headers={"Stripe-Signature": sig_header}
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text}")

if __name__ == "__main__":
    if not WEBHOOK_SECRET:
        print("ERROR: STRIPE_WEBHOOK_SECRET not found in .env")
        exit(1)

    print("--- STRIPE WEBHOOK SIMULATOR ---")
    print("1. checkout.session.completed (PRO Hub)")
    print("2. checkout.session.completed (Enterprise Hub)")
    print("3. customer.subscription.deleted (Cancel everything)")
    
    choice = input("Select an event [1-3]: ")
    
    if choice == "1":
        send_event("checkout.session.completed", {
            "id": "cs_test_pro",
            "client_reference_id": STATION_ID,
            "customer": "cus_test_manager",
            "subscription": "sub_pro_123",
            "status": "complete"
        })
    elif choice == "2":
        # Note: Webhook now checks line items to confirm Enterprise
        # This simulation assumes the webhook logic will treat this as ENT
        send_event("checkout.session.completed", {
            "id": "cs_test_ent",
            "client_reference_id": STATION_ID,
            "customer": "cus_test_manager",
            "subscription": "sub_ent_123",
            "status": "complete"
        })
    elif choice == "3":
        send_event("customer.subscription.deleted", {
            "id": "sub_pro_123",
            "status": "canceled"
        })
    else:
        print("Invalid choice.")
