# CarrierGuard V5 Implementation Task List
**Version:** 5.0 (Revenue-Ready)  
**Created:** 2026-01-09  
**Total Estimated Time:** 6-8 hours

---

## 📋 Task Overview

| Phase | Tasks | Time | Status |
|-------|-------|------|--------|
| **Phase 1: Infrastructure** | 5 tasks | 1.5 hrs | ⬜ Not Started |
| **Phase 2: Database** | 3 tasks | 1 hr | ⬜ Not Started |
| **Phase 3: Authentication** | 4 tasks | 1.5 hrs | ⬜ Not Started |
| **Phase 4: Stripe Integration** | 6 tasks | 2 hrs | ⬜ Not Started |
| **Phase 5: Testing** | 5 tasks | 1 hr | ⬜ Not Started |
| **Phase 6: Deployment** | 3 tasks | 30 min | ⬜ Not Started |
| **Total** | **26 tasks** | **7.5 hrs** | **0% Complete** |

---

## 🔴 Phase 1: Infrastructure Setup (1.5 hours)

### Task 1.1: Create Supabase Project
**Time:** 15 minutes  
**Dependencies:** None  
**Acceptance Criteria:**
- [ ] Supabase project created
- [ ] Region set to `us-central1` (or closest to Cloud Run)
- [ ] Project URL and anon key copied
- [ ] Added to `.env` file

**Commands:**
```bash
# Go to supabase.com
# Create new project
# Choose region: us-central1
# Copy credentials:
# SUPABASE_URL=https://xyz.supabase.co
# SUPABASE_KEY=eyJhbGc...
```

---

### Task 1.2: Setup Stripe Account
**Time:** 20 minutes  
**Dependencies:** None  
**Acceptance Criteria:**
- [ ] Stripe account created (or logged in)
- [ ] Test mode enabled
- [ ] API keys copied (secret key + webhook secret)
- [ ] Added to `.env` file

**Commands:**
```bash
# Go to stripe.com/dashboard
# Get API keys from Developers → API Keys
# STRIPE_SECRET_KEY=sk_test_...
# STRIPE_WEBHOOK_SECRET=whsec_test_... (from Stripe CLI later)
```

---

### Task 1.3: Create Stripe Products
**Time:** 20 minutes  
**Dependencies:** Task 1.2  
**Acceptance Criteria:**
- [ ] Tier 1 product created ($199/mo, 300 checks)
- [ ] Tier 2 product created ($499/mo, 1000 checks)
- [ ] Tier 3 product created ($2,499/mo, 10,000 checks)
- [ ] Price IDs copied to `.env`
- [ ] Metadata added to each price (`tier=tier_1`, `monthly_limit=300`)

**Steps:**
```bash
# Stripe Dashboard → Products → Create Product
# Product 1: "CarrierGuard Dispatcher"
#   - Price: $199/mo recurring
#   - Metadata: tier=tier_1, monthly_limit=300
#   - Copy price ID → STRIPE_PRICE_ID_TIER1

# Product 2: "CarrierGuard Compliance Shield"
#   - Price: $499/mo recurring
#   - Metadata: tier=tier_2, monthly_limit=1000
#   - Copy price ID → STRIPE_PRICE_ID_TIER2

# Product 3: "CarrierGuard High Volume"
#   - Price: $2,499/mo recurring
#   - Metadata: tier=tier_3, monthly_limit=10000
#   - Copy price ID → STRIPE_PRICE_ID_TIER3
```

---

### Task 1.4: Create Founder's Deal Coupon
**Time:** 10 minutes  
**Dependencies:** Task 1.3  
**Acceptance Criteria:**
- [ ] Coupon created with code `FOUNDER_BETA`
- [ ] Discount: $300/month off forever
- [ ] Max redemptions: 5
- [ ] Applies to Tier 2 only

**Steps:**
```bash
# Stripe Dashboard → Coupons → Create Coupon
# Code: FOUNDER_BETA
# Discount: $300/month off
# Duration: Forever
# Max redemptions: 5
# Applies to: CarrierGuard Compliance Shield product
```

---

### Task 1.5: Setup Resend Account
**Time:** 10 minutes  
**Dependencies:** None  
**Acceptance Criteria:**
- [ ] Resend account created
- [ ] API key generated
- [ ] Added to `.env` file
- [ ] Domain verified (optional for beta)

**Commands:**
```bash
# Go to resend.com
# Sign up with GitHub
# Create API key
# RESEND_API_KEY=re_...
```

---

## 🟡 Phase 2: Database Setup (1 hour)

