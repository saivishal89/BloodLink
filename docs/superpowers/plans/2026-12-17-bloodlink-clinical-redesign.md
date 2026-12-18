# BloodLink Clinical Redesign Implementation Plan

> **Goal:** Build a complete Vite + React + Tailwind CSS BloodLink application with Clean Clinical Light UI/UX and 100% functional parity with the original single-file blueprint.
> **Spec:** `docs/superpowers/specs/2026-12-17-bloodlink-clinical-redesign-design.md`

## Tasks
- [x] **Task 1: Project Scaffolding & Styling Tokens**
  - Create `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, and `src/index.css`.
- [x] **Task 2: Domain Presets & Dual Firebase/Local Data Store**
  - Create `src/data/presets.js` and `src/services/dataStore.js`.
- [x] **Task 3: Layout Shell, Feed, Drawer & Donor Readiness**
  - Create `SidebarNav.jsx`, `TopHeader.jsx`, `KpiStrip.jsx`, `MobileBottomNav.jsx`, `EmergencyFeed.jsx`, `RequestDetailDrawer.jsx`, `DonorReadinessPanel.jsx`.
- [x] **Task 4: Request Intake, SVG Journey Tracker, Profile, Admin & Modals**
  - Create `CreateRequestForm.jsx`, `JourneyTracker.jsx`, `DonorProfile.jsx`, `AdminConsole.jsx`, `FcmPushModal.jsx`, `ToastBanner.jsx`.
- [x] **Task 5: Root Orchestrator & Static Verification**
  - Create `src/App.jsx` and `src/main.jsx`; read back imports/exports and verify full feature parity.
