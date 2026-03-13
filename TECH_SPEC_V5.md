# CarrierGuard V5 Technical Specification
**Version:** 5.0 (Revenue-Ready)  
**Author:** DevOps Team  
**Date:** 2026-01-09  
**Status:** Draft → Pending Approval

---

## 1. Overview

### 1.1 Objective
Transform CarrierGuard from an open prototype into a **gated, auditable, monetizable SaaS API** without managing dedicated servers.

### 1.2 Success Criteria
- ✅ API is protected by API key authentication
- ✅ Every verification is logged to a persistent database
- ✅ Credit/usage tracking prevents abuse
- ✅ Stripe payments automatically provision API keys
- ✅ Zero manual server management (serverless architecture)

### 1.3 Pricing Model
**3-Tier Structure:**

| Tier | Name | Price | Monthly Limit | Target Customer |
|------|------|-------|---------------|-----------------|
| **1** | Dispatcher | $199/mo | 300 checks | Small brokerages (1-3 people) |
| **2** | Compliance Shield | $499/mo | 1,000 checks | Mid-sized firms (main target) |
| **3** | High Volume | $2,499/mo | 10,000 checks | Large brokerages (self-service) |

**Future Tier 4 (Post-V5):** True "Enterprise" with custom contracts, dedicated support, SLA (for Uber Freight, TQL scale)

**Founder's Deal (Beta Launch):**
- First 10 customers get Tier 2 features at Tier 1 price ($199/mo for life)
- Creates urgency and early traction
- Coupon code: `FOUNDER_BETA` (max 5 redemptions)

### 1.4 Non-Goals (Out of Scope for V5)
- ❌ User dashboard (web UI for customers)
- ❌ Team/organization accounts
- ❌ Webhook retry logic (Stripe handles this)
- ❌ Custom whitelisting (Enterprise feature for post-V5)

---

## 2. Architecture

### 2.1 System Components

```
┌─────────────┐
│   Client    │ (Freight Broker)
│  (curl/app) │
└──────┬──────┘
       │ HTTPS + X-API-Key header
       ▼
┌─────────────────────────────────┐
│   Google Cloud Run              │
│   - FastAPI (Python)            │
│   - API Key Validation          │
│   - Carrier Risk Analysis       │
│   - PDF Generation              │
└──────┬──────────────────┬───────┘
       │                  │
       │                  │ Log verification
       ▼                  ▼
┌─────────────┐    ┌──────────────┐
│  Supabase   │    │   Stripe     │
│  (Postgres) │    │  (Payments)  │
│             │    │              │
│ - api_keys  │    │ - Webhooks   │
│ - verifications  │ - Checkout   │
└─────────────┘    └──────────────┘
```

### 2.2 Technology Stack
- **Compute:** Google Cloud Run (containerized FastAPI)
- **Database:** Supabase (managed Postgres)
- **Payments:** Stripe (checkout + webhooks)
- **Auth:** API Key-based (stored in Supabase)
- **Secrets:** Google Cloud Secret Manager + `.env` (local)

---

## 3. Database Schema (Supabase)

### 3.1 Table: `api_keys`
Stores customer API keys and credit balances.

```sql
CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  company TEXT NOT NULL,
  email TEXT,
  tier TEXT DEFAULT 'tier_1' CHECK (tier IN ('tier_1', 'tier_2', 'tier_3')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  credits_remaining INT DEFAULT 300,
  credits_total INT DEFAULT 300,
  monthly_limit INT DEFAULT 300,
  active BOOLEAN DEFAULT true,
  revealed BOOLEAN DEFAULT false,
  setup_token TEXT UNIQUE,
  setup_token_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_api_keys_key ON api_keys(key);
CREATE INDEX idx_api_keys_active ON api_keys(active);
CREATE INDEX idx_api_keys_tier ON api_keys(tier);
CREATE INDEX idx_api_keys_setup_token ON api_keys(setup_token);
```

