from fastapi import FastAPI, HTTPException, Request, Depends, BackgroundTasks, Response, UploadFile, File
from fastapi.responses import JSONResponse
from reports import (
    generate_audit_report,
    AuditResult, RiskFinding, ScoreContributor, AddressIntelligence,
    CRITICAL_RED, WARNING_AMBER,         # ← imported once here, not inside the route
)
from fastapi.middleware.cors import CORSMiddleware
from scraper import FMCSAScraper
from forensics import ForensicAnalyzer
from ocr import OCRScanner
import shutil
import uvicorn
import os
import stripe
import resend
import jwt
from uuid import UUID
from datetime import datetime, timedelta
from dotenv import load_dotenv
from supabase import create_client, Client
from models import DriverCreate, ISP
import resend

load_dotenv()


# ══════════════════════════════════════════════════════════════════════════════
# BOOT-TIME VALIDATION — fail loudly, never silently
# ══════════════════════════════════════════════════════════════════════════════

SUPABASE_URL        = os.getenv("SUPABASE_URL")
SUPABASE_KEY        = os.getenv("SUPABASE_KEY")
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError("FATAL: SUPABASE_URL and SUPABASE_KEY must be set.")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

stripe.api_key          = os.getenv("STRIPE_SECRET_KEY")
STRIPE_WEBHOOK_SECRET   = os.getenv("STRIPE_WEBHOOK_SECRET")

# Forensic Hub Pricing
STRIPE_PRICE_ID_PRO = "price_1TBF4c8Pc93WbUjLwKdv2fkW"
STRIPE_PRICE_ID_ISP     = os.getenv("STRIPE_PRICE_ID_ISP")

resend.api_key = os.getenv("RESEND_API_KEY")

if not STRIPE_PRICE_ID_ISP:
    print("WARNING: STRIPE_PRICE_ID_ISP is not set. Checkout URLs will be broken.")

resend.api_key = os.getenv("RESEND_API_KEY")


# ══════════════════════════════════════════════════════════════════════════════
# MAPPING TABLES
# These translate forensics-engine vocabulary into report-module vocabulary.
# One dict per translation concern — never inline string-matching in routes.
# ══════════════════════════════════════════════════════════════════════════════

# BUG 1 FIX: Complete tier map — forensics engine → AuditResult.risk_tier
# The forensics engine stores: CRITICAL / HIGH / MODERATE / LOW
# The report module expects:   CRITICAL / HIGH-RISK / ELEVATED / VERIFIED
RISK_TIER_MAP = {
    "CRITICAL": "CRITICAL",
    "HIGH":     "HIGH-RISK",
    "MODERATE": "ELEVATED",
    "LOW":      "VERIFIED",
}

# BUG 4 FIX: Severity map — forensics flag → RiskFinding.severity
# Uses flag["severity"] if present, falls back to flag["risk_level"], then "MEDIUM".
# No more string-guessing on flag names.
SEVERITY_MAP = {
    "CRITICAL": "CRITICAL",
    "HIGH":     "HIGH",
    "MODERATE": "MEDIUM",
    "LOW":      "PASS",
    "MEDIUM":   "MEDIUM",
    "PASS":     "PASS",
}

# Default penalty weights when the forensics engine doesn't store them.
# Kept here — not scattered across routes — so they're easy to tune.
DEFAULT_WEIGHTS = {
    "VIRTUAL":   30,
    "POWER":     45,
    "BROKER":    25,
    "INSURANCE": 55,
    "DEFAULT":   20,
}

def _flag_weight(flag_name: str, stored_penalty: int | None) -> int:
    """
    Returns the point weight for a finding.
    Prefers the value the forensics engine already computed and stored.
    Falls back to DEFAULT_WEIGHTS keyed on the first matching keyword.
    """
    if stored_penalty is not None:
        return stored_penalty
    upper = flag_name.upper()
    for keyword, weight in DEFAULT_WEIGHTS.items():
        if keyword in upper:
            return weight
    return DEFAULT_WEIGHTS["DEFAULT"]

def _flag_severity(flag: dict) -> str:
    """
    Resolves severity from a forensics flag dict.
    Checks 'severity' key first, then 'risk_level', then returns MEDIUM.
    Never pattern-matches the flag name string.
    """
    raw = flag.get("severity") or flag.get("risk_level", "MEDIUM")
    return SEVERITY_MAP.get(raw.upper(), "MEDIUM")

