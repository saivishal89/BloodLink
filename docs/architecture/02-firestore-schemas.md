# BloodLink — Firestore Database Schemas & Blood Compatibility Rules

**Document:** `02-firestore-schemas.md`  
**Database:** Cloud Firestore (Native Mode)

---

## 1. Medically Validated Blood Group Compatibility Matrix

Compatibility is enforced server-side in `backend/firebase/functions` and mirrored for UI filtering. **Whole Blood / Packed Red Blood Cells (PRBC)** follow strict ABO/Rh antigen compatibility; unverified self-declared donor blood groups are always flagged `verificationStatus: "unverified"` until confirmed by a licensed hospital/blood centre.

### Recipient <- Compatible Donor Blood Groups (PRBC / Standard Whole Blood)

| Recipient Blood Group | Compatible Donor Blood Groups |
|---|---|
| **O-** | `O-` |
| **O+** | `O-`, `O+` |
| **A-** | `O-`, `A-` |
| **A+** | `O-`, `O+`, `A-`, `A+` |
| **B-** | `O-`, `B-` |
| **B+** | `O-`, `O+`, `B-`, `B+` |
| **AB-** | `O-`, `A-`, `B-`, `AB-` |
| **AB+** | `O-`, `O+`, `A-`, `A+`, `B-`, `B+`, `AB-`, `AB+` |

> **Matching Policy:** Exact blood-group matches are ranked first; compatible group matches (e.g., `O-` for `A+`) are included with clear clinical compatibility labeling, subject to hospital blood-bank crossmatch approval.

---

## 2. Core Collections (13 Required Collections)

Every document stores `id`, `createdAt`, `updatedAt`, `createdBy` / `ownerId`, and explicit `status` fields.

### 1) `users/{userId}`
Core identity and account governance record. **Client writes cannot mutate `role` or `isBanned`.**
- `id`: `string` (Firebase UID)
- `fullName`: `string`
- `phone`: `string` (E.164, masked from unauthorized readers)
- `email`: `string | null`
- `role`: `'donor' | 'requester' | 'volunteer' | 'hospital' | 'admin'`
- `hospitalId`: `string | null` (present when `role === 'hospital'`)
- `accountStatus`: `'active' | 'suspended' | 'pending_deletion' | 'deleted'`
- `fcmTokens`: `string[]` (stored or moved to private subcollection `users/{userId}/devices/{tokenId}`)
- `notificationPrefs`: `{ emergencyPush: boolean, statusUpdates: boolean, quietHoursEnabled: boolean }`
- `dpdpConsent`: `{ privacyAcceptedAt: timestamp, locationConsentAt: timestamp | null, version: string }`
- `createdAt`, `updatedAt`: `timestamp`

### 2) `donor_profiles/{donorId}` (`donorId === userId`)
Publicly matchable donor capability (no street address, no raw phone number).
- `id`: `string`
- `userId`: `string`
- `bloodGroup`: `'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-'`
- `verificationStatus`: `'unverified' | 'pending' | 'verified' | 'rejected'`
- `verifiedByHospitalId`: `string | null`
- `availabilityState`: `'available' | 'temporarily_unavailable' | 'request_accepted' | 'on_the_way' | 'reached_hospital' | 'donation_completed'`
- `isAvailableForAlerts`: `boolean`
- `coarseLocation`: `{ lat: number, lng: number, geohash: string, city: string, area: string }`
- `preferredRadiusKm`: `number` (5–50)
- `lastDonationDate`: `timestamp | null`
- `nextEligibleDate`: `timestamp | null` (90-day whole-blood cooldown)
- `verifiedDonationCount`: `number` (server-incremented only)
- `activeAssignmentId`: `string | null`
- `createdAt`, `updatedAt`: `timestamp`