**Fields:**
- `key`: The API key string (e.g., `cg_live_abc123...`)
- `company`: Customer company name
- `email`: Customer email (from Stripe)
- `tier`: Subscription tier (`tier_1`, `tier_2`, `tier_3`)
- `stripe_customer_id`: Stripe customer ID (for subscription management)
- `stripe_subscription_id`: Stripe subscription ID
- `credits_remaining`: Current credit balance
- `credits_total`: Total credits per billing cycle (tier-specific)
- `monthly_limit`: Maximum verifications per month (tier-specific)
- `active`: Whether the key is active (false = suspended/canceled)
- `revealed`: Whether the customer has viewed the API key (one-time reveal)
- `setup_token`: One-time token for secure key reveal (expires in 24h)
- `setup_token_expires`: Expiration timestamp for setup token
- `expires_at`: Optional expiration date

**Tier Limits:**
- `tier_1`: 300 verifications/month
- `tier_2`: 1,000 verifications/month
- `tier_3`: 10,000 verifications/month

### 3.2 Table: `verifications`
Audit log of all carrier verifications.

```sql
CREATE TABLE verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id TEXT UNIQUE NOT NULL,
  api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
  dot_number TEXT NOT NULL,
  trust_score INT,
  risk_level TEXT,
  recommendation TEXT,
  flags JSONB,
  carrier_name TEXT,
  full_report JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_verifications_dot ON verifications(dot_number);
CREATE INDEX idx_verifications_api_key ON verifications(api_key_id);
CREATE INDEX idx_verifications_created ON verifications(created_at DESC);
```

**Fields:**
- `verification_id`: Unique ID from API response (e.g., `ver_8f9a...`)
- `api_key_id`: Foreign key to `api_keys` table
- `dot_number`: DOT number that was checked
- `trust_score`: The 0-100 trust score
- `risk_level`: CRITICAL | HIGH | MODERATE | LOW
- `recommendation`: BLOCK_CARRIER | MANUAL_REVIEW | MONITOR | APPROVE
- `flags`: JSON array of risk flags
- `carrier_name`: Legal name of carrier
- `full_report`: Complete JSON response (for audit trail)

### 3.3 Postgres Functions

**Atomic Credit Decrement:**
```sql
CREATE OR REPLACE FUNCTION decrement_credits(key_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE api_keys 
  SET credits_remaining = GREATEST(credits_remaining - 1, 0),
      updated_at = NOW()
  WHERE id = key_id;
END;
$$ LANGUAGE plpgsql;
```

**Credit Reset (for subscription renewal):**
```sql
CREATE OR REPLACE FUNCTION reset_credits(key_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE api_keys 
  SET credits_remaining = monthly_limit,
      credits_total = monthly_limit,
      updated_at = NOW()
  WHERE id = key_id;
END;
$$ LANGUAGE plpgsql;
```

**Helper Function: Get Tier Limit**
```sql
CREATE OR REPLACE FUNCTION get_tier_limit(tier_name TEXT)
RETURNS INT AS $$
BEGIN
  CASE tier_name
    WHEN 'tier_1' THEN RETURN 300;
    WHEN 'tier_2' THEN RETURN 1000;
    WHEN 'tier_3' THEN RETURN 10000;
    ELSE RETURN 300;
  END CASE;
END;
$$ LANGUAGE plpgsql;
```

**Helper Function: Reset Credits by Subscription**
```sql
CREATE OR REPLACE FUNCTION reset_credits_by_subscription(sub_id TEXT)
RETURNS void AS $$
BEGIN
  UPDATE api_keys 
  SET credits_remaining = monthly_limit,
      credits_total = monthly_limit,
      updated_at = NOW()
  WHERE stripe_subscription_id = sub_id;
END;
$$ LANGUAGE plpgsql;
```

---

## 4. API Changes

### 4.1 Authentication Middleware

**New Requirement:** All `/v1/check/*` endpoints require `X-API-Key` header.

**Request Example:**
```bash
curl -H "X-API-Key: cg_live_abc123..." \
  https://api.carrierguard.io/v1/check/3956733
```

**Response (401 Unauthorized):**
```json
{
  "detail": "Invalid or missing API key"
}
```

**Response (402 Payment Required - Quota Exceeded):**
```json
{
  "error": "QUOTA_EXCEEDED",
  "message": "CRITICAL: Verification blocked. You have hit your 300 check limit.",
  "immediate_solution": "Your risk checking has been paused. To reactivate instantly and verify this carrier, upgrade here:",
  "upgrade_url": "https://buy.stripe.com/upgrade_to_tier2",
  "missed_opportunity": "You are blind to carrier risk until you upgrade.",
  "credits_remaining": 0,
  "credits_total": 300
}
```

