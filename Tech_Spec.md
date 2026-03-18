# FedEx ISP Tracker - Technical Specification

## Overview
FedEx ISP Tracker is a specialized compliance platform designed to automate DOT compliance auditing and driver fitness monitoring for **FedEx Ground Station Coordinators** and their **Independent Service Providers (ISPs)**.

## Architecture

* **Frontend:** Next.js (React), Tailwind CSS, Shadcn UI
  * Real-time ISP Compliance Matrix
  * Dynamic Paywalls for ISP Onboarding
  * "Smart Scan" Driver Upload Modal
* **Backend:** FastAPI (Python)
  * Async Endpoints for concurrent execution
  * Thread-pool offloading for synchronous PostgreSQL calls to prevent event loop blocking
* **Database:** Supabase (PostgreSQL)
  * RLS policies and JWT authentication securing cross-tenant data.
* **Integrations:**
  * **OpenAI GPT-4o-mini:** AI OCR document scanning to instantly parse DOT Medical Cards.
  * **Stripe:** Subscription billing workflows handling Station and ISP tiers.
  * **Twilio:** SMS compliance mandate alerts pushed directly to ISP mobile devices.
  * **Resend:** Automated email outreach delivery.
  * **Selenium / FMCSA SAFER:** Headless web scraping targeting FMCSA datasets for real-time safety metrics.
* **Reports:** PDFKit / Jinja2 generated forensic dossiers covering risk levels and virtual office discrepancies.

## Core Modules

* `main.py`: Main FastAPI application, routing endpoints, authentication blocks, and dependency injection.
* `scraper.py`: Headless browser scraping logic to pull real-time FMCSA and out-of-service safety datasets.
* `forensics.py`: Risk calculation algorithms scoring based on safety violations and physical footprint logic.
* `ocr.py`: Base64 AI analysis extracting expiration dates, CDL numbers, and validity signals from DOT Medical Cards.
* `reports.py`: PDF dossier generator strictly formatting the parsed non-compliant metrics.
* `ui/lib/api.ts`: Frontend hooks integrating the backend interface.
* `ui/app/page.tsx` & `ui/app/isp/[id]/page.tsx`: Dynamic NextJS routing serving distinct Coordinator and ISP compliance scopes.

## Database Schema Highlights

The database is composed of three interconnected primary tables defining the ecosystem constraints.

* **stations:** Tracks FedEx Station Coordinators, their subscription tiers, `forensic_checks_limit`, and Stripe details.
* **isps:** Tracks DOT Numbers, fitness scores, virtual office risks (`has_virtual_office_risk`), structured `forensic_flags`, and calculated trust ratings ensuring compliance parity.
* **drivers:** Details individual drivers linked to an ISP, retaining `medical_card_expiration` spans and AI-validated boolean states.