### 3) `blood_requests/{requestId}`
Public-safe emergency metadata + atomic slot counters.
- `id`: `string`
- `requesterId`: `string`
- `hospitalId`: `string`
- `hospitalName`: `string`
- `hospitalLocation`: `{ lat: number, lng: number, geohash: string, address: string, area: string }`
- `bloodGroup`: `'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-'`
- `compatibleGroups`: `string[]` (computed server-side)
- `unitsRequired`: `number` (1–10)
- `slotsReserved`: `number` (atomically incremented/decremented via Firestore Transaction)
- `slotsCompleted`: `number` (incremented only by hospital confirmation)
- `emergencyLevel`: `'critical' | 'high' | 'scheduled'`
- `requiredByDate`: `timestamp`
- `status`: `'Pending' | 'Under Review' | 'Approved' | 'Broadcasting' | 'Donor Accepted' | 'Donor Assigned' | 'Donation In Progress' | 'Completed' | 'Cancelled' | 'Expired'`
- `verification`: `{ verified: boolean, verifiedByRole: 'hospital' | 'admin' | null, verifiedByUid: string | null, verifiedAt: timestamp | null, rejectionReason: string | null }`
- `assignedVolunteerId`: `string | null`
- `broadcastStats`: `{ eligibleCount: number, notifiedCount: number, acceptedCount: number, cancelledCount: number }`
- `createdAt`, `updatedAt`, `expiresAt`: `timestamp`

#### Restricted Sub-Document: `blood_requests/{requestId}/private/patient_details`
Stores sensitive PII/medical fields readable **only** by `requesterId`, authorized `hospitalId` staff, `admin`, or donors with an active `assignments` record for `requestId`.
- `patientName`: `string`
- `contactName`: `string`
- `contactPhone`: `string`
- `wardNumber`: `string`
- `roomNumber`: `string`
- `additionalInstructions`: `string`

### 4) `donor_responses/{responseId}` (`{requestId}_{donorId}`)
Tracks donor acknowledgement (`accepted` / `declined` / `cancelled`) for analytics and duplicate prevention.
- `id`, `requestId`, `donorId`: `string`
- `decision`: `'accepted' | 'declined' | 'cancelled'`
- `cancelReason`: `string | null`
- `distanceKmAtResponse`: `number`
- `respondedAt`, `updatedAt`: `timestamp`

### 5) `assignments/{assignmentId}`
Created **exclusively by Cloud Functions inside an atomic Firestore Transaction** when a donor claims an open slot (`slotsReserved < unitsRequired`).
- `id`, `requestId`, `donorId`, `requesterId`, `hospitalId`: `string`
- `volunteerId`: `string | null`
- `donorBloodGroup`: `string`
- `status`: `'Request Accepted' | 'On The Way' | 'Reached Hospital' | 'Donation In Progress' | 'Donation Completed' | 'Cancelled'`
- `slotIndex`: `number` (1..unitsRequired)
- `trackingSessionId`: `string | null`
- `reservedAt`, `arrivedAt`, `completedAt`, `cancelledAt`, `updatedAt`: `timestamp`

### 6) `tracking_sessions/{sessionId}`
Consent-gated live coordinates; created when donor opts in during an active assignment and **stopped/deleted/locked** upon cancellation or hospital completion.
- `id`, `assignmentId`, `requestId`, `donorId`, `hospitalId`: `string`
- `consentGiven`: `boolean`
- `isActive`: `boolean`
- `currentLat`, `currentLng`: `number | null`
- `etaMinutes`: `number | null`
- `distanceRemainingKm`: `number | null`
- `startedAt`, `expiresAt`, `endedAt`, `updatedAt`: `timestamp`

### 7) `hospitals/{hospitalId}`
Registered blood centres / hospitals.
- `id`, `name`, `licenseNumber`, `area`, `city`, `address`, `phone`: `string`
- `location`: `{ lat: number, lng: number, geohash: string }`
- `verificationStatus`: `'pending' | 'verified' | 'suspended'`
- `verifiedByAdminUid`: `string | null`
- `staffUids`: `string[]`
- `docStoragePaths`: `string[]`
- `createdAt`, `updatedAt`: `timestamp`

