# BloodLink — Phase 1–8 Development Checklist & Verification Plan

**Document:** `05-development-roadmap-checklist.md`

---

## Prerequisites Before Phase 1 Implementation Starts
- [ ] Firebase project created and linked (`firebase login`, `firebase use <project-id>`)
- [ ] Blaze plan enabled for Cloud Functions v2 + Cloud Storage
- [ ] Google Maps API keys generated & restricted for Android, iOS, and Web
- [ ] Flutter SDK (`flutter doctor`), Android Studio / Xcode (for iOS), and Node.js 20+ verified locally

---

## Phase 1 — Foundation (Firebase Backend + Auth + Role Shell)
- [ ] Initialize `backend/firebase/` (`firebase.json`, `firestore.indexes.json`, `firestore.rules`, `storage.rules`, `functions/` TypeScript workspace)
- [ ] Implement Auth Cloud Functions: `completeOnboarding`, `adminAssignRole`, `deleteMyAccount`
- [ ] Initialize `apps/mobile-flutter/` with Clean Architecture, Deep Red/White theme, Firebase Core/Auth, and 5-role router guard
- [ ] Initialize `apps/admin-web/` (Next.js App Router + TypeScript + Tailwind CSS + Firebase Client SDK)
- [ ] Build Flutter foundational screens: Splash, Onboarding, Login, Registration, Role Selection, Profile, Settings, Help & Support

## Phase 2 — Blood Requests & Verification Flow
- [ ] Implement `createBloodRequest` (with Zod validation, rate limiting, and `private/patient_details` split)
- [ ] Implement `reviewBloodRequest` (Hospital/Admin approval or rejection + `request_approved` / `request_rejected` triggers)
- [ ] Build Flutter **Request Blood** and **Emergency Request Details** screens
- [ ] Build Admin/Hospital Request Verification Queue UI

## Phase 3 — Donor Matching & Atomic Slot Reservation (Critical)
- [ ] Implement server-side ABO/Rh compatibility matrix + 90-day cooldown + coarse geohash matching query
- [ ] Implement simultaneous FCM fan-out to all eligible donors on approval
- [ ] Implement `acceptBloodRequest` using `db.runTransaction` (atomic `slotsReserved < unitsRequired` lock)
- [ ] Implement `cancelAssignment` transaction + immediate `slot_available` vacancy broadcast
- [ ] Build Flutter **Donor Dashboard**, **Donor Matching**, and **Notifications** screens

## Phase 4 — Hospital Integration
- [ ] Implement `registerHospital`, `adminVerifyHospital`, and hospital staff assignment
- [ ] Implement `hospitalConfirmArrival` and `hospitalConfirmDonation` Cloud Functions
- [ ] Enforce verified-only donation history counting & unverified deferral reporting

## Phase 5 — Live Tracking & Maps
- [ ] Integrate Google Maps SDK in Flutter (`Maps` screen + Hospital navigation intents)
- [ ] Implement consent-gated `tracking_sessions` start, coordinate updates, `donor_approaching` geofence trigger, and automatic termination on completion/cancellation
- [ ] Build Flutter **Request Tracking** screen with 6 donor live states and consent controls

## Phase 6 — Donation History, PDF Certificates & Feedback
- [ ] Implement PDF certificate generator in Cloud Functions (`pdfkit`) uploading to Firebase Storage `certificates/{donorId}/{certificateId}.pdf`
- [ ] Build Flutter **Donation History**, **Certificates** (viewer + download), and post-donation **Feedback** screens
- [ ] Enforce zero certificates for unverified/unsuccessful donations

## Phase 7 — Admin Dashboard (`apps/admin-web`)
- [ ] Build Analytics Dashboard (8 live KPI cards + trend charts)
- [ ] Build all 11 management modules with search, filters, pagination, and CSV export:
  - User Management, Donor Management, Request Management, Hospital Verification, Volunteer Management, Donation Verification, Notifications, Reports, Feedback, Fraud Monitoring, Platform Settings

## Phase 8 — Testing & Deployment
- [ ] Firebase Emulator Suite tests for Firestore Security Rules (RBAC, DPDP private sub-doc isolation, immutable `audit_logs`)
- [ ] Concurrency test: 20 simultaneous `acceptBloodRequest` calls against `unitsRequired: 1` (verify exactly 1 succeeds and 19 fail cleanly)
- [ ] Cancellation + vacancy re-broadcast integration test
- [ ] End-to-end FCM notification delivery verification (Android, iOS, Web)
- [ ] Production builds: Android (`flutter build appbundle`), iOS (`flutter build ipa`), Admin Web deployment (`vercel` / Firebase Hosting), Cloud Functions deploy

## Future Version 2 Modules (Post-MVP Interfaces Only)
- [ ] AI Prescription Extraction (document upload + human-in-the-loop verification)
- [ ] AI Voice Assistant (voice-to-structured blood request draft)
- [ ] Smart ML Donor Ranking (response likelihood + ETA)
- [ ] Masked Calling (telephony proxy) & DLT SMS Fallback
