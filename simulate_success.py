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
WEBHOOK_URL = "https://carrierguard-api-496886388638.us-central1.run.app/webhooks/stripe"
WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET")
SUB_ID = "sub_1SosO18Pc93WbUjLg6CxGQj4"

# 1. Construct the payload
payload_dict = {
  "id": "evt_test_success",
  "object": "event",
  "type": "invoice.payment_succeeded",
  "data": {
    "object": {
      "id": "in_test_success",
      "subscription": SUB_ID,
      "customer": "cus_test",
      "status": "paid"
    }
  }
}
payload = json.dumps(payload_dict)

# 2. Sign the payload
timestamp = str(int(time.time()))
signed_payload = f"{timestamp}.{payload}"
signature = hmac.new(
    WEBHOOK_SECRET.encode('utf-8'),
    signed_payload.encode('utf-8'),
    hashlib.sha256
).hexdigest()

sig_header = f"t={timestamp},v1={signature}"

# 3. Send the request
print(f"Sending invoice.payment_succeeded for {SUB_ID}...")
response = requests.post(
    WEBHOOK_URL,
    data=payload,
    headers={"Stripe-Signature": sig_header}
)

print(f"Status Code: {response.status_code}")
print(f"Response: {response.text}")