**Note:** The `upgrade_url` is tier-specific:
- Tier 1 → Upgrade to Tier 2 link
- Tier 2 → Upgrade to Tier 3 (Enterprise) link
- Tier 3 → Contact sales link

**Psychology:** Frames quota as a **security blindness** issue, not a technical limit. Creates urgency by emphasizing the risk of not being able to verify carriers.

### 4.2 New Endpoints

#### `GET /health`
**Purpose:** Public health check (no auth required)  
**Response:**
```json
{
  "status": "operational",
  "service": "CarrierGuard Intelligence API",
  "version": "5.0"
}
```

#### `POST /webhooks/stripe`
**Purpose:** Receive Stripe webhook events  
**Auth:** Stripe signature verification  
**Events Handled:**
- `checkout.session.completed` → Create API key
- `customer.subscription.deleted` → Deactivate API key
- `invoice.payment_succeeded` → Reset credits

**Response:**
```json
{
  "received": true
}
```

#### `GET /setup/{token}`
**Purpose:** One-time API key reveal (secure alternative to emailing keys)  
**Auth:** One-time setup token (expires in 24 hours)  
**Response:** HTML page with API key and copy button  

**Flow:**
1. Customer receives email with setup link
2. Clicks link → `/setup/{token}`
3. Backend verifies token is valid and not expired
4. Shows API key on simple HTML page
5. Marks key as `revealed: true`
6. Token becomes invalid (can't be reused)

**Security Benefits:**
- ✅ API key never sits in email inbox
- ✅ Link expires in 24 hours
- ✅ One-time use only
- ✅ No authentication required (token is the auth)

#### `GET /v1/usage` (Future - Not V5)
**Purpose:** Check remaining credits  
**Auth:** X-API-Key header  
**Response:**
```json
{
  "credits_remaining": 347,
  "credits_total": 500,
  "billing_cycle_end": "2026-02-09T00:00:00Z"
}
```

### 4.3 Response Headers (Usage Tracking)

**All successful API responses include usage headers:**

```
X-Credits-Remaining: 247
X-Credits-Total: 300
X-Billing-Cycle-End: 2026-02-09T00:00:00Z
X-Risk-Alerts-Found: 12
```

**Purpose:**
- `X-Credits-Remaining`: Reduces customer anxiety about quota
- `X-Credits-Total`: Shows plan limit
- `X-Billing-Cycle-End`: Transparency on renewal date
- `X-Risk-Alerts-Found`: **Value reminder** - total risk flags detected this month (psychological reinforcement)

**Implementation:**
```python
# After consuming credit, add headers to response
response.headers['X-Credits-Remaining'] = str(credits_remaining)
response.headers['X-Credits-Total'] = str(credits_total)
response.headers['X-Billing-Cycle-End'] = billing_cycle_end

# Calculate total risk alerts found this billing cycle
total_flags = supabase.table('verifications') \
    .select('flags') \
    .eq('api_key_id', key_data['id']) \
    .gte('created_at', billing_cycle_start) \
    .execute()

risk_count = sum(len(v.get('flags', [])) for v in total_flags.data)
response.headers['X-Risk-Alerts-Found'] = str(risk_count)
```

**Psychology:** "Risk Alerts Found" feels like **value delivered**, not cost. Every API response reminds them why they pay you.

### 4.4 Updated Response Schema

**No changes to existing `/v1/check/{dot_number}` response.**  
The `trust_score` field was already updated in V4.

---

## 5. Authentication Flow

### 5.1 API Key Validation Logic

```python
def verify_api_key(request: Request) -> Optional[dict]:
    """
    Validates API key from X-API-Key header.
    Returns key data if valid, None otherwise.
    """
    api_key = request.headers.get('X-API-Key')
    if not api_key:
        return None
    
    # Query Supabase
    response = supabase.table('api_keys') \
        .select('*') \
        .eq('key', api_key) \
        .eq('active', True) \
        .execute()
    
    if not response.data:
        return None
    
    key_data = response.data[0]
    
    # Check credits
    if key_data.get('credits_remaining', 0) <= 0:
        return None
    
    return key_data
```

### 5.2 Credit Consumption

```python
def consume_credit(api_key_id: str):
    """Atomically decrements credit count."""
    supabase.rpc('decrement_credits', {'key_id': api_key_id}).execute()
```

### 5.3 Audit Logging

```python
def log_verification(verification_id: str, api_key_id: str, 
                    dot_number: str, report_data: dict):
    """Stores verification in audit log."""
    supabase.table('verifications').insert({
        'verification_id': verification_id,
        'api_key_id': api_key_id,
        'dot_number': dot_number,
        'trust_score': report_data['report']['data']['trust_score'],
        'risk_level': report_data['report']['data']['risk_level'],
        'recommendation': report_data['report']['data']['recommendation'],
        'flags': report_data['report']['data']['flags'],
        'carrier_name': report_data['report']['details']['legal_name'],
        'full_report': report_data
    }).execute()
```

---

## 6. Stripe Integration

### 6.1 Product Configuration

**Tier 1: Dispatcher**
- **Product Name:** "CarrierGuard Dispatcher"
- **Description:** "300 carrier verifications per month"
- **Price:** $199/month (recurring)
- **Price ID:** `price_dispatcher_monthly` (save this for code)
- **Metadata:** `tier=tier_1`, `monthly_limit=300`

**Tier 2: Compliance Shield** ⭐ *Main Product*
- **Product Name:** "CarrierGuard Compliance Shield"
- **Description:** "1,000 carrier verifications per month + PDF audit trails"
- **Price:** $499/month (recurring)
- **Price ID:** `price_shield_monthly` (save this for code)
- **Metadata:** `tier=tier_2`, `monthly_limit=1000`

**Tier 3: High Volume**
- **Product Name:** "CarrierGuard High Volume"
- **Description:** "10,000 carrier verifications per month + priority support"
- **Price:** $2,499/month (recurring)
- **Price ID:** `price_highvolume_monthly` (save this for code)
- **Metadata:** `tier=tier_3`, `monthly_limit=10000`

**Founder's Deal Coupon:**
- **Coupon Code:** `FOUNDER_BETA`
- **Discount:** $300/month off (makes $499 → $199)
- **Duration:** Forever
- **Max Redemptions:** 5
- **Applies To:** Tier 2 (Compliance Shield) only

### 6.2 Checkout Flow

**Standard Flow:**
1. Customer visits landing page
2. Clicks "Subscribe to Compliance Shield"
3. Redirected to Stripe Checkout with `price_shield_monthly`
4. Completes payment
5. Stripe sends `checkout.session.completed` webhook
6. API generates key and emails customer

**Founder's Deal Flow:**
1. Customer receives email with special link
2. Link includes `?coupon=FOUNDER_BETA` parameter
3. Checkout shows $199/mo (discounted from $499/mo)
4. Same webhook flow, but key is marked with `tier=tier_2` and `monthly_limit=1000`

### 6.2 Webhook Handler

```python
@app.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get('stripe-signature')
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    
    # Handle events
    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        await handle_checkout_completed(session)
    
    elif event['type'] == 'customer.subscription.updated':
        subscription = event['data']['object']
        await handle_subscription_updated(subscription)
    
    elif event['type'] == 'customer.subscription.deleted':
        subscription = event['data']['object']
        await handle_subscription_canceled(subscription)
    
    elif event['type'] == 'invoice.payment_failed':
        invoice = event['data']['object']
        await handle_payment_failed(invoice)
    
    elif event['type'] == 'invoice.payment_succeeded':
        invoice = event['data']['object']
        await handle_payment_succeeded(invoice)
    
    return {"received": True}
```

**Event Handlers:**

```python
async def handle_subscription_updated(subscription):
    """
    CRITICAL: Deactivate API key immediately if subscription is not active.
    Prevents free usage during Stripe's payment retry period (up to 2 weeks).
    """
    subscription_id = subscription['id']
    status = subscription['status']
    
    # Deactivate if not active (covers: past_due, unpaid, canceled, incomplete)
    if status != 'active':
        supabase.table('api_keys') \
            .update({'active': False}) \
            .eq('stripe_subscription_id', subscription_id) \
            .execute()
    else:
        # Reactivate if payment recovered
        supabase.table('api_keys') \
            .update({'active': True}) \
            .eq('stripe_subscription_id', subscription_id) \
            .execute()

async def handle_subscription_canceled(subscription):
    """Permanently deactivate API key when subscription is canceled."""
    subscription_id = subscription['id']
    
    supabase.table('api_keys') \
        .update({'active': False}) \
        .eq('stripe_subscription_id', subscription_id) \
        .execute()

async def handle_payment_failed(invoice):
    """
    CRITICAL: Immediate shutoff when payment fails.
    Fires BEFORE subscription.updated, ensuring no free usage window.
    """
    subscription_id = invoice['subscription']
    
    # Slam the portcullis shut immediately
    supabase.table('api_keys') \
        .update({'active': False}) \
        .eq('stripe_subscription_id', subscription_id) \
        .execute()

async def handle_payment_succeeded(invoice):
    """Reset credits when monthly invoice is paid."""
    subscription_id = invoice['subscription']
    
    # Reactivate API key (in case it was deactivated)
    supabase.table('api_keys') \
        .update({'active': True}) \
        .eq('stripe_subscription_id', subscription_id) \
        .execute()
    
    # Reset credits to monthly limit
    supabase.rpc('reset_credits_by_subscription', {
        'sub_id': subscription_id
    }).execute()
```

### 6.3 Key Generation (Secure Setup Flow)

```python
import secrets
from datetime import datetime, timedelta

# Tier limit mapping
TIER_LIMITS = {
    'tier_1': 300,
    'tier_2': 1000,
    'tier_3': 10000
}

async def handle_checkout_completed(session):
    customer_email = session['customer_email']
    stripe_customer_id = session['customer']
    stripe_subscription_id = session['subscription']
    
    # Get subscription to read metadata
    subscription = stripe.Subscription.retrieve(stripe_subscription_id)
    price_id = subscription['items']['data'][0]['price']['id']
    
    # Determine tier from price metadata
    price = stripe.Price.retrieve(price_id)
    tier = price.get('metadata', {}).get('tier', 'tier_1')
    monthly_limit = TIER_LIMITS.get(tier, 300)
    
    # Generate secure API key
    api_key = f"cg_live_{secrets.token_urlsafe(32)}"
    
    # Generate one-time setup token
    setup_token = secrets.token_urlsafe(32)
    setup_expires = datetime.utcnow() + timedelta(hours=24)
    
    # Store in Supabase
    supabase.table('api_keys').insert({
        'key': api_key,
        'email': customer_email,
        'company': session.get('customer_details', {}).get('name', 'Unknown'),
        'tier': tier,
        'stripe_customer_id': stripe_customer_id,
        'stripe_subscription_id': stripe_subscription_id,
        'credits_remaining': monthly_limit,
        'credits_total': monthly_limit,
        'monthly_limit': monthly_limit,
        'active': True,
        'revealed': False,
        'setup_token': setup_token,
        'setup_token_expires': setup_expires.isoformat()
    }).execute()
    
    # Send setup link (NOT the raw API key)
    setup_url = f"https://api.carrierguard.io/setup/{setup_token}"
    send_setup_email(customer_email, setup_url, tier, monthly_limit)
```

### 6.4 Setup Page Handler

```python
from fastapi.responses import HTMLResponse

@app.get("/setup/{token}")
async def reveal_api_key(token: str):
    """One-time API key reveal page."""
    
    # Verify token
    result = supabase.table('api_keys') \
        .select('*') \
        .eq('setup_token', token) \
        .eq('revealed', False) \
        .gt('setup_token_expires', datetime.utcnow().isoformat()) \
        .execute()
    
    if not result.data:
        return HTMLResponse("""
        <!DOCTYPE html>
        <html>
        <head><title>Invalid Link</title></head>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
            <h1>⚠️ Invalid or Expired Link</h1>
            <p>This setup link has expired or has already been used.</p>
            <p>Contact support@carrierguard.io if you need help.</p>
        </body>
        </html>
        """, status_code=404)
    
    key_data = result.data[0]
    
    # Mark as revealed
    supabase.table('api_keys') \
        .update({'revealed': True}) \
        .eq('id', key_data['id']) \
        .execute()
    
    # Return simple HTML page with API key
    tier_name = {
        'tier_1': 'Dispatcher',
        'tier_2': 'Compliance Shield',
        'tier_3': 'Enterprise'
    }.get(key_data['tier'], 'Unknown')
    
    return HTMLResponse(f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Your CarrierGuard API Key</title>
        <style>
            body {{ font-family: Arial, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }}
            h1 {{ color: #0F172A; }}
            .key-box {{ 
                background: #F1F5F9; 
                padding: 20px; 
                border-radius: 8px; 
                border-left: 4px solid #3B82F6;
                margin: 20px 0;
            }}
            code {{ 
                font-size: 14px; 
                color: #0F172A; 
                word-break: break-all;
                display: block;
                margin: 10px 0;
            }}
            button {{ 
                padding: 12px 24px; 
                background: #3B82F6; 
                color: white; 
                border: none; 
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
                font-weight: bold;
            }}
            button:hover {{ background: #2563EB; }}
            .status {{ color: #059669; font-weight: bold; margin-top: 10px; }}
            .warning {{ color: #DC2626; font-size: 12px; margin-top: 20px; }}
        </style>
    </head>
    <body>
        <h1>🛡️ Your CarrierGuard API Key</h1>
        <p><strong>Plan:</strong> {tier_name}</p>
        <p><strong>Monthly Limit:</strong> {key_data['monthly_limit']} verifications</p>
        
        <div class="key-box">
            <strong>API Key:</strong>
            <code id="api-key">{key_data['key']}</code>
            <button onclick="copyKey()">📋 Copy to Clipboard</button>
            <p id="status" class="status"></p>
        </div>
        
        <p class="warning">
            ⚠️ <strong>Important:</strong> This key will not be shown again. 
            Store it securely in your environment variables.
        </p>
        
        <p>
            <strong>Next Steps:</strong><br>
            1. Save this key in your <code>.env</code> file<br>
            2. Read the docs: <a href="https://docs.carrierguard.io">docs.carrierguard.io</a><br>
            3. Make your first API call
        </p>
        
        <script>
            function copyKey() {{
                const key = document.getElementById('api-key').innerText;
                navigator.clipboard.writeText(key).then(() => {{
                    document.getElementById('status').innerText = '✅ Copied to clipboard!';
                }});
            }}
        </script>
    </body>
    </html>
    """)
```

---

## 7. Environment Variables

### 7.1 Required Variables

```bash
# Existing
GOOGLE_MAPS_KEY=AIza...
OPENAI_API_KEY=sk-proj-...

# New (Supabase)
SUPABASE_URL=https://xyz.supabase.co
SUPABASE_KEY=eyJhbGc...

# New (Stripe)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_ID_TIER1=price_dispatcher_monthly
STRIPE_PRICE_ID_TIER2=price_shield_monthly
STRIPE_PRICE_ID_TIER3=price_enterprise_custom

# Optional (Email)
RESEND_API_KEY=re_...
```

### 7.2 Local Development (`.env`)
```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_test_...
RESEND_API_KEY=re_test_...
```

### 7.3 Production (Cloud Run)
```bash
gcloud run services update trucking-risk-api \
  --set-env-vars SUPABASE_URL=https://...,SUPABASE_KEY=...,STRIPE_SECRET_KEY=...,STRIPE_WEBHOOK_SECRET=...,RESEND_API_KEY=...
```

---

## 8. Deployment Plan

### 8.1 Prerequisites
- [x] Supabase project created (**Important:** Choose `us-central1` region to match Cloud Run)
- [ ] Database schema deployed
- [ ] Stripe account configured
- [ ] Stripe product/price created
- [ ] Stripe CLI installed (for local testing)

**Region Matching:**
- Cloud Run: `us-central1`
- Supabase: Choose `us-central1` or closest available region
- **Why:** Reduces latency from 100ms to <50ms per database query

### 8.2 Deployment Steps

**Step 1: Setup Supabase**
```bash
# Run schema SQL in Supabase SQL Editor
# Copy SUPABASE_URL and SUPABASE_KEY
```

**Step 2: Update Dependencies**
```bash
cd ~/projects/trucking-risk-api
echo "supabase==2.10.0" >> requirements.txt
echo "stripe==11.1.0" >> requirements.txt
echo "resend==2.4.0" >> requirements.txt
```

**Step 3: Update Code**
```bash
# Implement auth middleware in main.py
# Add webhook handler
# Add Supabase client initialization
```

**Step 4: Test Locally**
```bash
# Start local server
uv run uvicorn main:app --reload

# In another terminal, start Stripe CLI
stripe listen --forward-to localhost:8000/webhooks/stripe

# Test API key auth
curl -H "X-API-Key: test_key" http://localhost:8000/v1/check/3956733
```

**Step 5: Deploy to Cloud Run**
```bash
gcloud run deploy trucking-risk-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --timeout 300 \
  --set-env-vars SUPABASE_URL=$SUPABASE_URL,SUPABASE_KEY=$SUPABASE_KEY,STRIPE_SECRET_KEY=$STRIPE_SECRET_KEY,STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET
```

**Step 6: Configure Stripe Webhook**
```bash
# In Stripe Dashboard:
# Developers → Webhooks → Add endpoint
# URL: https://trucking-risk-api-....run.app/webhooks/stripe
# Events to select:
#   - checkout.session.completed
#   - customer.subscription.updated (CRITICAL for payment retry handling)
#   - customer.subscription.deleted
#   - invoice.payment_failed (CRITICAL for immediate shutoff)
#   - invoice.payment_succeeded
```

---

## 9. Testing Strategy

### 9.1 Unit Tests (Not V5 - Future)
- API key validation logic
- Credit decrement function
- Webhook signature verification

### 9.2 Integration Tests

**Test 1: Valid API Key**
```bash
curl -H "X-API-Key: cg_beta_test_2026" \
  https://api.carrierguard.io/v1/check/3956733
# Expected: 200 OK with full report
```

**Test 2: Invalid API Key**
```bash
curl -H "X-API-Key: invalid_key" \
  https://api.carrierguard.io/v1/check/3956733
# Expected: 401 Unauthorized
```

**Test 3: No Credits**
```bash
# Manually set credits_remaining = 0 in Supabase
curl -H "X-API-Key: cg_beta_test_2026" \
  https://api.carrierguard.io/v1/check/3956733
# Expected: 402 Payment Required
```

**Test 4: Stripe Webhook**
```bash
stripe trigger checkout.session.completed
# Expected: New API key created in Supabase
```

### 9.3 Manual QA Checklist
- [ ] API key auth blocks unauthorized requests
- [ ] Credits decrement after each verification
- [ ] Verifications are logged to Supabase
- [ ] Stripe checkout creates API key
- [ ] Subscription cancellation deactivates key
- [ ] PDF generation still works
- [ ] Health endpoint is public (no auth)

---

## 10. Rollback Plan

**If V5 deployment fails:**

1. **Revert to V4:**
   ```bash
   gcloud run services update trucking-risk-api \
     --image gcr.io/trucking-risk-api-1767698457/trucking-risk-api:v4
   ```

2. **Remove Stripe webhook:**
   - Delete webhook endpoint in Stripe Dashboard

3. **Keep Supabase data:**
   - Do NOT delete tables (audit log is permanent)

**Risk Mitigation:**
- Deploy to a staging Cloud Run service first
- Test with beta keys before going live
- Keep V4 container image tagged

---

## 11. Success Metrics

### 11.1 Technical Metrics
- API response time < 3 seconds (p95)
- Webhook processing time < 500ms
- Database query time < 100ms
- Zero unauthorized access attempts succeed

### 11.2 Business Metrics
- First paying customer within 7 days
- 10 active API keys within 30 days
- 1,000 verifications logged within 60 days
- < 1% churn rate

---

## 12. Future Enhancements (Post-V5)

- [ ] Customer dashboard (view usage, download invoices)
- [ ] Multi-tier pricing (Starter/Pro/Enterprise)
- [ ] Webhook delivery to customer endpoints
- [ ] Bulk verification API endpoint
- [ ] Rate limiting (requests per minute)
- [ ] API key rotation
- [ ] Team/organization accounts
- [ ] Usage analytics dashboard

---

## 13. Approval & Sign-off

**Reviewed by:** _____________  
**Approved by:** _____________  
**Date:** _____________  

**Next Step:** Generate implementation task list

---

**End of Technical Specification**
