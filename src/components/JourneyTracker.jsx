import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { INITIAL_SEED_REQUESTS, JOURNEY_STAGES } from '../data/presets';
import { buildOsmEmbedUrl } from '../utils/geo';

const STAGE_PROGRESS_PCT = {
  accepted: 18,
  travelling: 52,
  arrived: 82,
  checked_in: 92,
  donation_confirmed: 100,
};

function SvgRouteVisualizer({ status, donorName, hospitalName, etaMinutes }) {
  const pct = STAGE_PROGRESS_PCT[status] ?? 18;
  // Map 0..100 along SVG cubic path x: 48 -> 552
  const markerX = 48 + ((552 - 48) * pct) / 100;
  const markerY =
    pct < 50
      ? 92 - (pct / 50) * 34
      : 58 + ((pct - 50) / 50) * 28;
  const confirmed = status === 'donation_confirmed';

  return (
    <div className="relative rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/80 border border-slate-200 p-4 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Live Clinical Transit Vector
        </span>
        <span
          className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
            confirmed
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-white text-slate-800 border-slate-200'
          }`}
        >
          {confirmed ? 'Unit Logged at Blood Bank' : `ETA ~${etaMinutes} mins`}
        </span>
      </div>

      <svg
        viewBox="0 0 600 140"
        className="w-full h-32 sm:h-36"
        role="img"
        aria-label="Donor to hospital live route progress"
      >
        {/* Subtle clinical grid */}
        <defs>
          <pattern
            id="clinicalGrid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="600" height="140" rx="12" fill="url(#clinicalGrid)" />

        {/* Base route path */}
        <path
          d="M 48 92 Q 210 26 320 62 T 552 86"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Active animated route path */}
        <path
          d="M 48 92 Q 210 26 320 62 T 552 86"
          fill="none"
          stroke={confirmed ? '#059669' : '#E11D48'}
          strokeWidth="3.5"
          strokeDasharray="6 6"
          className={confirmed ? '' : 'animate-route-dash'}
        />

        {/* Donor Start Pin */}
        <circle cx="48" cy="92" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
        <text
          x="48"
          y="120"
          textAnchor="middle"
          className="fill-slate-600 text-[10px] font-semibold"
        >
          {donorName.split(' ')[0]}
        </text>

        {/* Moving Donor Beacon */}
        {!confirmed && (
          <circle
            cx={markerX}
            cy={markerY}
            r="14"
            fill="#E11D48"
            fillOpacity="0.18"
          />
        )}
        <circle
          cx={markerX}
          cy={markerY}
          r="7"
          fill={confirmed ? '#059669' : '#E11D48'}
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />

        {/* Hospital Destination Pin */}
        <rect
          x="538"
          y="72"
          width="28"
          height="28"
          rx="8"
          fill={confirmed ? '#059669' : '#0F172A'}
        />
        <path
          d="M552 80 v12 M546 86 h12"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <text
          x="536"
          y="120"
          textAnchor="end"
          className="fill-slate-700 text-[10px] font-bold"
        >
          {hospitalName.split(',')[0]}
        </text>
      </svg>
    </div>
  );
}

export default function JourneyTracker({
  assignments,
  requests,
  onAdvanceStage,
  onToggleGpsConsent,
  onSyncLiveGps,
  onBrowseFeed,
}) {
  const [mapModeById, setMapModeById] = useState({});
  const [syncingId, setSyncingId] = useState(null);

  const handleSyncClick = async (assign) => {
    if (!onSyncLiveGps) return;
    setSyncingId(assign.id);
    try {
      await onSyncLiveGps(assign);
    } finally {
      setSyncingId(null);
    }
  };
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Navigation className="w-5 h-5 text-emerald-600" />
          Live Donor Coordination &amp; Journey Tracker
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Consent-based live GPS sessions automatically expire upon hospital
          donation confirmation.
        </p>
      </div>

      {assignments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
          <Navigation className="w-9 h-9 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">
            No Active Donor Journeys Yet
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Accept any emergency request from the feed to unlock restricted
            patient details and launch the live journey tracker.
          </p>
          <button
            onClick={onBrowseFeed}
            className="mt-4 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
          >
            Browse Emergency Requests
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {assignments.map((assign) => {
            const parentReq =
              requests.find((r) => r.id === assign.requestId) ||
              INITIAL_SEED_REQUESTS[0];
            const currentStageIdx = JOURNEY_STAGES.findIndex(
              (s) => s.key === assign.status
            );
            const isConfirmed = assign.status === 'donation_confirmed';
            const mapMode = mapModeById[assign.id] || 'vector';
            const destLat = assign.hospitalLat ?? parentReq?.lat ?? 17.4156;
            const destLng = assign.hospitalLng ?? parentReq?.lng ?? 78.4092;
            const activeMapLat =
              assign.consentGiven && !isConfirmed && typeof assign.lat === 'number'
                ? assign.lat
                : destLat;
            const activeMapLng =
              assign.consentGiven && !isConfirmed && typeof assign.lng === 'number'
                ? assign.lng
                : destLng;
            const osmUrl = buildOsmEmbedUrl(activeMapLat, activeMapLng, 0.02);

            return (
              <div
                key={assign.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col items-center justify-center text-rose-600 font-extrabold">
                      <span className="text-base leading-none">
                        {assign.donorBloodGroup}
                      </span>
                      <span className="text-[9px] uppercase mt-0.5">Donor</span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                          {assign.donorName}
                        </h3>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                          {assign.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Destination:{' '}
                        <strong className="text-slate-800">
                          {assign.hospitalName}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Opt-In GPS Consent */}
                  <div className="flex items-center gap-3 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
                    <LocateFixed
                      className={`w-4 h-4 ${
                        assign.consentGiven && !isConfirmed
                          ? 'text-emerald-600 animate-pulse'
                          : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {isConfirmed
                          ? 'GPS Auto-Expired'
                          : assign.consentGiven
                          ? 'Opt-In Live GPS Active'
                          : 'Live GPS Paused'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {isConfirmed
                          ? 'Ended upon hospital confirmation'
                          : 'Consent-based session'}
                      </div>
                    </div>
                    {!isConfirmed && (
                      <div className="flex items-center gap-1.5 ml-1">
                        {assign.consentGiven && onSyncLiveGps && (
                          <button
                            type="button"
                            onClick={() => handleSyncClick(assign)}
                            disabled={syncingId === assign.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-60"
                          >
                            {syncingId === assign.id ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : (
                              <LocateFixed className="w-3 h-3" />
                            )}
                            Sync GPS
                          </button>
                        )}
                        <button
                          onClick={() => onToggleGpsConsent(assign)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700"
                        >
                          {assign.consentGiven ? 'Pause' : 'Share'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Map Mode Toggle + Visualizer */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() =>
                          setMapModeById((prev) => ({
                            ...prev,
                            [assign.id]: 'vector',
                          }))
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          mapMode === 'vector'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Route Vector
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMapModeById((prev) => ({
                            ...prev,
                            [assign.id]: 'osm',
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          mapMode === 'osm'
                            ? 'bg-white text-rose-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <MapIcon className="w-3.5 h-3.5" />
                        Live Map View
                      </button>
                    </div>

                    {assign.consentGiven &&
                      !isConfirmed &&
                      typeof assign.lat === 'number' &&
                      typeof assign.lng === 'number' && (
                        <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                          Live Pin: {assign.lat.toFixed(4)},{' '}
                          {assign.lng.toFixed(4)}
                        </span>
                      )}
                  </div>

                  {mapMode === 'osm' && osmUrl ? (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                      <iframe
                        title={`Live location map for ${assign.hospitalName}`}
                        src={osmUrl}
                        className="w-full h-56 border-0"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <SvgRouteVisualizer
                      status={assign.status}
                      donorName={assign.donorName}
                      hospitalName={assign.hospitalName}
                      etaMinutes={assign.etaMinutes}
                    />
                  )}
                </div>

                {/* Telemetry + Maps Link */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-600 tabular-nums">
                    {isConfirmed
                      ? 'Transfusion unit verified at Blood Bank'
                      : `ETA ~${assign.etaMinutes} mins · ${assign.distanceRemainingKm} km remaining`}
                  </span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                      assign.hospitalName
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-bold text-rose-600 hover:underline"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Launch Google Maps Turn-by-Turn
                  </a>
                </div>

                {/* 5-Stage Stepper */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  {JOURNEY_STAGES.map((stage, idx) => {
                    const isDone = idx <= currentStageIdx;
                    const isCurrent = idx === currentStageIdx;
                    return (
                      <div
                        key={stage.key}
                        className={`p-3 rounded-xl border transition-all ${
                          isCurrent
                            ? 'bg-rose-50 border-rose-300 shadow-sm'
                            : isDone
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-slate-50 border-slate-200 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold uppercase text-slate-500">
                            Step 0{idx + 1}
                          </span>
                          {isDone ? (
                            <CheckCircle2
                              className={`w-4 h-4 ${
                                isCurrent ? 'text-rose-600' : 'text-emerald-600'
                              }`}
                            />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div className="text-xs font-extrabold text-slate-900 mt-1">
                          {stage.label}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                          {stage.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Unlocked Patient Destination */}
                {parentReq && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-slate-800">
                      <strong className="text-emerald-700">
                        Unlocked Patient Destination:
                      </strong>{' '}
                      {parentReq.patientName} · {parentReq.wardNumber} (
                      {parentReq.roomNumber})
                    </div>
                    <div className="text-slate-600 font-medium">
                      Coordinator: {parentReq.requesterName} (
                      {parentReq.requesterPhone})
                    </div>
                  </div>
                )}

                {/* Single Clear Next Action Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-500">
                    {isConfirmed
                      ? 'Thank you! Donation completed and verified.'
                      : 'Tap below when you complete the next step:'}
                  </span>

                  {!isConfirmed ? (
                    (() => {
                      const nextStepMap = {
                        accepted: {
                          label: 'Start Driving to Hospital',
                          next: 'travelling',
                          emerald: false,
                        },
                        travelling: {
                          label: 'I Reached the Hospital',
                          next: 'arrived',
                          emerald: false,
                        },
                        arrived: {
                          label: 'Checked In at Blood Bank',
                          next: 'checked_in',
                          emerald: false,
                        },
                        checked_in: {
                          label: 'Confirm Donation Completed',
                          next: 'donation_confirmed',
                          emerald: true,
                        },
                      };
                      const action = nextStepMap[assign.status];
                      if (!action) return null;
                      return (
                        <button
                          onClick={() => onAdvanceStage(assign, action.next)}
                          className={`px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 shadow-sm transition-all ${
                            action.emerald
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-rose-600 hover:bg-rose-700 text-white'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                          {action.label}
                        </button>
                      );
                    })()
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      Donation Completed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