### Task 2.1: Deploy Database Schema
**Time:** 15 minutes  
**Dependencies:** Task 1.1  
**Acceptance Criteria:**
- [ ] `api_keys` table created
- [ ] `verifications` table created
- [ ] All indexes created
- [ ] Schema verified in Supabase Studio

**Commands:**
```sql
-- In Supabase SQL Editor, run the schema from TECH_SPEC_V5.md Section 3.1-3.2
-- Tables: api_keys, verifications
-- Indexes: idx_api_keys_key, idx_api_keys_active, etc.
```

---

### Task 2.2: Deploy Postgres Functions
**Time:** 15 minutes  
**Dependencies:** Task 2.1  
**Acceptance Criteria:**
- [ ] `decrement_credits()` function created
- [ ] `reset_credits()` function created
- [ ] `get_tier_limit()` function created
- [ ] `reset_credits_by_subscription()` function created
- [ ] Functions tested in SQL Editor

**Commands:**
```sql
-- In Supabase SQL Editor, run functions from TECH_SPEC_V5.md Section 3.3
-- Test: SELECT get_tier_limit('tier_2'); -- Should return 1000
```

---

### Task 2.3: Create Test API Keys
**Time:** 10 minutes  
**Dependencies:** Task 2.2  
**Acceptance Criteria:**
- [ ] 3 test API keys created manually
- [ ] Keys added to database with different tiers
- [ ] Keys tested with SQL queries

**Commands:**
```sql
-- Insert test keys for local development
INSERT INTO api_keys (key, company, email, tier, credits_remaining, credits_total, monthly_limit, active)
VALUES 
  ('cg_test_tier1_local', 'Test Company 1', 'test1@example.com', 'tier_1', 300, 300, 300, true),
  ('cg_test_tier2_local', 'Test Company 2', 'test2@example.com', 'tier_2', 1000, 1000, 1000, true),
  ('cg_test_tier3_local', 'Test Company 3', 'test3@example.com', 'tier_3', 999999, 999999, 999999, true);
```

---

## 🟢 Phase 3: Authentication & Core API (1.5 hours)

### Task 3.1: Install Dependencies
**Time:** 5 minutes  
**Dependencies:** None  
**Acceptance Criteria:**
- [ ] `supabase` package added to requirements.txt
- [ ] `stripe` package added
- [ ] `resend` package added
- [ ] Dependencies installed locally

**Commands:**
```bash
cd ~/projects/trucking-risk-api
echo "supabase==2.10.0" >> requirements.txt
echo "stripe==11.1.0" >> requirements.txt
echo "resend==2.4.0" >> requirements.txt
uv pip install -r requirements.txt
```

---

### Task 3.2: Add Supabase Client to main.py
**Time:** 10 minutes  
**Dependencies:** Task 3.1  
**Acceptance Criteria:**
- [ ] Supabase client initialized in main.py
- [ ] Environment variables loaded
- [ ] Client tested with simple query

**Code:**
```python
import os
from supabase import create_client, Client

# Initialize Supabase
supabase: Client = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_KEY")
)
```

---

### Task 3.3: Implement API Key Validation
**Time:** 30 minutes  
**Dependencies:** Task 3.2  
**Acceptance Criteria:**
- [ ] `verify_api_key()` function created
- [ ] Queries Supabase for API key
- [ ] Checks `active` status
- [ ] Checks `credits_remaining > 0`
- [ ] Returns key data or None

**Code:**
```python
def verify_api_key(request: Request) -> Optional[dict]:
    api_key = request.headers.get('X-API-Key')
    if not api_key:
        return None
    
    response = supabase.table('api_keys') \
        .select('*') \
        .eq('key', api_key) \
        .eq('active', True) \
        .execute()
    
    if not response.data:
        return None
    
    key_data = response.data[0]
    if key_data.get('credits_remaining', 0) <= 0:
        return None
    
    return key_data
```

---

### Task 3.4: Protect /v1/check Endpoint
**Time:** 30 minutes  
**Dependencies:** Task 3.3  
**Acceptance Criteria:**
- [ ] Auth check added to `/v1/check/{dot_number}`
- [ ] Returns 401 if invalid API key
- [ ] Returns 402 if no credits (with upsell message)
- [ ] Credits decremented after successful check
- [ ] Usage headers added to response

