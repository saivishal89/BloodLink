# BloodLink — System Architecture & External Integrations

**Tagline:** *"Every Drop Connects. Every Life Matters."*  
**Document:** `01-system-architecture.md`  
**Status:** Pre-Implementation Architecture Specification (Section 17)

---

## 1. Platform Overview

BloodLink is a multi-platform emergency blood-donation coordination platform connecting **Donors**, **Requesters / Patients**, **Volunteers**, **Hospitals**, and **Administrators** in real time.

### Subsystems & Target Directory Layout

Keeping the existing root Vite prototype untouched, the production monorepo is organized into three isolated, independently deployable subsystems:

```text
BloodLink/
├── apps/
│   ├── mobile-flutter/          # Flutter (Android & iOS) — 5 roles, 18 screens
│   └── admin-web/               # Next.js (App Router) + TypeScript + Tailwind CSS
├── backend/
│   └── firebase/
│       ├── firestore.rules      # Zero-trust RBAC & DPDP field protection
│       ├── storage.rules        # Certificate PDFs & hospital verification docs
│       ├── firestore.indexes.json
│       └── functions/           # TypeScript Cloud Functions v2 (triggers & HTTPS callables)
└── docs/
    └── architecture/            # Authoritative specs (01..05)
```

---

## 2. Subsystem Responsibilities

### A. Mobile Application (`apps/mobile-flutter`)
- **Framework:** Flutter (Dart), targeting Android (API 24+) and iOS (14+).
- **State & Architecture:** Feature-first clean architecture (`features/{auth,requests,matching,tracking,hospitals,certificates,notifications,profile}`) using Riverpod/Bloc + GoRouter with role-guarded navigation.
- **Design System:** Deep Red primary (`#B91C1C` / `#DC2626`), White surface (`#FFFFFF`), Light neutral canvas (`#F8FAFC`), Dark charcoal accent (`#1E293B`), rounded cards, accessible contrast (`>= 4.5:1`), clear status chips.
- **Capabilities:**
  - Firebase Auth (Phone OTP + Email/Password), FCM push & foreground/background handlers.
  - Real-time Firestore listeners for broadcasts, slot availability, and journey milestones.
  - Google Maps SDK (`google_maps_flutter`) + Geolocator with explicit consent gates.
  - PDF certificate download/viewing (generated server-side or verified signed URLs from Firebase Storage).
- **18 Required Screens:**
  1. Splash Screen
  2. Onboarding
  3. Login
  4. Registration
  5. Role Selection
  6. Home Dashboard
  7. Donor Dashboard
  8. Request Blood
  9. Emergency Request Details
  10. Donor Matching
  11. Request Tracking
  12. Maps
  13. Notifications
  14. Donation History
  15. Certificates
  16. Profile
  17. Settings
  18. Help & Support

### B. Admin Web Dashboard (`apps/admin-web`)
- **Framework:** Next.js (React + TypeScript) + Tailwind CSS.
- **Layout:** Desktop & tablet responsive command center (`Admin` & `Hospital` portals).
- **Capabilities:**
  - Firebase Auth + Custom Claims verification (`admin` / `hospital` gate).
  - Live analytics KPIs (users, donors, active requests, completed donations, pending approvals, emergency requests, verified hospitals, cancellation stats).
  - 11 management modules: User Management, Donor Management, Request Management, Hospital Verification, Volunteer Management, Donation Verification, Notifications, Reports, Feedback, Fraud Monitoring, Platform Settings.
  - Search, multi-facet filtering, cursor-based Firestore pagination, and CSV/JSON export.

### C. Firebase Backend Infrastructure (`backend/firebase`)
- **Firebase Authentication:** Identity verification + server-assigned Custom Claims (`role`, `hospitalId`, `verified`).
- **Cloud Firestore:** 13 normalized collections with composite indexes and transaction-backed slot counters.
- **Firebase Cloud Functions (v2, TypeScript):** All privileged mutations, atomic slot reservations, matching fan-out, FCM dispatch, PDF certificate generation, rate limiting, and immutable audit logging.
- **Firebase Cloud Messaging (FCM):** Topic + token multicast notifications across 10 lifecycle events.
- **Firebase Storage:** Stores verified donation certificate PDFs and hospital accreditation documents.
- **Firebase App Check:** Enforces Play Integrity (Android), App Attest / DeviceCheck (iOS), and reCAPTCHA Enterprise (Web).

---

## 3. External API & Credential Requirements

None of these integrations are claimed active until configured and verified in a live Firebase/GCP project:

| Service / API | Purpose | Where Configured | Required Credentials / Setup |
|---|---|---|---|
| **Firebase Project** | Auth, Firestore, Functions, FCM, Storage | `firebase.json`, `.firebaserc`, FlutterFire CLI, `.env.local` | Firebase Project ID, `google-services.json` (Android), `GoogleService-Info.plist` (iOS), Web SDK config |
| **Firebase Admin SDK** | Cloud Functions privileged operations & Next.js server verification | `backend/firebase/functions` | Service account / Application Default Credentials in Cloud Functions |
| **Google Maps Platform** | Nearby discovery, directions/navigation, distance matrix, map tiles | AndroidManifest / AppDelegate / `.env.local` | Restricted API Keys (Maps SDK for Android, Maps SDK for iOS, Maps JS API, Places/Directions APIs) |
| **Firebase Cloud Messaging (FCM)** | Push alerts to eligible donors & requesters | Cloud Functions + Flutter/Web clients | APNs Auth Key (`.p8`) for iOS, FCM v1 enabled in GCP |
| **Firebase App Check** | Anti-abuse / API protection | Firebase Console + client init | Play Integrity, App Attest, reCAPTCHA Enterprise site key |
| **Future V2 APIs (Deferred)** | AI Prescription OCR, Voice Assistant, Masked Calling (e.g., Exotel/Twilio), SMS Fallback (DLT-registered) | Modular adapter interfaces in `functions/src/adapters/` | Deferred until core MVP (Phases 1–8) is verified |

---

## 4. High-Level Data Flow

```mermaid
flowchart LR
    Req["Requester / Hospital App"] -->|"HTTPS Callable / Firestore"| FnVerify["Cloud Function: Verify & Approve"]
    FnVerify -->|"Validate + Audit"| DB[("Cloud Firestore\n13 Collections")]
    FnVerify -->|"Match Eligible Donors"| FCM["FCM Multicast Broadcast"]
    FCM -->|"Push Alert"| Donors["Eligible Donors (Flutter)"]
    Donors -->|"acceptSlot Callable"| FnTx["Firestore Transaction\nAtomic Slot Lock"]
    FnTx -->|"Reserved / Released"| DB
    Donors -->|"Opt-in GPS"| Track["tracking_sessions\n(Consent-Gated)"]
    Hosp["Hospital Staff Portal"] -->|"confirmDonation Callable"| FnCert["Confirm + Generate PDF\n+ Expire Tracking"]
    FnCert --> DB
    FnCert --> Storage[("Firebase Storage\nCertificates")]
```
