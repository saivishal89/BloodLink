# BloodLink — Core Workflows & Mandatory Atomic Donor Acceptance Logic

**Document:** `04-workflows-and-atomic-matching.md`

---

## 1. End-to-End Core Product Flow

```text
REGISTER -> REQUEST BLOOD -> VERIFY -> NOTIFY DONORS -> ACCEPT -> ASSIGN -> HOSPITAL CONFIRMATION -> COMPLETE DONATION -> UPDATE HISTORY & CERTIFICATE
```

---

## 2. Emergency Blood Request Lifecycle (10 Statuses)

1. `Pending` — Submitted by Requester (or Hospital); awaiting triage.
2. `Under Review` — Opened by Hospital staff or Admin for requisition validation.
3. `Approved` — Requisition verified (`verification.verified = true`).
4. `Broadcasting` — Cloud Function matched eligible donors and dispatched simultaneous FCM alerts.
5. `Donor Accepted` — At least 1 slot reserved via atomic transaction (`slotsReserved >= 1`).
6. `Donor Assigned` — Donor confirmed en route / volunteer coordinated.
7. `Donation In Progress` — Donor checked in at hospital blood bank.
8. `Completed` — `slotsCompleted >= unitsRequired` confirmed by Hospital staff.
9. `Cancelled` — Cancelled by Requester or Admin (releases all open assignments & stops tracking).
10. `Expired` — `expiresAt` passed without completion (scheduled Cloud Function sweep).

---

## 3. Mandatory Atomic Donor Acceptance & Slot Release Logic (Section 5)

**Requirement:** Never allow two donors to reserve the same slot, even under simultaneous millisecond-level taps from dozens of notified donors.

### Step-by-Step Transaction Flow

1. **Simultaneous Broadcast (`onRequestApproved` Cloud Function):**
   - Queries `donor_profiles` where:
     - `isAvailableForAlerts == true`
     - `bloodGroup in request.compatibleGroups`
     - `nextEligibleDate == null || nextEligibleDate <= now` (90-day cooldown satisfied)
     - `activeAssignmentId == null`
     - Within `preferredRadiusKm` and geohash bounding box of `request.hospitalLocation`.
   - Sends simultaneous FCM push notifications to **all** eligible donors (not a single sequential donor) and creates `notifications` records.
   - Updates `blood_requests/{requestId}.status = 'Broadcasting'`.

2. **Atomic Slot Reservation (`acceptBloodRequest` HTTPS Callable):**
   Runs inside `db.runTransaction(async (tx) => { ... })`:
   - Reads `blood_requests/{requestId}`, `donor_profiles/{donorId}`, and `donor_responses/{requestId}_{donorId}`.
   - Validates:
     - Request `status` is `'Broadcasting'`, `'Approved'`, `'Donor Accepted'`, or `'Donor Assigned'`.
     - `request.slotsReserved < request.unitsRequired` (open slot exists; otherwise throws `failed-precondition: All slots are currently reserved`).
     - Donor has no existing active assignment (`donor.activeAssignmentId == null`) and cooldown is satisfied.
     - Donor has not already accepted this request.
   - Atomically writes in the same transaction:
     - Creates `assignments/{assignmentId}` (`status: 'Request Accepted'`, `slotIndex: request.slotsReserved + 1`).
     - Increments `blood_requests/{requestId}.slotsReserved += 1` and updates `status` to `'Donor Accepted'` (or keeps `'Donor Assigned'`).
     - Updates `donor_profiles/{donorId}` (`activeAssignmentId = assignmentId`, `availabilityState = 'request_accepted'`).
     - Writes `donor_responses/{requestId}_{donorId}` (`decision: 'accepted'`).
   - Post-transaction side effects:
     - Sends FCM `donor_accepted` to Requester/Hospital.
     - Remaining notified donors see live updated slot availability (`slotsReserved / unitsRequired`) via Firestore snapshot.