**Code:**
```python
@app.get("/v1/check/{dot_number}")
async def check_carrier(dot_number: str, request: Request):
    # Auth
    key_data = verify_api_key(request)
    if not key_data:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")
    
    # Check credits
    if key_data.get('credits_remaining', 0) <= 0:
        tier = key_data.get('tier', 'tier_1')
        upgrade_urls = {
            'tier_1': 'https://buy.stripe.com/upgrade_to_tier2',
            'tier_2': 'https://buy.stripe.com/upgrade_to_tier3'
        }
        raise HTTPException(
            status_code=402,
            detail={
                "error": "QUOTA_EXCEEDED",
                "message": "CRITICAL: Verification blocked. You have hit your limit.",
                "immediate_solution": "Your risk checking has been paused. Upgrade here:",
                "upgrade_url": upgrade_urls.get(tier),
                "missed_opportunity": "You are blind to carrier risk until you upgrade.",
                "credits_remaining": 0,
                "credits_total": key_data['credits_total']
            }
        )
    
    # Consume credit
    supabase.rpc('decrement_credits', {'key_id': key_data['id']}).execute()
    
    # ... existing carrier check logic ...
    
    # Add usage headers (value reinforcement)
    response.headers['X-Credits-Remaining'] = str(key_data['credits_remaining'] - 1)
    response.headers['X-Credits-Total'] = str(key_data['credits_total'])
    
    # Calculate total risk alerts found this billing cycle
    total_flags = supabase.table('verifications') \
        .select('flags') \
        .eq('api_key_id', key_data['id']) \
        .gte('created_at', billing_cycle_start) \
        .execute()
    
    risk_count = sum(len(v.get('flags', [])) for v in total_flags.data)
    response.headers['X-Risk-Alerts-Found'] = str(risk_count)
    
    return result
```

---

### Task 3.5: Add Audit Logging
**Time:** 15 minutes  
**Dependencies:** Task 3.4  
**Acceptance Criteria:**
- [ ] `log_verification()` function created
- [ ] Logs every verification to `verifications` table
- [ ] Includes all required fields (dot_number, trust_score, etc.)
- [ ] Called after successful verification

**Code:**
```python
def log_verification(verification_id: str, api_key_id: str, dot_number: str, report_data: dict):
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

## 🔵 Phase 4: Stripe Integration (2 hours)

### Task 4.1: Install Stripe CLI
**Time:** 10 minutes  
**Dependencies:** None  
**Acceptance Criteria:**
- [ ] Stripe CLI installed
- [ ] Logged in with `stripe login`
- [ ] Test webhook forwarding works

**Commands:**
```bash
# Windows (via Scoop)
scoop install stripe

# Or download from: https://stripe.com/docs/stripe-cli
stripe login
stripe listen --forward-to localhost:8000/webhooks/stripe
```

---

### Task 4.2: Implement Webhook Handler
**Time:** 30 minutes  
**Dependencies:** Task 3.2  
**Acceptance Criteria:**
- [ ] `/webhooks/stripe` endpoint created
- [ ] Signature verification implemented
- [ ] Event routing logic added
- [ ] Returns 200 for all valid events

**Code:**
```python
import stripe

stripe.api_key = os.getenv("STRIPE_SECRET_KEY")

@app.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get('stripe-signature')
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, os.getenv("STRIPE_WEBHOOK_SECRET")
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    
    # Route events
    if event['type'] == 'checkout.session.completed':
        await handle_checkout_completed(event['data']['object'])
    elif event['type'] == 'customer.subscription.updated':
        await handle_subscription_updated(event['data']['object'])
    elif event['type'] == 'customer.subscription.deleted':
        await handle_subscription_canceled(event['data']['object'])
    elif event['type'] == 'invoice.payment_failed':
        await handle_payment_failed(event['data']['object'])
    elif event['type'] == 'invoice.payment_succeeded':
        await handle_payment_succeeded(event['data']['object'])
    
    return {"received": True}
```

---

### Task 4.3: Implement Checkout Handler
**Time:** 30 minutes  
**Dependencies:** Task 4.2  
**Acceptance Criteria:**
- [ ] `handle_checkout_completed()` function created
- [ ] Generates API key
- [ ] Generates setup token
- [ ] Stores in Supabase
- [ ] Sends setup email

**Code:** (See TECH_SPEC_V5.md Section 6.3)

---

### Task 4.4: Implement Subscription Handlers
**Time:** 20 minutes  
**Dependencies:** Task 4.2  
**Acceptance Criteria:**
- [ ] `handle_subscription_updated()` implemented
- [ ] `handle_subscription_canceled()` implemented
- [ ] `handle_payment_failed()` implemented (CRITICAL)
- [ ] `handle_payment_succeeded()` implemented

**Code:** (See TECH_SPEC_V5.md Section 6.2)

---

### Task 4.5: Implement Setup Page
**Time:** 20 minutes  
**Dependencies:** Task 3.2  
**Acceptance Criteria:**
- [ ] `/setup/{token}` endpoint created
- [ ] Verifies token validity and expiration
- [ ] Marks key as revealed
- [ ] Returns HTML page with API key
- [ ] Includes copy-to-clipboard button

**Code:** (See TECH_SPEC_V5.md Section 6.4)

---

### Task 4.6: Implement Email Sending
**Time:** 15 minutes  
**Dependencies:** Task 1.5  
**Acceptance Criteria:**
- [ ] Resend client initialized
- [ ] `send_setup_email()` function created
- [ ] Email includes setup link
- [ ] Email tested locally

**Code:**
```python
import resend

