'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { buildGoogleMapsDirectionsUrl, hasGoogleMapsKey } from '@/lib/geo';
import { DonationJourneyStatus } from '@/types/bloodlink';
import {
  Card,
  DemoModeBanner,
  StatusPill,
} from '@/components/ui/Primitives';

const TIMELINE_STATUSES: DonationJourneyStatus[] = [
  'Donor Accepted',
  'Preparing to Travel',
  'On the Way',
  'Reached Hospital',
  'Donation in Progress',
  'Donation Completed',
  'Verified',
];

function RouteMapPlaceholder({
  donorLabel,
  hospitalName,
  status,
  consentGranted,
  isLiveBrowserGps,
  currentLat,
  currentLng,
  distanceKm,
  etaMinutes,
}: {
  donorLabel: string;
  hospitalName: string;
  status: DonationJourneyStatus;
  consentGranted: boolean;
  isLiveBrowserGps: boolean;
  currentLat: number | null;
  currentLng: number | null;
  distanceKm: number;
  etaMinutes: number;
}) {
  const idx = Math.max(TIMELINE_STATUSES.indexOf(status), 0);
  const pct = Math.min(Math.round((idx / (TIMELINE_STATUSES.length - 1)) * 100), 100);
  const x = 44 + ((556 - 44) * pct) / 100;
  const y = pct < 50 ? 96 - (pct / 50) * 34 : 62 + ((pct - 50) / 50) * 28;

  return (
    <div className="rounded-2xl border border-gray-200 bg-[#F6F7F9] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusPill
            label={
              hasGoogleMapsKey()
                ? 'Google Maps SDK Configured'
                : 'Map Placeholder (Maps API Key Not Configured)'
            }
            tone={hasGoogleMapsKey() ? 'green' : 'amber'}
          />
          {consentGranted ? (
            <StatusPill
              label={
                isLiveBrowserGps && currentLat !== null
                  ? `Live Browser GPS (${currentLat.toFixed(4)}, ${currentLng?.toFixed(4)})`
                  : 'Consent Active (Awaiting GPS Fix)'
              }
              tone="green"
            />
          ) : (
            <StatusPill label="Location Sharing Paused" tone="neutral" />
          )}
        </div>
        <span className="text-xs font-bold text-[#172033] tabular-nums">
          {distanceKm} km · ETA ~{etaMinutes} mins
        </span>
      </div>

      <svg
        viewBox="0 0 600 140"
        className="w-full h-36 rounded-xl bg-white border border-gray-200"
        role="img"
        aria-label="Donor to hospital route preview"
      >
        <path
          d="M 44 96 Q 210 24 320 62 T 556 90"
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 44 96 Q 210 24 320 62 T 556 90"
          fill="none"
          stroke="#D92332"
          strokeWidth="3.5"
          strokeDasharray="6 6"
          className="animate-route-move"
        />
        <circle cx="44" cy="96" r="8" fill="#172033" />
        <text x="44" y="122" textAnchor="middle" className="fill-[#172033] text-[10px] font-bold">
          {donorLabel}
        </text>
        <circle cx={x} cy={y} r="14" fill="#D92332" fillOpacity="0.18" />
        <circle cx={x} cy={y} r="7" fill="#D92332" stroke="#FFFFFF" strokeWidth="2.5" />
        <rect x="542" y="76" width="26" height="26" rx="7" fill="#172033" />
        <path d="M555 83 v12 M549 89 h12" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        <text x="540" y="122" textAnchor="end" className="fill-[#172033] text-[10px] font-bold">
          {hospitalName.split(',')[0]}
        </text>
      </svg>
    </div>
  );
}

