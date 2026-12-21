import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LocateFixed,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { DONATION_TIMELINE_STEPS } from '../../data/masterSeed';
import {
  buildGoogleMapsDirectionsUrl,
  buildOsmEmbedUrl,
  hasGoogleMapsKey,
} from '../../utils/geo';
import { DemoBanner, StatusBadge } from '../ui/BloodLinkUi';

function ZomatoLiveMapCard({
  donation,
  session,
  onStartJourney,
  onStopSharing,
  onSyncGps,
  showControls,
}) {
  const stepIdx = Math.max(DONATION_TIMELINE_STEPS.indexOf(donation.status), 0);
  const progressPct = Math.round(
    ((stepIdx + 1) / DONATION_TIMELINE_STEPS.length) * 100
  );

  const hasLiveCoords =
    Boolean(session?.consentGranted) &&
    typeof session?.currentLat === 'number' &&
    typeof session?.currentLng === 'number';
  const mapLat = hasLiveCoords ? session.currentLat : donation.hospitalLat;
  const mapLng = hasLiveCoords ? session.currentLng : donation.hospitalLng;
  const osmUrl = buildOsmEmbedUrl(mapLat, mapLng, 0.018);

  const lastUpdatedMs = session?.lastUpdatedAt ? Date.parse(session.lastUpdatedAt) : 0;
  const isStale = lastUpdatedMs > 0 && Date.now() - lastUpdatedMs > 60_000;
  const lastUpdatedLabel = session?.lastUpdatedAt
    ? new Date(session.lastUpdatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-gray-200 bg-slate-100">
      {/* Real Interactive Map Canvas */}
      <div className="relative h-72 sm:h-80 w-full">
        {osmUrl ? (
          <iframe
            title={`Live tracking map for ${donation.hospitalName}`}
            src={osmUrl}
            className="w-full h-full border-0"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
            Map Preview
          </div>
        )}

        {/* Top Map Integration & Consent Overlay */}
        <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-white/95 shadow text-[11px] font-bold text-[#172033] border border-gray-200">
            {hasGoogleMapsKey()
              ? 'Google Maps Connected'
              : 'Map Preview (Add Google Maps API key for turn-by-turn SDK)'}
          </span>
          <span
            className={`px-3 py-1 rounded-full shadow text-[11px] font-bold ${
              session?.consentGranted
                ? session?.isLiveBrowserGps
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#172033] text-white'
                : 'bg-white/95 text-slate-600 border border-gray-200'
            }`}
          >
            {session?.consentGranted
              ? session?.isLiveBrowserGps && session?.currentLat
                ? `Live Browser GPS (${session.currentLat.toFixed(4)}, ${session.currentLng?.toFixed(4)})`
                : 'Consent Granted (Tap Share GPS)'
              : 'GPS Sharing Off'}
          </span>
        </div>
      </div>

      {/* Floating Zomato-Style Bottom ETA Card */}
      <div className="bg-white border-t border-gray-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D92332]">
              {donation.status}
            </p>
            <h2 className="text-lg font-extrabold text-[#172033]">
              {donation.status === 'Donation Completed' || donation.status === 'Verified'
                ? `Completed at ${donation.hospitalName}`
                : hasLiveCoords && session?.distanceRemainingKm !== null && session?.distanceRemainingKm !== undefined
                  ? `ETA ~${session?.etaMinutes ?? '—'} mins · ${session.distanceRemainingKm} km away`
                  : `Hospital: ${donation.hospitalName}`}
            </h2>
            <p className="text-xs text-slate-500">{donation.hospitalAddress}</p>
            <p className="text-[11px] font-semibold mt-1 text-slate-500">
              {hasLiveCoords
                ? `Live tracking ${isStale ? '(stale signal)' : 'active'}${lastUpdatedLabel ? ` · Updated ${lastUpdatedLabel}` : ''}`
                : session?.trackingStatus === 'denied'
                  ? 'Live location unavailable: GPS permission denied.'
                  : 'Live donor location not shared yet (showing hospital destination pin).'}
            </p>
          </div>

          <a
            href={buildGoogleMapsDirectionsUrl(
              donation.hospitalLat,
              donation.hospitalLng,
              session?.currentLat,
              session?.currentLng
            )}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" />
            Navigate
          </a>
        </div>

        {/* Live Progress Bar */}
        <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#D92332] rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {showControls && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <LocateFixed className="w-4 h-4 text-[#D92332]" />
              <span>Explicit consent required; stops automatically at completion or cancellation.</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {session?.consentGranted && session?.isActive ? (
                <>
                  <button
                    type="button"
                    onClick={onSyncGps}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Refresh GPS
                  </button>
                  <button
                    type="button"
                    onClick={onStopSharing}
                    className="px-3.5 py-2 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold text-[#172033]"
                  >
                    Stop Sharing
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onStartJourney}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Start Journey (Live GPS)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DonorLiveTrackingView() {
  const {
    donations,
    locationSessions,
    statusHistory,
    selectedDonationId,
    advanceDonationStatus,
    cancelDonationAssignment,
    reportDonationIssue,
    startLiveJourneyTracking,
    stopLiveJourneyTracking,
    syncDonationLiveGps,
    navigate,
  } = useBloodLink();

  const donation = donations.find((d) => d.id === selectedDonationId) || donations[0];
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueReason, setIssueReason] = useState('');

  if (!donation) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Active Donation Tracking</h1>
        <p className="text-xs text-slate-500">
          Accept an emergency blood request first to share your live route and arrival status.
        </p>
        <button
          onClick={() => navigate('active-requests')}
          className="px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
        >
          View Active Requests
        </button>
      </div>
    );
  }

  const session = locationSessions.find((l) => l.donationId === donation.id);
  const currentIdx = DONATION_TIMELINE_STEPS.indexOf(donation.status);
  const nextStep =
    currentIdx >= 0 && currentIdx < 5 ? DONATION_TIMELINE_STEPS[currentIdx + 1] : null;
  const logs = statusHistory.filter((h) => h.donationId === donation.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Donor Live Tracking
          </h1>
          <p className="text-xs text-slate-600">
            Destination: <strong>{donation.hospitalName}</strong>
          </p>
        </div>
        <button
          onClick={() => navigate('request-details', { requestId: donation.requestId })}
          className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Phone className="w-3.5 h-3.5 text-[#D92332]" />
          Contact Requester
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <ZomatoLiveMapCard
            donation={donation}
            session={session}
            onStartJourney={() => startLiveJourneyTracking(donation.id)}
            onStopSharing={() => stopLiveJourneyTracking(donation.id, 'stopped')}
            onSyncGps={() => syncDonationLiveGps(donation.id)}
            showControls
          />

          <div className="border border-gray-200 rounded-2xl bg-white p-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIssueOpen((v) => !v)}
              className="text-xs font-semibold text-slate-600 hover:text-[#D92332] inline-flex items-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4" />
              Cancel / Report Deferred Donation
            </button>

            {nextStep ? (
              <button
                type="button"
                onClick={() => advanceDonationStatus(donation.id, nextStep)}
                className="px-5 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
              >
                Next Stage: {nextStep}
              </button>
            ) : donation.status === 'Donation Completed' ? (
              <button
                type="button"
                onClick={() =>
                  navigate('donation-verification', { donationId: donation.id })
                }
                className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                Open Hospital Verification
              </button>
            ) : (
              <StatusBadge label="Verified & Complete" tone="green" />
            )}
          </div>

          {issueOpen && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-2.5">
              <input
                type="text"
                placeholder="Reason for cancelling or medical deferral..."
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    cancelDonationAssignment(
                      donation.id,
                      issueReason || 'Donor cancelled'
                    );
                    navigate('active-requests');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold"
                >
                  Release Slot &amp; Cancel
                </button>
                <button
                  onClick={() => {
                    reportDonationIssue(
                      donation.id,
                      issueReason || 'Medical deferral'
                    );
                    navigate('active-requests');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
                >
                  Mark Deferred
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: 7-Stage Timeline */}
        <div className="lg:col-span-5 border border-gray-200 rounded-3xl bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#172033]">
              7-Stage Donation Timeline
            </h2>
            <button
              onClick={() => navigate('status-timeline', { donationId: donation.id })}
              className="text-xs font-bold text-[#D92332] hover:underline"
            >
              Full View
            </button>
          </div>
          <div className="space-y-2.5">
            {DONATION_TIMELINE_STEPS.map((step, i) => {
              const done = i <= currentIdx;
              const current = i === currentIdx;
              return (
                <div
                  key={step}
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                    current
                      ? 'bg-[#FDF2F3] border-[#D92332]'
                      : done
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-[#F6F7F9] border-gray-200 opacity-60'
                  }`}
                >
                  <span className="font-bold text-[#172033] flex items-center gap-2">
                    {done ? (
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          current ? 'text-[#D92332]' : 'text-emerald-600'
                        }`}
                      />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400" />
                    )}
                    {step}
                  </span>
                  {current && <StatusBadge label="Now" tone="red" />}
                </div>
              );
            })}
          </div>
          {logs.length > 0 && (
            <div className="pt-3 border-t border-gray-100 space-y-1.5 text-[11px] text-slate-500">
              {logs.slice(0, 3).map((l) => (
                <div key={l.id}>
                  <strong className="text-[#172033]">{l.status}:</strong> {l.note}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RequesterLiveTrackingView() {
  const { currentUser, donations, locationSessions, requests, navigate } = useBloodLink();
  const active = donations.filter(
    (d) =>
      !d.cancelledAt &&
      (d.requesterId === currentUser.id || currentUser.activeRole === 'admin')
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Requester Live Tracking
        </h1>
        <p className="text-xs text-slate-600">
          See accepted donor progress, ETA, and verify completed donations.
        </p>
      </div>

      {active.length === 0 ? (
        <div className="border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            No Donors Accepted Yet
          </h2>
          <p className="text-xs text-slate-500">
            Once a compatible donor accepts one of your requests, their live journey and verification controls appear here.
          </p>
          <button
            onClick={() => navigate('active-requests')}
            className="px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
          >
            View Active Requests
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {active.map((don) => {
          const session = locationSessions.find((l) => l.donationId === don.id);
          const parentReq = requests.find((r) => r.id === don.requestId);
          return (
            <div key={don.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#172033] text-white font-bold text-xs flex items-center justify-center">
                    {don.donorAvatarInitials}
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#172033]">
                      {don.donorName} ({don.donorBloodGroup}) · {don.donorPhoneMasked}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Patient: {parentReq?.patientName || 'Confirmed'} · {don.hospitalName}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => navigate('status-timeline', { donationId: don.id })}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold"
                  >
                    Timeline
                  </button>
                  {don.status === 'Donation Completed' && (
                    <button
                      onClick={() =>
                        navigate('donation-verification', { donationId: don.id })
                      }
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Verify Donation
                    </button>
                  )}
                </div>
              </div>
              <ZomatoLiveMapCard donation={don} session={session} showControls={false} />
            </div>
          );
        })}
        </div>
      )}
    </div>
  );
}

export function StatusTimelineView() {
  const { donations, statusHistory, selectedDonationId, navigate } = useBloodLink();
  const donation = donations.find((d) => d.id === selectedDonationId) || donations[0];
  if (!donation) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Donation Timeline Yet</h1>
        <p className="text-xs text-slate-500">Accept a request to view step-by-step progress.</p>
        <button
          onClick={() => navigate('home')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const currentIdx = DONATION_TIMELINE_STEPS.indexOf(donation.status);
  const logs = statusHistory.filter((h) => h.donationId === donation.id);

  return (
    <div className="max-w-2xl mx-auto border border-gray-200 rounded-3xl bg-white p-6 space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-xl font-extrabold text-[#172033]">
            Donation Status Timeline
          </h1>
          <p className="text-xs text-slate-500">
            {donation.donorName} ({donation.donorBloodGroup}) · {donation.hospitalName}
          </p>
        </div>
        <button
          onClick={() => navigate('donor-tracking', { donationId: donation.id })}
          className="px-3.5 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Live Map
        </button>
      </div>

      <DemoBanner
        title="Hospital Verification Gate"
        text="Ordinary donor updates cannot mark a donation Verified or generate a Hero certificate."
      />

      <div className="space-y-2.5">
        {DONATION_TIMELINE_STEPS.map((step, idx) => {
          const done = idx <= currentIdx;
          const current = idx === currentIdx;
          return (
            <div
              key={step}
              className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
                current
                  ? 'bg-[#FDF2F3] border-[#D92332]'
                  : done
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-[#F6F7F9] border-gray-200 opacity-60'
              }`}
            >
              <span className="font-bold text-[#172033]">
                {idx + 1}. {step}
              </span>
              {current && <StatusBadge label="Current" tone="red" />}
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-gray-200 space-y-2">
        <h2 className="text-xs font-bold uppercase text-slate-500">Timestamps</h2>
        {logs.map((entry) => (
          <div
            key={entry.id}
            className="p-2.5 rounded-xl bg-[#F6F7F9] flex justify-between text-xs"
          >
            <span>
              <strong>{entry.status}:</strong> {entry.note}
            </span>
            <span className="text-slate-500">
              {new Date(entry.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
