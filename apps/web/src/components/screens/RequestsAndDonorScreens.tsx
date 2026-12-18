'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import {
  getCompatibleDonorGroups,
  isDonorCompatible,
} from '@/lib/compatibility';
import { buildGoogleMapsDirectionsUrl, haversineDistanceKm } from '@/lib/geo';
import {
  Card,
  DemoModeBanner,
  StatusPill,
  UrgencyBadge,
} from '@/components/ui/Primitives';

export function ActiveBloodRequestsScreen() {
  const { requests, currentUser, navigate, showToast } = useBloodLink();
  const [onlyCompatible, setOnlyCompatible] = useState(false);

  const activeList = requests
    .filter((r) => r.status !== 'cancelled' && r.status !== 'flagged')
    .filter((r) =>
      onlyCompatible
        ? isDonorCompatible(currentUser.bloodGroup, r.bloodGroup)
        : true
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Active Blood Requests
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Multiple donors can accept open unit slots until all required units
            are arranged.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyCompatible((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
              onlyCompatible
                ? 'bg-[#172033] text-white border-[#172033]'
                : 'bg-white text-slate-700 border-gray-200'
            }`}
          >
            Compatible with {currentUser.bloodGroup}
          </button>
          <button
            type="button"
            onClick={() => navigate('manual-request')}
            className="px-4 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
          >
            New Request
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {activeList.map((req) => {
          const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
          const pct = Math.min(
            Math.round((req.unitsArranged / req.unitsRequired) * 100),
            100
          );
          const dist = haversineDistanceKm(
            currentUser.lat,
            currentUser.lng,
            req.lat,
            req.lng
          );
          const compatible = isDonorCompatible(
            currentUser.bloodGroup,
            req.bloodGroup
          );

          return (
            <Card key={req.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#D92332] text-white flex flex-col items-center justify-center shrink-0">
                    <span className="text-xl font-extrabold leading-none">
                      {req.bloodGroup}
                    </span>
                    <span className="text-[10px] text-red-100 mt-1">
                      {req.unitsRequired}U
                    </span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <UrgencyBadge urgency={req.urgency} />
                      {compatible && (
                        <StatusPill label="Medically Compatible" tone="green" />
                      )}
                      {remaining === 0 && (
                        <StatusPill label="All Units Arranged" tone="navy" />
                      )}
                    </div>
                    <h2 className="text-base font-extrabold text-[#172033] mt-1">
                      {req.hospitalName}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {req.hospitalAddress}, {req.city} · ~{dist} km · Required by{' '}
                      {req.requiredDate} {req.requiredTime}
                    </p>
                  </div>
                </div>

                <div className="bg-[#F6F7F9] border border-gray-200 rounded-xl px-4 py-2.5 min-w-[210px]">
                  <div className="flex justify-between text-xs font-bold text-[#172033]">
                    <span>Units Arranged: {req.unitsArranged}/{req.unitsRequired}</span>
                    <span className="text-[#D92332]">{remaining} left</span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mt-1.5">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <span className="text-xs text-slate-500">
                  Reason: {req.reason}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'Share Link Copied (Demo)',
                        `Shareable summary prepared for ${req.bloodGroup} at ${req.hospitalName}.`,
                        'info'
                      )
                    }
                    className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Request
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('request-details', { requestId: req.id })
                    }
                    className="px-3.5 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold text-[#172033]"
                  >
                    View Details
                  </button>
                  {remaining > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('donor-acceptance', { requestId: req.id })
                      }
                      className="px-4 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
                    >
                      I Can Donate
                    </button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function BloodRequestDetailsScreen() {
  const {
    requests,
    requestUnits,
    donations,
    selectedRequestId,
    currentUser,
    navigate,
  } = useBloodLink();

  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];
  if (!req) return null;

  const units = requestUnits.filter((u) => u.requestId === req.id);
  const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
  const compatibleGroups = getCompatibleDonorGroups(req.bloodGroup);
  const myDonation = donations.find(
    (d) => d.requestId === req.id && d.donorId === currentUser.id && !d.cancelledAt
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-gray-200">
          <div>
            <UrgencyBadge urgency={req.urgency} />
            <h1 className="text-xl font-extrabold text-[#172033] mt-2">
              {req.bloodGroup} Needed · {req.hospitalName}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {req.hospitalAddress}, {req.city} · Required by {req.requiredDate}{' '}
              {req.requiredTime}
            </p>
          </div>
          <a
            href={buildGoogleMapsDirectionsUrl(req.lat, req.lng)}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-bold text-[#172033] inline-flex items-center gap-1.5"
          >
            <MapPin className="w-4 h-4 text-[#D92332]" />
            View Hospital Location
          </a>
        </div>

        {/* Multi-unit slots */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Multiple Blood Unit Allocation ({req.unitsArranged}/{req.unitsRequired} Arranged ·{' '}
            {remaining} Remaining)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {units.map((u) => (
              <div
                key={u.id}
                className={`p-3 rounded-xl border text-xs ${
                  u.status === 'open'
                    ? 'bg-red-50/50 border-red-200'
                    : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <div className="font-bold text-[#172033]">
                  Unit #{u.unitNumber}
                </div>
                <div className="text-[11px] uppercase font-semibold mt-0.5">
                  {u.status}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 text-xs space-y-1.5">
          <p>
            <strong>Compatible Donor Groups:</strong>{' '}
            {compatibleGroups.join(', ')}
          </p>
          <p>
            <strong>Patient:</strong>{' '}
            {myDonation || req.requesterId === currentUser.id
              ? req.patientName
              : `${req.patientName.split(' ')[0]} (Full details shared upon acceptance)`}
          </p>
          <p>
            <strong>Medical Reason:</strong> {req.reason}
          </p>
          <p>
            <strong>Instructions:</strong>{' '}
            {req.additionalInstructions || 'Report to blood bank counter.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {myDonation ? (
            <button
              onClick={() =>
                navigate('donor-tracking', { donationId: myDonation.id })
              }
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Navigation className="w-4 h-4" />
              Open Donor Live Tracking
            </button>
          ) : remaining > 0 ? (
            <button
              onClick={() =>
                navigate('donor-acceptance', { requestId: req.id })
              }
              className="px-5 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
            >
              I Can Donate (Reserve 1 Unit)
            </button>
          ) : (
            <StatusPill label="Requirement Fulfilled" tone="green" />
          )}
        </div>
      </Card>
    </div>
  );
}

export function DonorAcceptanceScreen() {
  const {
    requests,
    selectedRequestId,
    currentUser,
    acceptRequestUnit,
    navigate,
  } = useBloodLink();

  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];
  const [confirmedEligibility, setConfirmedEligibility] = useState(false);

  if (!req) return null;
  const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
  const compatible = isDonorCompatible(currentUser.bloodGroup, req.bloodGroup);

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Card className="p-6 space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#D92332]">
            Confirm Donor Availability
          </span>
          <h1 className="text-xl font-extrabold text-[#172033] mt-1">
            Reserve 1 Unit for {req.hospitalName}
          </h1>
        </div>

        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">Patient Name (Privacy Protected)</span>
            <span className="font-bold text-[#172033]">{req.patientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Required Blood Group</span>
            <span className="font-extrabold text-[#D92332]">
              {req.bloodGroup} (Your group: {currentUser.bloodGroup})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Remaining Units</span>
            <span className="font-bold text-[#172033]">
              {remaining} of {req.unitsRequired}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Required By</span>
            <span className="font-bold text-[#172033]">
              {req.requiredDate} {req.requiredTime}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Hospital Location</span>
            <span className="font-bold text-[#172033]">
              {req.hospitalAddress}, {req.city}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Coordinator Contact</span>
            <span className="font-bold text-[#172033] inline-flex items-center gap-1">
              <Phone className="w-3 h-3 text-[#D92332]" />
              {req.contactName} ({req.contactNumber})
            </span>
          </div>
        </div>

        {!compatible && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Your registered blood group ({currentUser.bloodGroup}) is not a
              standard PRBC match for {req.bloodGroup}. Only proceed if directed by
              blood bank staff for plasma/platelets.
            </span>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-50 border border-gray-200 text-xs text-slate-600 space-y-2">
          <p className="font-bold text-[#172033]">
            Medical Eligibility Disclaimer
          </p>
          <p>
            Accepting this request reserves a donor slot only. Final medical
            eligibility (hemoglobin, blood pressure, infection screening, and
            cooldown interval) must be confirmed by qualified healthcare
            professionals at the hospital blood centre.
          </p>
          <label className="flex items-center gap-2 pt-1 font-semibold text-[#172033] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedEligibility}
              onChange={(e) => setConfirmedEligibility(e.target.checked)}
              className="w-4 h-4 accent-[#D92332]"
            />
            I confirm I am available to travel to {req.hospitalName} now.
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('active-requests')}
            className="flex-1 py-3 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-slate-700"
          >
            Back
          </button>
          <button
            type="button"
            disabled={!confirmedEligibility || remaining === 0}
            onClick={() => acceptRequestUnit(req.id)}
            className="flex-[2] py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirm Acceptance &amp; Reserve 1 Unit
          </button>
        </div>
      </Card>
    </div>
  );
}

