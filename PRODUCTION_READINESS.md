# CarrierGuard Production Readiness Plan

This document outlines the critical path for launching CarrierGuard in a production environment.

## 1. Security & Infrastructure
- [ ] **Restrict CORS Policy**: Update `allow_origins` in `main.py` to only include the production domain (e.g., `carrierguard.io`).
- [ ] **Implement Rate Limiting**: Add a rate-limiting middleware (e.g., `slowapi`) to protect forensic and OCR endpoints from heavy abuse.
- [ ] **Structured Logging**: Replace `print()` statements with a proper Python `logging` configuration (JSON format for cloud logging).
- [ ] **Health Probes**: Add a `/health` endpoint for monitoring and auto-healing in production.
- [ ] **Environment Secrecy**: Audit all `.env` requirements and ensure they are populated in the production CI/CD pipeline.

## 2. Billing & Subscription Lifecycle
- [x] **Stripe Customer Portal**: Integrated self-service billing management for Stations and ISPs.
- [ ] **Subscription Grace Period**: Update the paywall logic to allow a 3-7 day grace period for `past_due` subscriptions before hard-locking the forensic dashboard.
- [ ] **Dynamic Pricing Control**: Move Stripe Price IDs from hardcoded variables in `main.py` to environment variables (`STRIPE_PRICE_ID_PRO`, etc.).
- [ ] **Tax Compliance**: Enable automatic tax calculation in Stripe Checkout sessions.

## 3. Forensic Intelligence Refinement
- [ ] **FMCSA Scraper Fallbacks**: Implement a retry mechanism and a "Maintenance Mode" error state for the scraper (FMCSA SAFER is notoriously unstable).
- [ ] **Regional Threat Calibration**: Allow Hub Coordinators to adjust risk weightings (e.g., weight high-theft ZIP codes more heavily).
- [ ] **Legal Disclaimers**: Add disclaimers to the Audit PDF and Dashboard stating that "Forensic Intel is for advisory purposes and requires human verification."

## 4. Operational UX
- [ ] **Real-time Hunt Progress**: Use Supabase Realtime or WebSockets to show a live progress bar/log while the "Hunt" is running.
- [ ] **Branded Notification Templates**: Customize Resend email templates with CarrierGuard branding.
- [ ] **Station Onboarding Workflow**: Create a setup wizard for new Station Coordinators to link their geofence and billing.

## 5. Launch Checklist
- [ ] **Connect Custom Domain**: Point `carrierguard.io` to the production frontend.
- [ ] **SSL Certification**: Ensure all traffic is encrypted via HTTPS.
- [ ] **Database Backup Strategy**: Configure daily point-in-time recovery (PITR) in Supabase.
- [ ] **Analytics & Tracking**: Integrate usage analytics (PostHog/Umami).
