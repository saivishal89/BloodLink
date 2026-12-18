# BloodLink — Authentication, RBAC Security Rules & DPDP Act 2023 Compliance

**Document:** `03-auth-security-dpdp.md`

---

## 1. Authentication & Authorization Architecture

### Authentication Providers
- **Phone OTP (Primary for Donors / Requesters):** Firebase Phone Auth (`+91` E.164 normalization).
- **Email + Password (Hospitals / Volunteers / Admins):** Enforced password strength + email verification; optional MFA for Admin accounts.
- **Session Protection:** Firebase App Check required on all Cloud Functions and Firestore calls in production; token refresh checked before privileged operations.

### Zero-Trust Role-Based Access Control (RBAC)
**Rule:** Never trust client-side role fields (`users/{uid}.role` or local app state) for authorization.

1. Roles (`donor`, `requester`, `volunteer`, `hospital`, `admin`) are stored as **Firebase Auth Custom Claims** (`request.auth.token.role`, `request.auth.token.hospitalId`).
2. Initial self-registration allows selecting `donor` or `requester` via an HTTPS Callable (`completeOnboarding`), which validates inputs and sets Custom Claims server-side.
3. Elevated roles (`volunteer`, `hospital`, `admin`) can **only** be granted by an existing `admin` after hospital/organization verification, logged in `audit_logs`.

---

## 2. Firestore Security Rules Matrix

| Collection | Read Access | Direct Client Write Access | Privileged Mutation Path |
|---|---|---|---|
| `users/{uid}` | Own profile (`uid == auth.uid`) or `admin` | Safe fields only (`fullName`, `notificationPrefs`); **deny** `role`, `accountStatus` | Cloud Functions (`completeOnboarding`, `adminManageUser`, `deleteAccount`) |
| `donor_profiles/{uid}` | Own profile, `admin`, `hospital`; matched summary fields for `volunteer` | Own profile safe preferences (`isAvailableForAlerts`, `preferredRadiusKm`, `coarseLocation`); **deny** `verificationStatus`, `verifiedDonationCount`, `lastDonationDate` | Cloud Functions (`verifyDonorBloodGroup`, `confirmDonation`) |
| `blood_requests/{reqId}` | Authenticated users for `Approved` / `Broadcasting` / `Donor Accepted` / `Donor Assigned`; owner, `hospital`, `admin` for all states | Create allowed with `status == 'Pending'` & `verification.verified == false` only (or via Callable with rate limiting) | Cloud Functions (`approveAndBroadcastRequest`, `acceptSlotTransaction`, `cancelAssignment`) |
| `blood_requests/{reqId}/private/patient_details` | `requesterId`, `admin`, assigned `hospital` staff, or donor with active `assignments` doc for `reqId` | **Denied** on updates after creation; initial write by `requesterId` only | Masked in all notifications & feeds |
| `donor_responses` | Own response, `admin`, `hospital` | **Denied** (prevents spoofing) | Cloud Functions (`respondToRequest`) |
| `assignments` | `donorId`, `requesterId`, `hospitalId` staff, `volunteerId`, `admin` | **Denied** (prevents race-condition bypass) | Cloud Functions (`acceptSlotTransaction`, `updateJourneyMilestone`) |
| `tracking_sessions` | `donorId`, `requesterId` (while `isActive && consentGiven`), `hospitalId` staff, `admin` | Donor only (`consentGiven`, `currentLat`, `currentLng`, `isActive`) during active assignment | Auto-expired by Cloud Functions on `Completed` / `Cancelled` |
| `hospitals` | Public read for `verificationStatus == 'verified'`; `admin` & staff for all | Create as `pending` by hospital applicant; **deny** `verificationStatus` self-approval | Cloud Functions (`adminVerifyHospital`) |
| `volunteers` | Own doc, `admin`, `hospital` | Apply as `pending` only | Cloud Functions (`adminVerifyVolunteer`) |
| `donation_records` | `donorId`, `hospitalId` staff, `admin` | **Denied** | Cloud Functions (`hospitalConfirmDonation`) |
| `notifications` | `recipientUid == auth.uid` | Mark `isRead: true` only | Cloud Functions (`dispatchNotification`) |
| `certificates` | `donorId == auth.uid`, `admin`, issuing `hospitalId` | **Denied** | Cloud Functions (`generateDonationCertificate`) |
| `feedback` | `authorUid == auth.uid`, `admin` | Create only (`authorUid == auth.uid`); **deny** `resolutionStatus` edit | Cloud Functions / Admin |
| `audit_logs` | `admin` only | **Completely Denied** | Cloud Functions Admin SDK only |

---

## 3. Input Validation, Rate Limiting & Abuse Prevention

1. **Server-Side Validation:** All Cloud Functions validate payloads with Zod schemas (blood group enum, `unitsRequired` 1..10, valid lat/lng bounds `[-90,90]` / `[-180,180]`, sanitized text lengths).
2. **Rate Limiting:**
   - Per-user sliding-window limiter stored in `rate_limits/{uid}_{action}` (or Redis/Firestore counter): max 3 emergency blood requests per user per 24 hours; max 10 donor accept/cancel toggles per hour.
   - Repeated rapid cancellations automatically flag `fraud_alert` for Admin review.
3. **Storage Security Rules (`storage.rules`):**
   - `certificates/{donorId}/{file}`: Read allowed only if `request.auth.uid == donorId || isAdmin()`; write denied to all clients (Functions only).
   - `hospital_docs/{hospitalId}/{file}`: Write allowed only by authenticated applicant (`< 10MB`, PDF/PNG/JPEG); read restricted to applicant and `admin`.

---

## 4. DPDP Act, 2023 (India) Privacy-by-Design Controls

- **Purpose Limitation & Explicit Consent:** Granular opt-in checkboxes recorded with timestamps (`dpdpConsent.privacyAcceptedAt`, `dpdpConsent.locationConsentAt`) before matching or live tracking.
- **Data Minimization:** Residential street addresses are never collected; donor discovery uses coarse geohash (`~5km` precision).
- **Masked Communication:** Donor and requester phone numbers are never exposed in public feeds; contact details unlock only inside an active `assignments` relationship (and are ready for V2 Masked Calling).
- **Ephemeral Location Tracking:** `tracking_sessions` activates *only* with explicit donor consent during an active assignment and **immediately terminates** (`isActive: false`, `currentLat: null`, `currentLng: null`) upon cancellation or donation completion—no continuous historical GPS trail is exposed.
- **Right to Erasure (Account Deletion):** Dedicated `deleteMyAccount` Cloud Function anonymizes PII in `users`/`donor_profiles`, revokes FCM tokens, terminates active tracking, deletes Auth credentials, and preserves anonymized clinical/audit integrity as required by medical record regulations.
