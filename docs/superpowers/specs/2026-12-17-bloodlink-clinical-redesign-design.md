# BloodLink — Clean Clinical Light UI/UX Design Spec

**Date:** 2026-12-17  
**Workspace:** `c:\Users\HP\BloodLink`  
**Direction:** Clean Clinical Light (Modular Vite + React + Tailwind CSS)

## 1. Goal & Scope
Rebuild the provided BloodLink single-file React + Firebase emergency blood-donation coordinator with **100% functional parity** while transforming the UI/UX from a dark single-column layout into a crisp **Clean Clinical Light** medical web & mobile application.

## 2. Architecture
- **Frontend Stack:** React 18, Vite 5, Tailwind CSS 3, `lucide-react`.
- **Dual Persistence Layer (`src/services/dataStore.js`):**
  - **Firebase Mode:** Automatically activates when `__firebase_config` (Canvas global) or `VITE_FIREBASE_CONFIG` / `VITE_FIREBASE_API_KEY` env variables exist. Preserves exact Firestore paths (`artifacts/{appId}/public/data/...` and `artifacts/{appId}/users/{uid}/profile/main`) and Firebase Auth (`signInWithCustomToken` / `signInAnonymously`).
  - **Local Demo Mode:** Automatically activates when no Firebase config is provided, using reactive `localStorage` persistence with identical collections, real-time listener semantics, and initial seeding so the app runs out-of-the-box locally.

## 3. Visual System
- **Canvas & Surfaces:** Alabaster (`#F8FAFC`) background, pure white (`#FFFFFF`) elevated cards with `1px` `#E2E8F0` borders.
- **Semantic Accents:**
  - Emergency Crimson (`#E11D48`) for critical blood alerts, blood-group badges, and primary emergency CTAs.
  - Verified Emerald (`#059669`) for hospital-verified badges, DPDP-unlocked records, and completed journey milestones.
  - Clinical Amber (`#D97706`) for pending admin review and 90-day donation cooldowns.
- **Typography:** `Plus Jakarta Sans` for UI copy and `JetBrains Mono` (`tabular-nums`) for distances, ETAs, and donor match telemetry.

## 4. Functional Parity & Component Boundaries
1. **Shell (`SidebarNav`, `TopHeader`, `KpiStrip`, `MobileBottomNav`):**
   - 4-persona role switcher (`donor`, `requester`, `hospital`, `admin`).
   - 5 tabs (`feed`, `create`, `tracking`, `profile`, `admin`) with live count badges.
   - `Test FCM Alert` simulator button and `Mobile Frame` / `Full View` viewport toggle.
2. **Emergencies Feed (`EmergencyFeed`, `RequestDetailDrawer`, `DonorReadinessPanel`):**
   - Blood-group filter bar (`All`, `Matches Mine`, individual blood groups).
   - Cards with urgency accent strip, `Alerted / Accepted / Pending` progress bar, DPDP lock/unlock sub-record, slide-over detail drawer, and `Accept` / `Decline` / `Verify & Dispatch` actions.
   - Right panel for Donor Readiness (availability toggle, 8 blood-group pills, 5–50 km radius slider, 90-day cooldown bar + `Simulate Toggle`) and Verified Blood Centres (Hyderabad).
3. **Create Request (`CreateRequestForm`):**
   - 3-step clinical form: Blood Group & Units/Urgency, Hospital selector, DPDP Confidential Patient Sub-Record + Fast-Track Volunteer Verification checkbox.
4. **Live Journey Tracker (`JourneyTracker`):**
   - Custom SVG Route Map showing donor-to-hospital transit progress and ETA.
   - Opt-in Live GPS Consent toggle (auto-expires on `donation_confirmed`).
   - 5-stage stepper (`accepted` -> `travelling` -> `arrived` -> `checked_in` -> `donation_confirmed`) with sequential milestone trigger buttons and `unitsFulfilled` / `fulfilled` status updates.
5. **Donor Profile (`DonorProfile`):**
   - Editable identity/contact/zone/organization fields and DPDP consent toggle.
6. **Admin & Hospital Console (`AdminConsole`):**
   - Pending Emergency Request Verification Queue (`Approve & Dispatch FCM`).
   - Donor Blood-Group Verification Registry (`Verify Blood Group` toggle + cooldown indicator).
   - Searchable/filterable Immutable Audit Log stream.
7. **Overlays (`FcmPushModal`, `ToastBanner`):**
   - Simulated FCM Emergency Broadcast modal with DPDP note and live counters.