resend.api_key = os.getenv("RESEND_API_KEY")

def send_setup_email(customer_email: str, setup_url: str, tier: str, monthly_limit: int):
    tier_name = {
        'tier_1': 'Dispatcher',
        'tier_2': 'Compliance Shield',
        'tier_3': 'Enterprise'
    }.get(tier, 'Dispatcher')
    
    resend.Emails.send({
        "from": "CarrierGuard <api@carrierguard.io>",
        "to": customer_email,
        "subject": f"Your CarrierGuard API Key ({tier_name})",
        "html": f"""
        <h1>Welcome to CarrierGuard!</h1>
        <p>Your API key is ready. Click the link below to view it:</p>
        <p><a href="{setup_url}">View Your API Key</a></p>
        <p><strong>Plan:</strong> {tier_name}</p>
        <p><strong>Monthly Limit:</strong> {monthly_limit} verifications</p>
        <p><em>This link expires in 24 hours.</em></p>
        """
    })
```

---

## 🟣 Phase 5: Testing (1 hour)

### Task 5.1: Test Local API with Test Keys
**Time:** 15 minutes  
**Dependencies:** Phase 3 complete  
**Acceptance Criteria:**
- [ ] Local server starts without errors
- [ ] Valid API key returns 200
- [ ] Invalid API key returns 401
- [ ] Zero credits returns 402 with upsell message
- [ ] Credits decrement after each call

**Commands:**
```bash
# Start server
uv run uvicorn main:app --reload

# Test valid key
curl -H "X-API-Key: cg_test_tier1_local" http://localhost:8000/v1/check/3956733

# Test invalid key
curl -H "X-API-Key: invalid_key" http://localhost:8000/v1/check/3956733

# Test zero credits (manually set in Supabase first)
curl -H "X-API-Key: cg_test_tier1_local" http://localhost:8000/v1/check/3956733
```

---

### Task 5.2: Test Stripe Webhooks Locally
**Time:** 20 minutes  
**Dependencies:** Task 4.2, Task 4.1  
**Acceptance Criteria:**
- [ ] Stripe CLI forwarding webhooks
- [ ] `checkout.session.completed` creates API key
- [ ] `invoice.payment_failed` deactivates key
- [ ] `invoice.payment_succeeded` reactivates key
- [ ] Verified in Supabase

**Commands:**
```bash
# Terminal 1: Start server
uv run uvicorn main:app --reload

# Terminal 2: Start Stripe CLI
stripe listen --forward-to localhost:8000/webhooks/stripe

# Terminal 3: Trigger events
stripe trigger checkout.session.completed
stripe trigger invoice.payment_failed
stripe trigger invoice.payment_succeeded
```

---

### Task 5.3: Test Setup Page
**Time:** 10 minutes  
**Dependencies:** Task 4.5  
**Acceptance Criteria:**
- [ ] Setup link works
- [ ] API key displayed correctly
- [ ] Copy button works
- [ ] Token marked as revealed in database
- [ ] Expired/used token returns 404

**Commands:**
```bash
# Manually create a setup token in Supabase
# Visit: http://localhost:8000/setup/{token}
# Verify key is shown
# Verify token is marked revealed=true
```

---

### Task 5.4: Test Email Sending
**Time:** 10 minutes  
**Dependencies:** Task 4.6  
**Acceptance Criteria:**
- [ ] Email sent successfully
- [ ] Setup link in email works
- [ ] Email received in inbox

**Commands:**
```python
# In Python REPL or test script
send_setup_email(
    "your-email@example.com",
    "http://localhost:8000/setup/test_token_123",
    "tier_2",
    1000
)
```

---

### Task 5.5: Test Audit Logging
**Time:** 5 minutes  
**Dependencies:** Task 3.5  
**Acceptance Criteria:**
- [ ] Verification logged to database
- [ ] All fields populated correctly
- [ ] Full report JSON stored

**Commands:**
```bash
# Make API call
curl -H "X-API-Key: cg_test_tier1_local" http://localhost:8000/v1/check/3956733

