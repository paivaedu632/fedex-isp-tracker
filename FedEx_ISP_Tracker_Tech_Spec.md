# FedEx ISP Compliance Tracker (DOT Vault)
**Version:** 1.0 (High-Velocity SaaS)
**Target:** Cash in bank ≤ 30 days
**Architecture:** Pure Code (Next.js + Supabase + Stripe)

---

## 1. System Overview

### 1.1 Objective
To build a highly restricted, vertical-specific compliance dashboard used by FedEx Ground Station Coordinators to mandate the uploading of DOT Medical Certificates by independent trucking contractors (ISPs).

### 1.2 The "Trojan" Distribution Model
- **The Proxy:** The FedEx Station Coordinator (receives the software for **FREE**).
- **The Hostage:** The ISP Trucking Owner (forced to use the software by the Coordinator).
- **The Tollbooth:** A $49/month Stripe paywall the ISP must pass to upload their mandatory compliance documents.

### 1.3 Tech Stack
- **Frontend / API:** Next.js 14 (App Router) - Handles UI, routing, and secure API endpoints.
- **Styling:** Tailwind CSS + shadcn/ui - Institutional, robust, and fast UI component library.
- **Database / Auth:** Supabase (PostgreSQL) - Row Level Security (RLS) ensures ISPs only see their own drivers. Magic Link/Email auth.
- **Storage:** Supabase Storage - Secure PDF/image hosting for DOT Medical Cards.
- **Payments:** Stripe Checkout + Webhook - Subscriptions and paywalls.

---

## 2. Core User Roles & Workflows

### 2.1 The Station Coordinator (Admin/Proxy)
*Receives a free account created by the Operator.*
- **Dashboard View:** A master grid of every ISP operating out of their station.
- **Visual Status:** A traffic-light system indicating overall compliance for each ISP (Green = All drivers compliant, Red = One or more drivers expired/expiring).
- **Driver Drilldown:** Can click on an ISP to see specific drivers and view/download the uploaded DOT Medical Card PDFs.
- **Action:** Sends a single mandate email to all ISPs to create an account and upload cards.

### 2.2 The ISP Owner (The Paying Customer)
*Self-serves via the Coordinator's mandate link.*
- **Onboarding:** Creates an account using Supabase Auth.
- **The Paywall:** Upon first login, Next.js middleware checks `subscription_status`. If `null` or `canceled`, they are forced to a Stripe Checkout page ($49/mo).
- **The Dashboard:** Once paid, they can add drivers, input DOT expiration dates, and upload the PDF proof.
- **The Ticking Clock:** The dashboard aggressively red-flags any of their drivers expiring within 30 days.

---

## 3. Database Schema (Supabase PostgreSQL)

### 3.1 `stations`
The physical FedEx hubs.
```sql
CREATE TABLE stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,          -- e.g., "Chicago North Hub 606"
  coordinator_email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.2 `isps` (The Customers)
The independent trucking companies.
```sql
CREATE TABLE isps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID REFERENCES stations(id) ON DELETE CASCADE,
  owner_email TEXT UNIQUE NOT NULL,    -- Maps to Supabase auth.users
  company_name TEXT NOT NULL,          -- e.g., "Apex Logistics Inc."
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  subscription_status TEXT DEFAULT 'inactive', -- active, past_due, canceled
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.3 `drivers` (The Friction/Liability)
The physical assets that hold the DOT Medical Cards.
```sql
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  isp_id UUID REFERENCES isps(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  cdl_number TEXT,
  dot_med_card_expiration DATE NOT NULL,
  med_card_file_path TEXT,     -- Path in Supabase Storage bucket
  status TEXT GENERATED ALWAYS AS (
    CASE
      WHEN dot_med_card_expiration < CURRENT_DATE THEN 'EXPIRED'
      WHEN dot_med_card_expiration <= CURRENT_DATE + INTERVAL '30 days' THEN 'EXPIRING_SOON'
      ELSE 'COMPLIANT'
    END
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.4 Row Level Security (RLS) Policies
- **Coordinators:** `SELECT` access to `isps` and `drivers` where `station_id` matches their assigned station.
- **ISPs:** `SELECT`, `INSERT`, `UPDATE` access **only** to their own `isp` record and their own `drivers` (where `isp_id = auth.uid()`).

---

## 4. Architecture & Key Endpoints

### 4.1 Frontend Routes (Next.js)
- `/login` - Magic link or email/password auth.
- `/coordinator` - Protected route. Rejects any user who isn't explicitly flagged as a coordinator.
- `/dashboard` - Protected route for ISPs. Middleware intercepts and redirects to `/checkout` if `subscription_status !== 'active'`.
- `/checkout` - Stripe embedded checkout or redirect.

### 4.2 API Routes
- `POST /api/webhooks/stripe` - Listens for `checkout.session.completed`, `customer.subscription.deleted`, and `invoice.payment_failed`. Updates the `subscription_status` in the `isps` table immediately.

### 4.3 Supabase Storage
- **Bucket:** `med-cards` (Private).
- RLS ensures an ISP can only upload/read files belonging to their `isp_id`. Coordinators have read-only access to files for their station.

---

## 5. The Setup & Execution Protocol

### Step 1: Scaffold (Hours 0-4)
```bash
npx create-next-app@latest isp-tracker --tailwind --eslint --typescript --app
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card input label table badge
```

### Step 2: Database & Auth (Hours 4-10)
- Provision Supabase project.
- Execute the 3 SQL table creations and RLS rules.
- Integrate `@supabase/ssr` into Next.js App Router.

### Step 3: Components & UI (Hours 10-24)
- **Coordinator View:** A wide table showing all ISPs grouped by status.
- **ISP View:** A clean dashboard to add a driver name, date picker for expiration, and a file dropzone to upload the PDF straight to Supabase Storage.

### Step 4: Monetization (Hours 24-30)
- Create a $49/mo product in Stripe ("ISP DOT Compliance Portal").
- Wire the Stripe webhook to the Next.js API route.
- Implement the Next.js Middleware to enforce the paywall.

### Step 5: The Strike (Hours 30+)
- Deploy to Vercel.
- Locate 5 FedEx Station Coordinators on LinkedIn.
- Execute the Trojan Pitch.
- Let the Coordinators send the mandate.
- Watch the Stripe webhooks fire.