export function DonorDashboardScreen() {
  const {
    currentUser,
    donors,
    requests,
    donations,
    certificates,
    toggleMyDonorAvailability,
    detectUserLocation,
    navigate,
  } = useBloodLink();

  const myDonor = donors.find((d) => d.userId === currentUser.id);
  const compatibleRequests = requests.filter(
    (r) =>
      (r.status === 'broadcasting' || r.status === 'partially_fulfilled') &&
      isDonorCompatible(currentUser.bloodGroup, r.bloodGroup)
  );
  const myDonations = donations.filter((d) => d.donorId === currentUser.id);
  const verifiedCount = myDonations.filter(
    (d) => d.verificationState === 'Approved'
  ).length;

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Donor Dashboard
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Blood Group: <strong>{currentUser.bloodGroup}</strong> · Eligibility
            is confirmed by hospital staff prior to collection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={detectUserLocation}
            className="px-3.5 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold text-[#172033] inline-flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
            Update Location Permission
          </button>
          <button
            onClick={toggleMyDonorAvailability}
            className={`px-4 py-2 rounded-xl text-xs font-bold border ${
              myDonor?.available
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-gray-200'
            }`}
          >
            {myDonor?.available ? 'Available for Requests' : 'Unavailable'}
          </button>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-slate-500">
            Compatible Nearby Requests
          </p>
          <p className="text-2xl font-extrabold text-[#D92332] mt-1">
            {compatibleRequests.length}
          </p>
          <button
            onClick={() => navigate('active-requests')}
            className="text-xs font-bold text-[#172033] hover:underline mt-2"
          >
            Browse Matching Requests →
          </button>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold text-slate-500">
            Verified Donations
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            {verifiedCount}
          </p>
          <button
            onClick={() => navigate('hero-profile')}
            className="text-xs font-bold text-[#172033] hover:underline mt-2"
          >
            View Donation History →
          </button>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold text-slate-500">
            Digital Hero Certificates
          </p>
          <p className="text-2xl font-extrabold text-[#172033] mt-1">
            {certificates.filter((c) => c.donorId === currentUser.id).length}
          </p>
          <button
            onClick={() => navigate('certificate-preview')}
            className="text-xs font-bold text-[#D92332] hover:underline mt-2"
          >
            Preview &amp; Download PDF →
          </button>
        </Card>
      </div>

      <DemoModeBanner
        title="Donor Eligibility Safeguard"
        description="Completing a donor profile does not certify medical eligibility. Blood bank screening is mandatory before donation."
      />
    </div>
  );
}