export function DonorLiveTrackingScreen() {
  const {
    donations,
    locationSessions,
    selectedDonationId,
    advanceDonationStatus,
    cancelDonationAssignment,
    reportDonationIssue,
    toggleLocationConsent,
    syncDonationLiveGps,
    navigate,
  } = useBloodLink();

  const donation =
    donations.find((d) => d.id === selectedDonationId) || donations[0];
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueReason, setIssueReason] = useState('');

  if (!donation) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-bold text-[#172033]">
          No active donation selected.
        </p>
        <button
          onClick={() => navigate('active-requests')}
          className="mt-3 px-4 py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold"
        >
          Browse Active Requests
        </button>
      </Card>
    );
  }

  const session = locationSessions.find((l) => l.donationId === donation.id);
  const currentIdx = TIMELINE_STATUSES.indexOf(donation.status);
  const nextDonorStatus =
    currentIdx >= 0 && currentIdx < 5 ? TIMELINE_STATUSES[currentIdx + 1] : null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Donor Live Tracking
          </h1>
          <p className="text-xs text-slate-600">
            Destination: <strong>{donation.hospitalName}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('status-timeline', { donationId: donation.id })}
            className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#172033]"
          >
            View Timeline
          </button>
          <a
            href={buildGoogleMapsDirectionsUrl(
              donation.hospitalLat,
              donation.hospitalLng,
              session?.currentLat,
              session?.currentLng
            )}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-3.5 h-3.5" />
            Navigate
          </a>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <RouteMapPlaceholder
          donorLabel={donation.donorName.split(' ')[0]}
          hospitalName={donation.hospitalName}
          status={donation.status}
          consentGranted={Boolean(session?.consentGranted)}
          isLiveBrowserGps={Boolean(session?.isLiveBrowserGps)}
          currentLat={session?.currentLat ?? null}
          currentLng={session?.currentLng ?? null}
          distanceKm={session?.distanceRemainingKm ?? 3.2}
          etaMinutes={session?.etaMinutes ?? 11}
        />

        {/* Consent-Based Location Sharing Controls */}
        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
              <LocateFixed className="w-4 h-4 text-[#D92332]" />
              Consent-Based Location Sharing
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Location is never shared without explicit consent and stops
              automatically when completed or cancelled.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => syncDonationLiveGps(donation.id)}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Share Live Browser GPS
            </button>
            <button
              type="button"
              onClick={() => toggleLocationConsent(donation.id)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#172033]"
            >
              {session?.consentGranted ? 'Stop Sharing' : 'Resume Consent'}
            </button>
          </div>
        </div>

        {/* Status Progression */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <div>
            <span className="text-xs text-slate-500 block">Current Status</span>
            <span className="text-sm font-extrabold text-[#172033]">
              {donation.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {nextDonorStatus && (
              <button
                type="button"
                onClick={() => advanceDonationStatus(donation.id, nextDonorStatus)}
                className="px-4 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
              >
                Update to: {nextDonorStatus}
              </button>
            )}
            {donation.status === 'Donation Completed' && (
              <button
                type="button"
                onClick={() =>
                  navigate('donation-verification', { donationId: donation.id })
                }
                className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                Request Hospital Verification
              </button>
            )}
          </div>
        </div>

        {/* Contact & Cancellation */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs">
          <button
            type="button"
            onClick={() => setIssueOpen((v) => !v)}
            className="text-slate-600 hover:text-[#D92332] font-semibold inline-flex items-center gap-1"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Cancel or Report Deferred Donation
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('request-details', { requestId: donation.requestId })
            }
            className="text-[#172033] font-bold hover:underline inline-flex items-center gap-1"
          >
            <Phone className="w-3.5 h-3.5 text-[#D92332]" />
            Contact Requester &amp; Request Details
          </button>
        </div>

        {issueOpen && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2.5">
            <input
              type="text"
              placeholder="Reason for cancellation or medical deferral..."
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
              className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  cancelDonationAssignment(
                    donation.id,
                    issueReason || 'Donor cancelled availability'
                  );
                  navigate('active-requests');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold"
              >
                Release Slot &amp; Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  reportDonationIssue(
                    donation.id,
                    issueReason || 'Medical deferral during screening'
                  );
                  navigate('active-requests');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
              >
                Report Unsuccessful / Deferred
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

export function RequesterLiveTrackingScreen() {
  const { donations, locationSessions, requests, navigate } = useBloodLink();
  const activeDonations = donations.filter((d) => !d.cancelledAt);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Requester Live Tracking
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Monitor accepted donors travelling toward your hospital and verify
          completed donations.
        </p>
      </div>

      <div className="space-y-4">
        {activeDonations.map((don) => {
          const session = locationSessions.find((l) => l.donationId === don.id);
          const parentReq = requests.find((r) => r.id === don.requestId);
          return (
            <Card key={don.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#172033] text-white font-bold text-sm flex items-center justify-center">
                    {don.donorAvatarInitials}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-extrabold text-[#172033]">
                        {don.donorName} ({don.donorBloodGroup})
                      </h2>
                      <StatusPill label={don.status} tone="navy" />
                    </div>
                    <p className="text-xs text-slate-500">
                      {don.hospitalName} · Patient: {parentReq?.patientName || 'Confirmed'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    {don.donorPhoneMasked}
                  </span>
                  <button
                    onClick={() =>
                      navigate('status-timeline', { donationId: don.id })
                    }
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold text-[#172033]"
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

              <RouteMapPlaceholder
                donorLabel={don.donorName.split(' ')[0]}
                hospitalName={don.hospitalName}
                status={don.status}
                consentGranted={Boolean(session?.consentGranted)}
                isLiveBrowserGps={Boolean(session?.isLiveBrowserGps)}
                currentLat={session?.currentLat ?? null}
                currentLng={session?.currentLng ?? null}
                distanceKm={session?.distanceRemainingKm ?? 2.4}
                etaMinutes={session?.etaMinutes ?? 9}
              />
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function DonationStatusTimelineScreen() {
  const { donations, statusHistory, selectedDonationId, navigate } =
    useBloodLink();
  const donation =
    donations.find((d) => d.id === selectedDonationId) || donations[0];

  if (!donation) return null;
  const currentIdx = TIMELINE_STATUSES.indexOf(donation.status);
  const logs = statusHistory.filter((h) => h.donationId === donation.id);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-200">
          <div>
            <h1 className="text-xl font-extrabold text-[#172033]">
              Donation Status Timeline
            </h1>
            <p className="text-xs text-slate-500">
              {donation.donorName} ({donation.donorBloodGroup}) ·{' '}
              {donation.hospitalName}
            </p>
          </div>
          <button
            onClick={() =>
              navigate('donor-tracking', { donationId: donation.id })
            }
            className="px-3.5 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
          >
            Back to Live Tracking
          </button>
        </div>

        <DemoModeBanner
          title="Verification Rule"
          description="Only an authorized requester, hospital representative, or admin can advance status from Donation Completed to Verified."
        />

        <div className="space-y-3">
          {TIMELINE_STATUSES.map((step, idx) => {
            const done = idx <= currentIdx;
            const current = idx === currentIdx;
            return (
              <div
                key={step}
                className={`p-3.5 rounded-xl border flex items-center justify-between ${
                  current
                    ? 'bg-[#FDF2F3] border-[#D92332]'
                    : done
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-[#F6F7F9] border-gray-200 opacity-65'
                }`}
              >
                <div className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2
                      className={`w-5 h-5 ${
                        current ? 'text-[#D92332]' : 'text-emerald-600'
                      }`}
                    />
                  ) : (
                    <Clock className="w-5 h-5 text-slate-400" />
                  )}
                  <div>
                    <p className="text-xs font-bold text-[#172033]">
                      {idx + 1}. {step}
                    </p>
                  </div>
                </div>
                {current && <StatusPill label="Current Stage" tone="red" />}
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t border-gray-200 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Activity History
          </h2>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">No history events logged yet.</p>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between text-xs"
              >
                <div>
                  <strong className="text-[#172033]">{entry.status}:</strong>{' '}
                  <span className="text-slate-600">{entry.note}</span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                  {new Date(entry.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
