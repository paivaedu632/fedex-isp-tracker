from fastapi import FastAPI, HTTPException, Request, Depends, BackgroundTasks, Path
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from scraper import FMCSAScraper
from forensics import ForensicAnalyzer
import uvicorn
import os
import stripe
import jwt
from uuid import UUID
from datetime import datetime
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

# --- CLIENT INITIALIZATION (CRASH LOUDLY) ---
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError("FATAL: SUPABASE_URL and SUPABASE_KEY must be set. Refusing to start blind.")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

stripe.api_key = os.getenv("STRIPE_SECRET_KEY")
STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET")
STRIPE_PRICE_ID_ISP = os.getenv("STRIPE_PRICE_ID_ISP")

if not STRIPE_PRICE_ID_ISP:
    print("WARNING: STRIPE_PRICE_ID_ISP is not set. Checkout URLs will be broken.")


app = FastAPI(
    title="FedEx ISP Tracker API",
    version="1.1",
    description="Automated DOT Medical Card Compliance and Risk Forensics for FedEx Ground Hubs."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3002", "http://127.0.0.1:3000", "http://127.0.0.1:3002"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

scraper = FMCSAScraper()
forensics = ForensicAnalyzer()


# --- AUTHENTICATION DEPENDENCY ---
# Two modes:
# 1. MVP/Dev: Bearer <uuid> (any UUID passes, for local testing)
# 2. Production: Bearer <supabase_jwt> (decoded and verified)

async def verify_auth(request: Request) -> dict:
    """
    Validates the Authorization header.
    In production mode (SUPABASE_JWT_SECRET set), decodes a real JWT.
    In dev mode, accepts a raw UUID as the user identity.
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or malformed Authorization header.")

    token = auth_header[7:]  # Strip "Bearer "

    if SUPABASE_JWT_SECRET:
        # PRODUCTION: Decode the Supabase JWT
        try:
            payload = jwt.decode(token, SUPABASE_JWT_SECRET, algorithms=["HS256"], audience="authenticated")
            return {
                "user_id": payload.get("sub"),
                "email": payload.get("email"),
                "role": payload.get("role", "authenticated")
            }
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="Token expired.")
        except jwt.InvalidTokenError:
            raise HTTPException(status_code=401, detail="Invalid token.")
    else:
        # DEV MODE: Accept raw UUID
        try:
            UUID(token)  # Validate it's at least a valid UUID format
        except ValueError:
            raise HTTPException(status_code=401, detail="Dev mode requires a valid UUID as Bearer token.")
        return {"user_id": token, "email": None, "role": "dev"}


def _validate_uuid(value: str, name: str = "ID") -> str:
    """Validates a string is a proper UUID format."""
    try:
        UUID(value)
        return value
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid {name} format. Expected UUID.")


# --- THE GEOFENCE HUNT (Triggered by Coordinator) ---

async def _background_hunt(zip_code: str, station_id: str):
    """Background task to hunt ISPs and run forensics."""
    try:
        # Update hunt status
        supabase.table("stations").update({
            "hunt_status": "running"
        }).eq("id", station_id).execute()

        dot_numbers = await scraper.find_isps_by_zip(zip_code)

        for dot in dot_numbers:
            try:
                # Scrape SMS + SAFER
                data = await scraper.get_carrier_data(dot)
                if not data:
                    continue

                # Virtual Office Forensics
                address = data.get('physical_address')
                power = data.get('power_units', 0)
                if address:
                    flags, penalty = forensics.analyze_address(address, power)
                    has_vo_risk = any(f in flags for f in [
                        "FORENSIC_GOOGLE_RISK_TYPE_DETECTED",
                        "FORENSIC_VIRTUAL_OFFICE_CONFIRMED",
                        "FORENSIC_SHIPPING_STORE_MATCH"
                    ])
                else:
                    has_vo_risk = False

                # Check if ISP already exists (protect subscription_status)
                existing = supabase.table("isps").select("id, subscription_status").eq("dot_number", dot).execute()

                if existing.data:
                    # UPDATE existing: Do NOT overwrite subscription_status
                    supabase.table("isps").update({
                        "station_id": station_id,
                        "legal_name": data.get("legal_name", "Unknown"),
                        "power_units": power,
                        "physical_address": address or "",
                        "driver_fitness_score": data.get("driver_fitness_score"),
                        "has_virtual_office_risk": has_vo_risk,
                        "updated_at": datetime.utcnow().isoformat()
                    }).eq("dot_number", dot).execute()
                else:
                    # INSERT new: Set subscription_status to inactive
                    supabase.table("isps").insert({
                        "station_id": station_id,
                        "legal_name": data.get("legal_name", "Unknown"),
                        "dot_number": dot,
                        "power_units": power,
                        "physical_address": address or "",
                        "driver_fitness_score": data.get("driver_fitness_score"),
                        "has_virtual_office_risk": has_vo_risk,
                        "subscription_status": "inactive"
                    }).execute()

            except Exception as e:
                print(f"ERROR processing DOT {dot}: {e}")
                continue

        # Hunt complete
        supabase.table("stations").update({
            "hunt_status": "done"
        }).eq("id", station_id).execute()

    except Exception as e:
        print(f"HUNT FAILED for station {station_id}: {e}")
        try:
            supabase.table("stations").update({
                "hunt_status": "failed"
            }).eq("id", station_id).execute()
        except Exception:
            pass


@app.post("/api/stations/{station_id}/hunt")
async def start_hunt(
    station_id: str,
    zip_code: str,
    background_tasks: BackgroundTasks,
    user: dict = Depends(verify_auth)  # FIX #2: Hunt now requires auth
):
    """Coordinator initiates a hunt for ISPs in their zip code."""
    _validate_uuid(station_id, "station_id")

    # Verify the station exists
    station = supabase.table("stations").select("id").eq("id", station_id).execute()
    if not station.data:
        raise HTTPException(status_code=404, detail="Station not found.")

    background_tasks.add_task(_background_hunt, zip_code, station_id)
    return {"status": "Hunt initiated", "zip_code": zip_code, "station_id": station_id}


# --- STATION COORDINATOR ENDPOINTS ---

@app.get("/api/stations/{station_id}/isps")
async def get_station_isps(station_id: str, user: dict = Depends(verify_auth)):
    """Coordinator Dashboard: List all ISPs and their compliance status."""
    _validate_uuid(station_id, "station_id")
    response = supabase.table("isps").select("*").eq("station_id", station_id).execute()
    return response.data


@app.get("/api/stations/{station_id}/status")
async def get_hunt_status(station_id: str, user: dict = Depends(verify_auth)):
    """Check the status of the last hunt for a station."""
    _validate_uuid(station_id, "station_id")
    response = supabase.table("stations").select("hunt_status").eq("id", station_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Station not found.")
    return {"station_id": station_id, "hunt_status": response.data[0].get("hunt_status", "idle")}


# --- ISP PAYWALL & COMPLIANCE ENDPOINTS ---

@app.get("/api/isps/{isp_id}/dashboard")
async def get_isp_dashboard(isp_id: str, user: dict = Depends(verify_auth)):
    """ISP Dashboard: Checks if they are locked out or allowed to upload cards."""
    _validate_uuid(isp_id, "isp_id")

    resp = supabase.table("isps").select(
        "subscription_status, dot_number, legal_name, driver_fitness_score"
    ).eq("id", isp_id).execute()

    if not resp.data:
        raise HTTPException(status_code=404, detail="ISP not found")

    isp_data = resp.data[0]

    # THE PAYWALL
    if isp_data["subscription_status"] != "active":
        checkout_url = f"https://buy.stripe.com/{STRIPE_PRICE_ID_ISP}?client_reference_id={isp_id}" if STRIPE_PRICE_ID_ISP else None
        return JSONResponse(status_code=402, content={
            "error": "PAYMENT_REQUIRED",
            "message": "Your DOT Medical Card compliance tracking is locked.",
            "checkout_url": checkout_url,
            "data": isp_data
        })

    # Active: Return drivers
    drivers_resp = supabase.table("drivers").select("*").eq("isp_id", isp_id).execute()
    return {
        "isp": isp_data,
        "drivers": drivers_resp.data
    }


# --- STRIPE WEBHOOKS (THE TOLLBOOTH REWIRED) ---

@app.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    """Handles ISP SaaS Subscriptions ($49/mo)."""
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=500, detail="Stripe webhook secret not configured.")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid Stripe signature.")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload.")

    event_type = event['type']

    if event_type == 'checkout.session.completed':
        session = event['data']['object']
        isp_id = session.get('client_reference_id')
        sub_id = session.get('subscription')
        cust_id = session.get('customer')

        if isp_id:
            supabase.table("isps").update({
                "subscription_status": "active",
                "stripe_customer_id": cust_id,
                "stripe_subscription_id": sub_id,
                "updated_at": datetime.utcnow().isoformat()  # FIX #4: Real timestamp
            }).eq("id", isp_id).execute()
            print(f"ISP {isp_id} UNLOCKED via Stripe.")

    # FIX #5: Correct Stripe event types
    elif event_type == 'customer.subscription.updated':
        sub = event['data']['object']
        sub_id = sub.get('id')
        status = sub.get('status')

        if status in ['past_due', 'canceled', 'unpaid', 'incomplete_expired']:
            supabase.table("isps").update({
                "subscription_status": "inactive",
                "updated_at": datetime.utcnow().isoformat()
            }).eq("stripe_subscription_id", sub_id).execute()
            print(f"Subscription {sub_id} LOCKED (status: {status}).")
        elif status == 'active':
            supabase.table("isps").update({
                "subscription_status": "active",
                "updated_at": datetime.utcnow().isoformat()
            }).eq("stripe_subscription_id", sub_id).execute()
            print(f"Subscription {sub_id} reactivated.")

    elif event_type == 'customer.subscription.deleted':
        sub = event['data']['object']
        sub_id = sub.get('id')
        supabase.table("isps").update({
            "subscription_status": "inactive",
            "updated_at": datetime.utcnow().isoformat()
        }).eq("stripe_subscription_id", sub_id).execute()
        print(f"Subscription {sub_id} DELETED and LOCKED.")

    return {"received": True}


@app.get("/health")
async def health_check():
    return {
        "status": "operational",
        "version": "1.1",
        "timestamp": datetime.utcnow().isoformat()
    }

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