def _flag_color(severity: str) -> tuple:
    """Returns the correct bar-chart color for a severity string."""
    return CRITICAL_RED if severity in ("CRITICAL", "HIGH") else WARNING_AMBER


# ══════════════════════════════════════════════════════════════════════════════
# APP SETUP
# ══════════════════════════════════════════════════════════════════════════════

app = FastAPI(
    title="FedEx ISP Tracker API",
    version="1.2",
    description="Automated DOT Medical Card Compliance and Risk Forensics for FedEx Ground Hubs.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", "http://localhost:3002",
        "http://127.0.0.1:3000", "http://127.0.0.1:3002",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

scraper     = FMCSAScraper()
forensics   = ForensicAnalyzer()
ocr_scanner = OCRScanner()


# ══════════════════════════════════════════════════════════════════════════════
# AUTH DEPENDENCY
# ══════════════════════════════════════════════════════════════════════════════

async def verify_auth(request: Request) -> dict:
    """
    Two modes:
      Production (SUPABASE_JWT_SECRET set): decodes a real Supabase JWT.
      Dev (no secret):                      accepts any valid UUID as identity.
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or malformed Authorization header.")

    token = auth_header[7:]

    if SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token, SUPABASE_JWT_SECRET,
                algorithms=["HS256"], audience="authenticated",
            )
            return {"user_id": payload.get("sub"), "email": payload.get("email"), "role": "authenticated"}
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="Token expired.")
        except jwt.InvalidTokenError:
            raise HTTPException(status_code=401, detail="Invalid token.")
    else:
        try:
            UUID(token)
        except ValueError:
            raise HTTPException(status_code=401, detail="Dev mode requires a valid UUID as Bearer token.")
        return {"user_id": token, "email": None, "role": "dev"}


def _validate_uuid(value: str, name: str = "ID") -> str:
    try:
        UUID(value)
        return value
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid {name} format. Expected UUID.")


# ══════════════════════════════════════════════════════════════════════════════
# AUDIT RESULT BUILDER
# Extracted from the route so it can be tested independently and
# reused if other endpoints ever need an AuditResult (e.g. email attachment).
# ══════════════════════════════════════════════════════════════════════════════

def _build_audit_result(isp: dict, driver_count: int) -> AuditResult:
    """
    Converts a raw Supabase ISP row + driver count into a fully-typed AuditResult.
    This is the only place the forensics→report vocabulary translation happens.
    """

    # ── Tier & score ──────────────────────────────────────────────────────────
    # BUG 1 FIX: Complete tier map used here — no partial if/elif chain.
    risk_tier  = RISK_TIER_MAP.get(isp.get("risk_level", "LOW"), "VERIFIED")
    risk_score = max(0, min(100, 100 - (isp.get("trust_score") or 100)))

    # ── Findings ──────────────────────────────────────────────────────────────
    # BUG 4 FIX: severity resolved via SEVERITY_MAP, not string-guessing.
    db_flags     = isp.get("forensic_flags") or []
    findings     = []
    contributors = []

    for f in db_flags:
        flag_name = f.get("flag", "RISK_DETECTED").replace("_", " ")
        severity  = _flag_severity(f)                          # ← correct resolver
        weight    = _flag_weight(flag_name, f.get("penalty"))  # ← prefer stored value

        findings.append(RiskFinding(
            category     = flag_name,
            detail       = f.get("evidence", "Behavioral anomaly detected via forensic engine."),
            severity     = severity,
            source       = f.get("source", "Forensic Engine / FMCSA"),
            retrieved_at = isp.get("updated_at", "N/A"),
            weight       = weight,
        ))
        contributors.append(ScoreContributor(
            label  = flag_name,
            points = weight,
            color  = _flag_color(severity),
        ))

    # ── Address intelligence ───────────────────────────────────────────────────
    # BUG 5 FIX: match_reason pulled from the actual VO flag evidence,
    # not hardcoded to "Regus Denver".
    address_intel = None
    if isp.get("physical_address"):
        is_vo   = bool(isp.get("has_virtual_office_risk"))
        vo_flag = next(
            (f for f in db_flags if "VIRTUAL" in f.get("flag", "").upper()),
            None,
        )
        address_intel = AddressIntelligence(
            reported_address  = isp["physical_address"],
            fmcsa_address     = isp.get("fmcsa_address") or isp["physical_address"],
            is_flagged        = is_vo,
            match_reason      = (
                vo_flag["evidence"]
                if vo_flag
                else "Physical location confirmed via geocoding. No virtual-office indicators detected."
            ),
            methodology_notes = (
                "1. Address string scanned against known virtual-office keyword list "
                "(Regus, WeWork, UPS Store, etc.).\n"
                "2. Geocoded via Google Maps API - place type classification applied.\n"
                "3. Cross-referenced against FMCSA physical address on record."
            ),
        )

    # ── Stat row ──────────────────────────────────────────────────────────────
    power_units = isp.get("power_units", 0) or 0
    fitness_score = isp.get("driver_fitness_score", 100)
    
    stat_row = [
        {
            "label":   "Power Units",
            "value":   str(power_units),
            "anomaly": power_units == 0,
            "note":    "Zero fleet = cannot\noperate as asset carrier",
        },
        {
            "label":   "Registered Drivers",
            "value":   str(driver_count),
            "anomaly": driver_count > 0 and power_units == 0,
            "note":    "Driver w/o vehicle:\noperationally inconsistent",
        },
        {
            "label":    "Medical Fitness",
            "value":    f"{fitness_score}%",
            "anomaly":  fitness_score < 100,
            "note":     "Expiration detected" if fitness_score < 100 else "100% compliant roster",
            "bg_color": (220, 252, 231) if fitness_score == 100 else (254, 243, 199),
        },
        {
            "label":    "Oper. Authority",
            "value":    (isp.get("operating_status") or "ACTIVE").upper(),
            "anomaly":  False,
            "bg_color": (220, 252, 231),   # GREEN_100
        },
        {
            "label":    "Safety Rating",
            "value":    isp.get("safety_rating") or "UNRATED",
            "anomaly":  False,
            "bg_color": (254, 243, 199),   # AMBER_100
        },
    ]

    # ── Banner & conclusion ───────────────────────────────────────────────────
    # BUG 2 FIX: banner driven by risk tier, not a single flag.
    is_high_risk = risk_tier in ("CRITICAL", "HIGH-RISK")

    # BUG 3 FIX: em dash replaced with hyphen-minus throughout.
    # The em dash (U+2014) is outside Latin-1 and crashes fpdf2 with Helvetica.
    conclusion_headline = (
        "ACTION REQUIRED - DO NOT ASSIGN ROUTES"
        if is_high_risk
        else "MONITORING ACTIVE - NO IMMEDIATE ACTION REQUIRED"
    )
    conclusion_action_line = (
        "Recommended: Request Certificate of Insurance, fleet photos, "
        "and lease/title documentation before next check-in."
        if is_high_risk
        else "Regular compliance monitoring in effect."
    )
    banner_text = (
        "DO NOT APPROVE ROUTE ASSIGNMENT PENDING MANUAL REVIEW"
        if is_high_risk
        else ""
    )

    return AuditResult(
        dot_number          = isp["dot_number"],
        legal_name          = isp["legal_name"],
        audit_id            = f"AUDIT-{isp['id'][:8].upper()}",
        station             = isp.get("station_name", "FedEx Ground Hub"),
        audit_ts            = isp.get("updated_at", datetime.utcnow().isoformat()),
        overall_risk_score  = risk_score,
        risk_tier           = risk_tier,
        findings            = findings,
        address             = address_intel,
        score_contributors  = contributors,
        stat_row            = stat_row,
        conclusion_headline    = conclusion_headline,
        conclusion_body        = isp.get("forensic_summary", ""),
        conclusion_action_line = conclusion_action_line,
        banner_text            = banner_text,
    )


# ══════════════════════════════════════════════════════════════════════════════
# BACKGROUND HUNT
# ══════════════════════════════════════════════════════════════════════════════

async def _background_hunt(zip_code: str, station_id: str):
    """Discovers ISPs in a zip code, runs forensics, and upserts to Supabase."""
    try:
        # Check station limit before starting
        station_q = supabase.table("stations").select("forensic_checks_count, forensic_checks_limit, subscription_status").eq("id", station_id).execute()
        if not station_q.data:
            return
        
        station = station_q.data[0]
        is_locked = station.get("subscription_status") != "active" and (station.get("forensic_checks_count") or 0) >= (station.get("forensic_checks_limit") or 10)
        
        if is_locked:
            supabase.table("stations").update({"hunt_status": "limit_reached"}).eq("id", station_id).execute()
            print(f"HUNT BLOCKED: Station {station_id} reached forensic limit.")
            return

        supabase.table("stations").update({"hunt_status": "running"}).eq("id", station_id).execute()
        dot_numbers = await scraper.find_isps_by_zip(zip_code)

        for dot in dot_numbers:
            try:
                # Re-check limit within loop to stop exactly at 10 (or current limit)
                # Note: For efficiency in a loop, we could do this locally, but DB re-check is safer for concurrent tasks
                curr_station = supabase.table("stations").select("forensic_checks_count, forensic_checks_limit, subscription_status").eq("id", station_id).execute().data[0]
                if curr_station.get("subscription_status") != "active" and (curr_station.get("forensic_checks_count") or 0) >= (curr_station.get("forensic_checks_limit") or 10):
                    print(f"HUNT STOPPED: Station {station_id} hit limit during processing.")
                    break

                data = await scraper.get_carrier_data(dot)
                if not data:
                    continue

                address     = data.get("physical_address")
                power       = data.get("power_units", 0)
                trust_score = 100
                flags       = []

                if address:
                    addr_flags, addr_penalty = forensics.analyze_address(address, power)
                    flags.extend(addr_flags)
                    trust_score -= addr_penalty

                asset_flags, asset_penalty = forensics.analyze_assets(data)
                flags.extend(asset_flags)
                trust_score -= asset_penalty
                trust_score  = max(0, min(100, trust_score))

                if trust_score < 40:
                    risk_level     = "CRITICAL"
                    risk_color     = "#EF4444"
                    recommendation = "BLOCK_CARRIER"
                elif trust_score < 70:
                    risk_level     = "HIGH"
                    risk_color     = "#F97316"
                    recommendation = "MANDATE_REVIEW"
                elif trust_score < 90:
                    risk_level     = "MODERATE"
                    risk_color     = "#EAB308"
                    recommendation = "MONITOR"
                else:
                    risk_level     = "LOW"
                    risk_color     = "#22C55E"
                    recommendation = "APPROVE"

                summary   = forensics.generate_summary(dot, trust_score, risk_level, flags, data)
                has_vo    = any("FORENSIC" in f.get("flag", "") for f in flags)
                payload   = {
                    "station_id":             station_id,
                    "legal_name":             data.get("legal_name", "Unknown"),
                    "power_units":            power,
                    "physical_address":       address or "",
                    "phone":                  data.get("phone"),
                    "mcs150_date":            data.get("mcs150_date"),
                    "trust_score":            trust_score,
                    "risk_level":             risk_level,
                    "risk_color":             risk_color,
                    "recommendation":         recommendation,
                    "forensic_summary":       summary,
                    "forensic_flags":         flags,
                    "has_virtual_office_risk": has_vo,
                    "updated_at":             datetime.utcnow().isoformat(),
                }

                existing = supabase.table("isps").select("id, subscription_status") \
                    .eq("dot_number", dot).execute()

                if existing.data:
                    supabase.table("isps").update(payload).eq("dot_number", dot).execute()
                else:
                    supabase.table("isps").insert({
                        **payload,
                        "dot_number":          dot,
                        "subscription_status": "inactive",
                    }).execute()
                
                # Increment Forensic Count for Station
                supabase.rpc("increment_forensic_count", {"station_uuid": station_id}).execute()

                # CRITICAL THREAT ALERT
                if risk_level == "CRITICAL" and resend.api_key:
                    try:
                        resend.Emails.send({
                            "from": "CarrierGuard Intelligence <alerts@carrierguard.io>",
                            "to": "hub-coordinator@example.com", # In production, get this from station metadata
                            "subject": f"!!! CRITICAL THREAT DETECTED: {data.get('legal_name')}",
                            "html": f"""
                                <h1 style="color: #ef4444;">CRITICAL FORENSIC ALERT</h1>
                                <p><strong>Station ID:</strong> {station_id}</p>
                                <p><strong>Carrier:</strong> {data.get('legal_name')} (DOT {dot})</p>
                                <p><strong>Verdict:</strong> {summary}</p>
                                <p><strong>Risk Score:</strong> {trust_score}/100</p>
                                <hr/>
                                <p><em>Action Required: Mandatory physical audit of this entity.</em></p>
                            """
                        })
                    except Exception as email_err:
                        print(f"Failed to send critical alert email: {email_err}")

            except Exception as e:
                print(f"ERROR processing DOT {dot}: {e}")
                continue

        supabase.table("stations").update({"hunt_status": "done"}).eq("id", station_id).execute()

    except Exception as e:
        print(f"HUNT FAILED for station {station_id}: {e}")
        try:
            supabase.table("stations").update({"hunt_status": "failed"}).eq("id", station_id).execute()
        except Exception:
            pass


# ══════════════════════════════════════════════════════════════════════════════
# ROUTES
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/api/stations/{station_id}/hunt")
async def start_hunt(
    station_id: str,
    zip_code: str,
    background_tasks: BackgroundTasks,
    user: dict = Depends(verify_auth),
):
    _validate_uuid(station_id, "station_id")
    station = supabase.table("stations").select("id").eq("id", station_id).execute()
    if not station.data:
        raise HTTPException(status_code=404, detail="Station not found.")
    background_tasks.add_task(_background_hunt, zip_code, station_id)
    return {"status": "Hunt initiated", "zip_code": zip_code, "station_id": station_id}


@app.get("/api/stations/{station_id}/isps")
async def get_station_isps(station_id: str, user: dict = Depends(verify_auth)):
    _validate_uuid(station_id, "station_id")
    
    # Check station-level forensic lock
    station_q = supabase.table("stations").select("forensic_checks_count, forensic_checks_limit, subscription_status").eq("id", station_id).execute()
    station = station_q.data[0] if station_q.data else {}
    is_station_locked = station.get("subscription_status") != "active" and (station.get("forensic_checks_count") or 0) >= (station.get("forensic_checks_limit") or 10)

    response = supabase.table("isps").select("*").eq("station_id", station_id).execute()

    processed = []
    for isp in response.data:
        has_anomaly = (isp.get("trust_score") or 100) < 90 or isp.get("has_virtual_office_risk")
        
        # Priority 1: Station Global Lock (Forensic Paywall)
        if is_station_locked:
            isp.update({
                "forensic_audit_locked":  True,
                "has_forensic_anomaly":   has_anomaly,
                "has_virtual_office_risk": None,
                "forensic_summary":       "STATION FORENSIC LIMIT REACHED - Upgrade to Forensic Intelligence Hub to reveal dossiers.",
                "forensic_flags":         [],
                "risk_level":             "UPGRADE",
                "trust_score":            None,
            })
        # Priority 2: ISP individual lock
        elif isp.get("subscription_status") != "active":
            isp.update({
                "forensic_audit_locked":  True,
                "has_forensic_anomaly":   has_anomaly,
                "has_virtual_office_risk": None,
                "forensic_summary":       "AUDIT INTEL LOCKED - Mandate ISP to reveal forensic dossiers.",
                "forensic_flags":         [],
                "risk_level":             "LOCKED",
                "trust_score":            None,
            })
        else:
            isp.update({
                "forensic_audit_locked": False,
                "has_forensic_anomaly":  has_anomaly,
            })
        processed.append(isp)

    return {
        "isps": processed,
        "station_billing": {
            "usage": station.get("forensic_checks_count", 0),
            "limit": station.get("forensic_checks_limit", 10),
            "is_locked": is_station_locked,
            "subscription_status": station.get("subscription_status", "inactive")
        }
    }


@app.get("/api/stations/{station_id}/status")
async def get_hunt_status(station_id: str, user: dict = Depends(verify_auth)):
    _validate_uuid(station_id, "station_id")
    response = supabase.table("stations").select("hunt_status").eq("id", station_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Station not found.")
    return {"station_id": station_id, "hunt_status": response.data[0].get("hunt_status", "idle")}


@app.get("/api/isps/{isp_id}/audit-report")
async def get_isp_audit_report(isp_id: str, user: dict = Depends(verify_auth)):
    """Generate and stream a forensic audit PDF for an ISP."""
    _validate_uuid(isp_id, "isp_id")

    isp_resp = supabase.table("isps").select("*").eq("id", isp_id).execute()
    if not isp_resp.data:
        raise HTTPException(status_code=404, detail="ISP not found.")
    isp = isp_resp.data[0]

    drivers_resp = supabase.table("drivers").select("id", count="exact").eq("isp_id", isp_id).execute()
    driver_count = drivers_resp.count or 0

    audit_result = _build_audit_result(isp, driver_count)
    pdf_bytes    = generate_audit_report(audit_result)
    filename     = f"AUDIT_{isp['legal_name'].replace(' ', '_')}.pdf"

    return Response(
        content     = pdf_bytes,
        media_type  = "application/pdf",
        headers     = {
            "Content-Disposition":          f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


# BUG 6 FIX: decorator was missing — route was unreachable dead code.
@app.get("/api/isps/{isp_id}/dashboard")
async def get_isp_dashboard(isp_id: str, user: dict = Depends(verify_auth)):
    """ISP Dashboard: paywall gate + driver roster for active subscribers."""
    _validate_uuid(isp_id, "isp_id")

    resp = supabase.table("isps").select(
        "subscription_status, dot_number, legal_name, driver_fitness_score"
    ).eq("id", isp_id).execute()

    if not resp.data:
        raise HTTPException(status_code=404, detail="ISP not found.")

    isp_data = resp.data[0]

    if isp_data["subscription_status"] != "active":
        checkout_url = (
            f"https://buy.stripe.com/{STRIPE_PRICE_ID_ISP}?client_reference_id={isp_id}"
            if STRIPE_PRICE_ID_ISP else None
        )
        return JSONResponse(status_code=402, content={
            "error":        "PAYMENT_REQUIRED",
            "message":      "Your DOT Medical Card compliance tracking is locked.",
            "checkout_url": checkout_url,
            "data":         isp_data,
        })

    drivers_resp = supabase.table("drivers").select("*").eq("isp_id", isp_id).order("name").execute()
    return {"isp": isp_data, "drivers": drivers_resp.data}


@app.get("/api/stations/{station_id}/checkout-forensics")
async def get_station_checkout(station_id: str, tier: str = "pro"):
    """Generate a Stripe payment link for the Forensic Intelligence Hub."""
    _validate_uuid(station_id, "station_id")
    price_id = STRIPE_PRICE_ID_PRO if tier == "pro" else STRIPE_PRICE_ID_ENT
    
    # In a real app, this would be a dynamic session, but for MVP buy.stripe.com is easier
    # We use client_reference_id to link back to the station
    checkout_url = f"https://buy.stripe.com/{price_id}?client_reference_id={station_id}"
    return {"checkout_url": checkout_url}


# ══════════════════════════════════════════════════════════════════════════════
# EMAIL & MANDATE
# ══════════════════════════════════════════════════════════════════════════════

def _send_mandate_email(isp_email: str, legal_name: str, checkout_url: str):
    try:
        resend.Emails.send({
            "from":    "FedEx Compliance <onboarding@resend.dev>",
            "to":      isp_email,
            "subject": f"MANDATORY ACTION REQUIRED: {legal_name} Compliance Audit",
            "html": f"""
            <div style="font-family: sans-serif; max-width: 600px;
                        border: 1px solid #fee2e2; border-radius: 8px; padding: 24px;">
                <h2 style="color: #991b1b;">Compliance Mandate Issued</h2>
                <p>To the Ownership of <strong>{legal_name}</strong>,</p>
                <p>The Station Coordinator has issued a formal mandate for your organization
                   to verify its forensic compliance status.</p>
                <ol>
                    <li>Register your fleet on the ISP Intelligence Portal</li>
                    <li>Verify all active driver medical cards</li>
                    <li>Clear any forensic anomalies identified in your dossier</li>
                </ol>
                <div style="margin: 32px 0; text-align: center;">
                    <a href="{checkout_url}"
                       style="background: #991b1b; color: white; padding: 14px 28px;
                              text-decoration: none; border-radius: 6px;
                              font-weight: bold; font-size: 16px;">
                        Verify Compliance &amp; Unlock Dossier
                    </a>
                </div>
                <p style="font-size: 13px; color: #64748b;">
                    Notice: Failure to address forensic anomalies can lead to contract
                    review and route suspension at the hub level.
                </p>
            </div>
            """,
        })
    except Exception as e:
        print(f"EMAIL FAILED: {e}")


@app.post("/api/isps/{isp_id}/mandate")
async def mandate_isp(isp_id: str, user: dict = Depends(verify_auth)):
    _validate_uuid(isp_id, "isp_id")

    resp = supabase.table("isps").select("*").eq("id", isp_id).execute()
    if not resp.data:
        raise HTTPException(status_code=404, detail="ISP not found.")
    isp = resp.data[0]

    try:
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            line_items=[{"price": STRIPE_PRICE_ID_ISP, "quantity": 1}],
            mode="subscription",
            success_url=f"http://localhost:3002/isp/{isp_id}?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url="http://localhost:3002/",
            metadata={"isp_id": isp_id},
        )
        checkout_url = session.url
    except Exception as e:
        print(f"Stripe Error: {e}")
        checkout_url = f"http://localhost:3002/checkout/{isp_id}"

    target_email = isp.get("owner_email") or "compliance-test@example.com"
    _send_mandate_email(target_email, isp["legal_name"], checkout_url)

    return {"status": "Mandate sent", "checkout_url": checkout_url}


@app.post("/api/isps/{isp_id}/onboard")
async def onboard_isp(isp_id: str, background_tasks: BackgroundTasks, user: dict = Depends(verify_auth)):
    _validate_uuid(isp_id, "isp_id")
    isp = supabase.table("isps").select("legal_name, dot_number").eq("id", isp_id).execute()
    if not isp.data:
        raise HTTPException(status_code=404, detail="ISP not found.")
    print(f"ONBOARDING MANDATE SENT: ISP {isp_id} ({isp.data[0]['legal_name']})")
    return {"status": "success", "message": f"Onboarding mandate sent to {isp.data[0]['legal_name']}"}


# ══════════════════════════════════════════════════════════════════════════════
# DRIVER MANAGEMENT
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/api/isps/{isp_id}/drivers")
async def add_driver(isp_id: str, driver: DriverCreate, user: dict = Depends(verify_auth)):
    _validate_uuid(isp_id, "isp_id")
    isp = supabase.table("isps").select("subscription_status").eq("id", isp_id).execute()
    if not isp.data:
        raise HTTPException(status_code=404, detail="ISP not found.")
    if isp.data[0]["subscription_status"] != "active":
        raise HTTPException(status_code=402, detail="Subscription required to add drivers.")
    resp = supabase.table("drivers").insert({
        "isp_id":                  isp_id,
        "name":                    driver.name,
        "cdl_number":              driver.cdl_number,
        "medical_card_expiration": driver.medical_card_expiration,
    }).execute()
    return resp.data[0]


@app.delete("/api/drivers/{driver_id}")
async def delete_driver(driver_id: str, user: dict = Depends(verify_auth)):
    _validate_uuid(driver_id, "driver_id")
    supabase.table("drivers").delete().eq("id", driver_id).execute()
    return {"status": "deleted"}


@app.post("/api/isps/{isp_id}/scan-card")
async def scan_medical_card(
    isp_id: str,
    file: UploadFile = File(...),
    user: dict = Depends(verify_auth),
):
    _validate_uuid(isp_id, "isp_id")
    temp_path = f"/tmp/{file.filename}"
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    try:
        result = await ocr_scanner.scan_medical_card(temp_path)
        if not result:
            raise HTTPException(status_code=500, detail="AI OCR failed to process image.")
        return result
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)



@app.get("/api/billing-portal")
async def create_billing_portal(ref_id: str, return_url: Optional[str] = "http://localhost:3000", user: dict = Depends(verify_auth)):
    """Create a Stripe Billing Portal session for self-service subscription management."""
    _validate_uuid(ref_id, "ref_id")
    
    # Check stations first
    res = supabase.table("stations").select("stripe_customer_id").eq("id", ref_id).execute()
    customer_id = res.data[0].get("stripe_customer_id") if res.data and res.data[0].get("stripe_customer_id") else None
    
    # If not found, check isps
    if not customer_id:
        res = supabase.table("isps").select("stripe_customer_id").eq("id", ref_id).execute()
        customer_id = res.data[0].get("stripe_customer_id") if res.data and res.data[0].get("stripe_customer_id") else None
    
    if not customer_id:
        raise HTTPException(
            status_code=400, 
            detail="No active subscription found. Please subscribe via the checkout links first."
        )
    
    try:
        portal_session = stripe.billing_portal.Session.create(
            customer=customer_id,
            return_url=return_url,
        )
        return {"url": portal_session.url}
    except Exception as e:
        print(f"Stripe Portal Error: {e}")
        raise HTTPException(status_code=500, detail="Could not create billing portal session.")


# ══════════════════════════════════════════════════════════════════════════════
# STRIPE WEBHOOKS
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload    = await request.body()
    sig_header = request.headers.get("stripe-signature")

    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=500, detail="Stripe webhook secret not configured.")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid Stripe signature.")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload.")

    now = datetime.utcnow().isoformat()

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        ref_id  = session.get("client_reference_id")
        if ref_id:
            # 1. Update ISP if ref_id matches
            isp_check = supabase.table("isps").select("id").eq("id", ref_id).execute()
            if isp_check.data:
                supabase.table("isps").update({
                    "subscription_status":    "active",
                    "stripe_customer_id":     session.get("customer"),
                    "stripe_subscription_id": session.get("subscription"),
                    "updated_at":             now,
                }).eq("id", ref_id).execute()
                print(f"ISP {ref_id} UNLOCKED via Stripe.")
            
            # 2. Update Station if ref_id matches
            else:
                station_check = supabase.table("stations").select("id").eq("id", ref_id).execute()
                if station_check.data:
                    # Determine limit based on Price ID
                    limit = 1000
                    # Check the line items to see if it's the Enterprise tier
                    try:
                        line_items = stripe.checkout.Session.list_line_items(session.id, limit=1).data
                        if line_items and line_items[0].price.id == STRIPE_PRICE_ID_ENT:
                            limit = 10000
                    except Exception as e:
                        print(f"Error fetching line items: {e}")
                    
                    supabase.table("stations").update({
                        "subscription_status":    "active",
                        "stripe_customer_id":     session.get("customer"),
                        "stripe_subscription_id": session.get("subscription"),
                        "forensic_checks_limit":   limit,
                        "forensic_checks_count":   0, # Reset usage on purchase/upgrade
                    }).eq("id", ref_id).execute()
                    print(f"STATION {ref_id} FORENSIC HUB ACTIVATED (Limit: {limit}).")

    elif event["type"] == "customer.subscription.updated":
        sub    = event["data"]["object"]
        sub_id = sub.get("id")
        status = sub.get("status")
        new_status = (
            "inactive"
            if status in ("past_due", "canceled", "unpaid", "incomplete_expired")
            else "active" if status == "active"
            else None
        )
        if new_status:
            # Update ISPs
            supabase.table("isps").update({
                "subscription_status": new_status,
                "updated_at":          now,
            }).eq("stripe_subscription_id", sub_id).execute()
            
            # Update Stations
            supabase.table("stations").update({
                "subscription_status": new_status,
            }).eq("stripe_subscription_id", sub_id).execute()
            
            print(f"Subscription {sub_id} -> {new_status} (Stripe status: {status}).")

    elif event["type"] == "customer.subscription.deleted":
        sub_id = event["data"]["object"].get("id")
        supabase.table("isps").update({
            "subscription_status": "inactive",
            "updated_at":          now,
        }).eq("stripe_subscription_id", sub_id).execute()
        
        supabase.table("stations").update({
            "subscription_status": "inactive",
        }).eq("stripe_subscription_id", sub_id).execute()
        
        print(f"Subscription {sub_id} DELETED.")

    return {"received": True}


# ══════════════════════════════════════════════════════════════════════════════
# HEALTH
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/health")
async def health_check():
    return {"status": "operational", "version": "1.2", "timestamp": datetime.utcnow().isoformat()}


if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)