### 8) `volunteers/{volunteerId}` (`volunteerId === userId`)
NSS / Red Cross / community coordinators.
- `id`, `userId`, `organization`, `zoneCity`: `string`
- `verificationStatus`: `'pending' | 'verified' | 'suspended'`
- `activeAssignedRequestIds`: `string[]`
- `completedCoordinations`: `number`
- `createdAt`, `updatedAt`: `timestamp`

### 9) `donation_records/{recordId}`
Official immutable record created **only** when authorized hospital staff confirms donation completion.
- `id`, `assignmentId`, `requestId`, `donorId`, `hospitalId`, `hospitalName`: `string`
- `bloodGroup`: `string`
- `unitsDonated`: `number`
- `confirmedByHospitalUid`: `string`
- `outcome`: `'completed' | 'deferred' | 'unsuccessful'`
- `certificateId`: `string | null`
- `donatedAt`, `createdAt`: `timestamp`

### 10) `notifications/{notificationId}`
In-app notification history synced with FCM dispatch events.
- `id`, `recipientUid`: `string`
- `eventType`: `'new_request' | 'request_approved' | 'request_rejected' | 'donor_accepted' | 'donor_cancelled' | 'slot_available' | 'donor_approaching' | 'donor_reached' | 'donation_confirmed' | 'request_completed'`
- `title`, `body`: `string`
- `requestId`, `assignmentId`: `string | null`
- `isRead`: `boolean`
- `createdAt`: `timestamp`

### 11) `certificates/{certificateId}`
Issued exclusively for `donation_records` where `outcome === 'completed'`.
- `id`, `certificateNumber`, `donationRecordId`, `donorId`, `donorName`: `string`
- `hospitalId`, `hospitalName`: `string`
- `donationDate`: `timestamp`
- `storagePath`: `string` (`certificates/{donorId}/{certificateId}.pdf`)
- `downloadUrl`: `string | null` (generated via signed URL / protected storage rule)
- `issuedAt`: `timestamp`

### 12) `feedback/{feedbackId}`
Post-donation / requester experience & fraud/abuse reports.
- `id`, `authorUid`, `authorRole`: `string`
- `targetType`: `'donation' | 'hospital' | 'platform' | 'fraud_report'`
- `targetId`: `string | null`
- `rating`: `number | null` (1–5)
- `comment`: `string`
- `resolutionStatus`: `'open' | 'reviewed' | 'resolved'`
- `createdAt`, `updatedAt`: `timestamp`

### 13) `audit_logs/{logId}`
Append-only security & administrative audit trail (written **only** by Cloud Functions Admin SDK; client writes denied).
- `id`: `string`
- `action`: `string` (e.g., `REQUEST_APPROVED`, `SLOT_RESERVED_TX`, `SLOT_RELEASED_VACANCY`, `DONATION_CONFIRMED`, `USER_SUSPENDED`, `ACCOUNT_DELETED`)
- `actorUid`, `actorRole`: `string`
- `targetCollection`, `targetId`: `string`
- `metadata`: `map` (no raw unmasked PII)
- `timestamp`: `timestamp`

---

## 3. Required Composite Indexes (`firestore.indexes.json`)
- `blood_requests`: `(status ASC, bloodGroup ASC, createdAt DESC)` and `(hospitalId ASC, status ASC, createdAt DESC)`
- `donor_profiles`: `(isAvailableForAlerts ASC, bloodGroup ASC, coarseLocation.geohash ASC)`
- `assignments`: `(requestId ASC, status ASC)` and `(donorId ASC, reservedAt DESC)`
- `notifications`: `(recipientUid ASC, isRead ASC, createdAt DESC)`
- `donation_records`: `(donorId ASC, donatedAt DESC)`
- `audit_logs`: `(action ASC, timestamp DESC)`