# Check Supabase verifications table
# Verify row was created with correct data
```

---

## 🚀 Phase 6: Deployment (30 minutes)

### Task 6.1: Deploy to Cloud Run
**Time:** 10 minutes  
**Dependencies:** All phases complete  
**Acceptance Criteria:**
- [ ] Code committed to git
- [ ] Deployed to Cloud Run
- [ ] Environment variables set
- [ ] Service URL obtained

**Commands:**
```bash
cd ~/projects/trucking-risk-api
git add .
git commit -m "V5: Add authentication, Stripe integration, and audit logging"
git push

gcloud run deploy trucking-risk-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --timeout 300 \
  --set-env-vars SUPABASE_URL=$SUPABASE_URL,SUPABASE_KEY=$SUPABASE_KEY,STRIPE_SECRET_KEY=$STRIPE_SECRET_KEY,STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET,RESEND_API_KEY=$RESEND_API_KEY,GOOGLE_MAPS_KEY=$GOOGLE_MAPS_KEY,OPENAI_API_KEY=$OPENAI_API_KEY
```

---

### Task 6.2: Configure Production Stripe Webhook
**Time:** 10 minutes  
**Dependencies:** Task 6.1  
**Acceptance Criteria:**
- [ ] Webhook endpoint added in Stripe Dashboard
- [ ] Production webhook secret obtained
- [ ] Cloud Run env vars updated with production secret
- [ ] Test webhook delivery

**Steps:**
```bash
# Stripe Dashboard → Developers → Webhooks → Add endpoint
# URL: https://trucking-risk-api-....run.app/webhooks/stripe
# Events: checkout.session.completed, customer.subscription.updated, 
#         customer.subscription.deleted, invoice.payment_failed, 
#         invoice.payment_succeeded
# Copy webhook signing secret
# Update Cloud Run:
gcloud run services update trucking-risk-api \
  --set-env-vars STRIPE_WEBHOOK_SECRET=whsec_prod_...
```

---

### Task 6.3: Production Smoke Test
**Time:** 10 minutes  
**Dependencies:** Task 6.2  
**Acceptance Criteria:**
- [ ] Health endpoint returns 200
- [ ] Test API key works in production
- [ ] Test Stripe checkout flow (with $1 test payment)
- [ ] Webhook fires and creates API key
- [ ] Setup email received

**Commands:**
```bash
# Test health
curl https://trucking-risk-api-....run.app/health

# Test API (with test key from Supabase)
curl -H "X-API-Key: cg_test_prod_..." https://trucking-risk-api-....run.app/v1/check/3956733

# Test Stripe checkout (manual)
# Create a test checkout session in Stripe Dashboard
# Complete payment with test card: 4242 4242 4242 4242
# Verify webhook fires
# Verify email received
# Verify API key created in Supabase
```

---

## ✅ Completion Checklist

### Infrastructure
- [ ] Supabase project created (us-central1)
- [ ] Stripe products created (3 tiers)
- [ ] Founder's Deal coupon created
- [ ] Resend account setup

### Database
- [ ] Schema deployed
- [ ] Functions deployed
- [ ] Test keys created

### Code
- [ ] Dependencies installed
- [ ] API key auth implemented
- [ ] Credit system working
- [ ] Audit logging working
- [ ] Stripe webhooks implemented
- [ ] Setup page working
- [ ] Email sending working

### Testing
- [ ] Local tests pass
- [ ] Stripe webhooks tested
- [ ] Setup flow tested
- [ ] Email delivery tested

### Deployment
- [ ] Deployed to Cloud Run
- [ ] Production webhooks configured
- [ ] Production smoke test passed

---

## 🎯 Success Metrics

**Technical:**
- [ ] API response time < 3 seconds
- [ ] Webhook processing < 500ms
- [ ] Zero unauthorized access

**Business:**
- [ ] First test payment processed
- [ ] API key auto-provisioned
- [ ] Setup email delivered
- [ ] Customer can make API calls

---

## 📞 Support & Troubleshooting

**Common Issues:**

1. **Webhook signature verification fails:**
   - Check `STRIPE_WEBHOOK_SECRET` matches Stripe Dashboard
   - Ensure raw request body is used (not parsed JSON)

2. **Supabase queries fail:**
   - Verify `SUPABASE_URL` and `SUPABASE_KEY` are correct
   - Check region latency (should be <50ms)

3. **Email not sending:**
   - Verify `RESEND_API_KEY` is valid
   - Check Resend dashboard for delivery logs

4. **Credits not decrementing:**
   - Verify Postgres function `decrement_credits()` exists
   - Check function permissions in Supabase

---

**End of Implementation Task List**