3. **Cancellation & Vacancy Re-Broadcast (`cancelAssignment` HTTPS Callable):**
   Runs inside `db.runTransaction(async (tx) => { ... })`:
   - Reads `assignments/{assignmentId}` and `blood_requests/{requestId}`.
   - Validates assignment belongs to caller (or Admin/Hospital) and is not `Donation Completed`.
   - Atomically:
     - Marks `assignments/{assignmentId}.status = 'Cancelled'`, `cancelledAt = now`.
     - Decrements `blood_requests/{requestId}.slotsReserved = Math.max(0, slotsReserved - 1)`.
     - If `slotsReserved` becomes `0` and request isn't completed/cancelled, sets request `status = 'Broadcasting'`.
     - Releases donor (`activeAssignmentId = null`, `availabilityState = 'available'`).
     - Closes any active `tracking_sessions` (`isActive = false`, clears coordinates).
   - Post-transaction side effects:
     - Logs `SLOT_RELEASED_VACANCY` in `audit_logs`.
     - Sends `donor_cancelled` notification to Requester/Hospital.
     - **Immediately broadcasts `slot_available` FCM notification** to eligible donors in the matching pool so another donor can accept the freed slot.

---

## 4. Donor Live Status & Consent-Based Tracking Workflow (Section 6)

| State | Trigger | Live GPS `tracking_sessions` Behavior |
|---|---|---|
| `available` | Donor toggle ON | Inactive (coarse geohash only) |
| `temporarily_unavailable` | Donor toggle OFF / cooldown | Inactive |
| `request_accepted` | `acceptBloodRequest` TX succeeds | Inactive until donor explicitly taps **Enable Live GPS** |
| `on_the_way` | Donor starts transit | Active **only** if `consentGiven === true`; updates `currentLat`, `currentLng`, `etaMinutes`; fires `donor_approaching` when `< 1 km` |
| `reached_hospital` | Donor taps Reached / Hospital confirms arrival | Fires `donor_reached` notification |
| `donation_completed` | Hospital staff confirms completion | **Immediately terminates** `tracking_sessions` (`isActive: false`, nulls coordinates) |

---

## 5. Hospital Confirmation & Certificate Pipeline (Sections 7 & 8)

1. Hospital staff (`role === 'hospital'`) views assigned donors in the Hospital Console.
2. Staff records arrival -> `assignments.status = 'Reached Hospital'`, then check-in -> `'Donation In Progress'`.
3. Upon successful blood collection, staff calls `hospitalConfirmDonation(assignmentId, outcome)`:
   - If `outcome === 'completed'`:
     - Creates `donation_records/{recordId}`.
     - Increments `blood_requests/{requestId}.slotsCompleted += 1`; if `slotsCompleted >= unitsRequired`, sets `blood_requests.status = 'Completed'` and sends `request_completed`.
     - Updates `donor_profiles/{donorId}`: `verifiedDonationCount += 1`, `lastDonationDate = now`, `nextEligibleDate = now + 90 days`, `activeAssignmentId = null`, `availabilityState = 'donation_completed'`.
     - Terminates `tracking_sessions`.
     - Generates PDF Certificate (`certificates/{certificateId}`) with Donor Name, Donation Reference ID, Donation Date, Verified Hospital Name, Certificate ID, and BloodLink branding; uploads to Firebase Storage.
     - Dispatches `donation_confirmed` FCM alert.
   - If `outcome === 'unsuccessful'` or `'deferred'`:
     - Creates `donation_records` with `outcome` (no certificate issued, does NOT increment `verifiedDonationCount`), releases slot, and broadcasts `slot_available` if units are still needed.

---

## 6. FCM Notification Events Matrix (Section 9)

| # | Event Key | Recipients |
|---|---|---|
| 1 | `new_request` | Hospital desk / Admin verification queue |
| 2 | `request_approved` | Requester + all matched eligible Donors (`Broadcasting`) |
| 3 | `request_rejected` | Requester |
| 4 | `donor_accepted` | Requester + Hospital + assigned Volunteer |
| 5 | `donor_cancelled` | Requester + Hospital + assigned Volunteer |
| 6 | `slot_available` | All eligible Donors in matching pool |
| 7 | `donor_approaching` | Requester + Hospital (when consented donor `< 1 km`) |
| 8 | `donor_reached` | Requester + Hospital |
| 9 | `donation_confirmed` | Donor (with certificate link) + Requester |
| 10 | `request_completed` | Requester + Hospital + participating Donors |
