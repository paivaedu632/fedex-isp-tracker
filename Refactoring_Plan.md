# SYSTEM AUDIT: THE FEDEX EXPLOIT REFACTORING PLAN
**Subject:** Mutating `carrier-guard` into `fedex-isp-tracker`
**Status:** **Architect Declassification.**

You are performing a "Heart Transplant." We are taking the data-ingestion organs from Carrier-Guard (which relied on users bringing DOT numbers) and installing them into the FedEx ISP Tracker (which automatically hunts ISPs and forces them through a compliance paywall).

Here is the 4-Phase execution protocol to gut the codebase and rewire it for the FedEx Exploit.

---

### **PHASE 1: THE DATA ENGINE MUTATION (Python Backend)**
*In Carrier-Guard, `scraper.py` looked up a single DOT number. In FedEx, we need a hunter-killer script that finds the ISPs and checks their Safety Scores.*

1. **Retain and Modify `scraper.py`:**
   * Keep the Playwright/BeautifulSoup core.
   * **Add Target A (The Geofence Hunt):** Create a new function `find_isps_by_zip(zip_code)`. This will query the FMCSA registry for any motor carriers within a 15-mile radius of a FedEx Hub zip code with 5 to 50 power units.
   * **Add Target B (The Kill Shot):** Update the scraper to explicitly grab the **"Driver Fitness"** BASIC score from the FMCSA SMS system. This is the metric we use to terrify the ISP owner into buying the software.

2. **Repurpose `forensics.py` (The Virtual Office Check):**
   * Keep the Google Maps / LLM Virtual Office detection. 
   * **Why?** If an ISP is operating out of a UPS Store, the Station Coordinator will want to know. It adds immediate "Audit Value" to the free Coordinator dashboard.

### **PHASE 2: DATABASE RE-ALIGNMENT (Supabase)**
*Carrier-Guard was built on API Keys and Credit Limits (`api_keys`, `verifications`). The FedEx Exploit is built on Users and Subscriptions (`stations`, `isps`, `drivers`).*

1. **Delete old schema:** Drop `api_keys` and `verifications`.
2. **Install the FedEx Schema (from Tech Spec):**
   * `stations` (The Proxy: FedEx Hubs & Coordinator Emails)
   * `isps` (The Customer: Trucking Companies & Stripe Subscription Status)
   * `drivers` (The Liability: Names & DOT Medical Card Expiration Dates)
3. **Storage Bucket:** Create a private Supabase Storage bucket called `med-cards` for PDFs.

### **PHASE 3: REWIRING THE TOLLBOOTH (Stripe & API)**
*Carrier-Guard charged per API call. FedEx charges a flat $49/month SaaS fee.*

1. **Modify `main.py` Webhooks:**
   * Remove the `credits_remaining` logic.
   * Update the `checkout.session.completed` webhook to switch the ISP's `subscription_status` from `inactive` to `active` in the `isps` table.
   * Update `customer.subscription.deleted` to lock them out by reverting status to `inactive`.
2. **Shift API Authentication:**
   * Remove the `X-API-Key` headers.
   * Implement standard JWT authentication (via Supabase Auth) so ISPs and Coordinators can log into the web portal.

### **PHASE 4: THE FRONTEND SKIN (Next.js + Shadcn + v0)**
*Carrier-Guard had no UI (it was an API). FedEx requires a dashboard to execute the Trojan Distribution maneuver.*

1. **Initialize the UI Repo:** Run `npx create-next-app` to set up the frontend.
2. **Use v0 / Shadcn for Rapid UI:**
   * **The Coordinator View:** Build a master data grid showing a list of ISPs with Red/Green traffic light status indicators.
   * **The ISP View (The Paywall):** Build a restricted dashboard. If `subscription_status == 'inactive'`, display a massive Stripe Checkout modal. If active, show an upload dropzone for DOT Medical Cards and a list of their drivers.

---

### **EXECUTION CHECKPOINT**
You have already copied `scraper.py` and `models.py` into the `fedex-isp-tracker` folder.

**The next operational step is Phase 1.** Do you want me to update `scraper.py` to add the **FMCSA Driver Fitness (SMS)** scraping logic, or do you want to start building the **Next.js/v0 UI components**?
