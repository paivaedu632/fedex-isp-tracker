import stripe
import os
from dotenv import load_dotenv

load_dotenv()
stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

if not stripe.api_key or stripe.api_key == "sk_test_placeholder":
    print("ERROR: Real STRIPE_SECRET_KEY is required in .env")
    exit(1)

tiers = [
    {
        "name": "CarrierGuard Dispatcher",
        "price": 19900,
        "limit": 300,
        "tier": "tier_1",
        "desc": "Perfect for small fleets. 300 carrier checks/mo."
    },
    {
        "name": "CarrierGuard Compliance Shield",
        "price": 49900,
        "limit": 1000,
        "tier": "tier_2",
        "desc": "Professional grade. 1,000 carrier checks/mo."
    },
    {
        "name": "CarrierGuard High Volume",
        "price": 249900,
        "limit": 10000,
        "tier": "tier_3",
        "desc": "Enterprise scale. 10,000 carrier checks/mo."
    }
]

env_updates = {}

for t in tiers:
    print(f"Creating {t['name']}...")
    
    # Check if product exists to avoid duplicates
    existing_prods = stripe.Product.list(limit=100)
    product = next((p for p in existing_prods.data if p.name == t['name']), None)
    
    if not product:
        product = stripe.Product.create(
            name=t["name"],
            description=t["desc"]
        )
    
    # Create the price
    price = stripe.Price.create(
        product=product.id,
        unit_amount=t["price"],
        currency="usd",
        recurring={"interval": "month"},
        metadata={
            "tier": t["tier"],
            "monthly_limit": t["limit"]
        }
    )
    
    env_key = f"STRIPE_PRICE_ID_{t['tier'].upper()}"
    env_updates[env_key] = price.id
    print(f"✅ Created {t['name']} | Price ID: {price.id}")

# Update .env
with open(".env", "r") as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    updated = False
    for k, v in env_updates.items():
        if line.startswith(f"{k}="):
            new_lines.append(f"{k}={v}\n")
            updated = True
            break
    if not updated:
        new_lines.append(line)

# Add any keys that weren't there
current_keys = [l.split('=')[0] for l in new_lines]
for k, v in env_updates.items():
    if k not in current_keys:
        new_lines.append(f"{k}={v}\n")

with open(".env", "w") as f:
    f.writelines(new_lines)

print("\n🚀 .env updated with real Price IDs.")
