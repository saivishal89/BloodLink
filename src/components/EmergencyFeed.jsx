import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  MapPin,
  Navigation,
  Phone,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { BLOOD_GROUPS, LOCATION_PRESETS } from '../data/presets';

export default function EmergencyFeed({
  requests,
  declinedIds,
  loadingData,
  myProfile,
  user,
  activeRole,
  getMyAssignmentForRequest,
  onUpdateProfile,
  onSelectLocationPreset,
  onCreateNew,
  onAccept,
  onDecline,
  onVerifyRequest,
  onOpenTracking,
  onInspectRequest,
}) {
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'MATCH' | 'NEARBY'

  const visibleRequests = useMemo(() => {
    return requests
      .filter((r) => !declinedIds.includes(r.id))
      .filter((r) => {
        if (filterMode === 'MATCH') {
          return (
            r.bloodGroup === myProfile.bloodGroup ||
            myProfile.bloodGroup === 'O-'
          );
        }
        if (filterMode === 'NEARBY') {
          return r.withinRadius !== false;
        }
        return true;
      });
  }, [requests, declinedIds, filterMode, myProfile.bloodGroup]);

  const inCooldown = myProfile.lastDonationDaysAgo < 90;

  return (
    <div className="space-y-5">
      {/* 1. Compact, Easy Donor Quick-Setup Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Blood Group Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              My Blood:
            </span>
            <select
              value={myProfile.bloodGroup}
              onChange={(e) =>
                onUpdateProfile({ bloodGroup: e.target.value })
              }
              className="bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-xs rounded-xl px-2.5 py-1.5 focus:outline-none"
              aria-label="Select your blood group"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          {/* Zone Selector */}
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={
                LOCATION_PRESETS.find(
                  (p) => p.label === myProfile.locationLabel
                )?.id || ''
              }
              onChange={(e) => onSelectLocationPreset?.(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl px-2.5 py-1.5 focus:outline-none max-w-[170px]"
              aria-label="Select your area"
            >
              <option value="" disabled>
                {myProfile.locationLabel || 'Choose Area'}
              </option>
              {LOCATION_PRESETS.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>

          {inCooldown && (
            <button
              type="button"
              onClick={() => onUpdateProfile({ lastDonationDaysAgo: 120 })}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200"
              title="Tap to reset demo cooldown"
            >
              Cooldown: wait {90 - myProfile.lastDonationDaysAgo}d (Tap to test)
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onUpdateProfile({ available: !myProfile.available })}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all ${
            myProfile.available
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-500 border-slate-200'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              myProfile.available ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
          />
          {myProfile.available ? 'Available to Donate' : 'Alerts Paused'}
        </button>
      </section>

      {/* 2. Simple Heading + Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Urgent Blood Requests Near You
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tap <strong>I Can Donate</strong> to help a patient and see ward
            details.
          </p>
        </div>

        <button
          onClick={onCreateNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          Request Blood
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: 'ALL', label: 'All Requests' },
          { key: 'MATCH', label: `Matches My Blood (${myProfile.bloodGroup})` },
          { key: 'NEARBY', label: `Nearby (${myProfile.preferredRadiusKm} km)` },
        ].map((chip) => (
          <button
            key={chip.key}
            onClick={() => setFilterMode(chip.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
              filterMode === chip.key
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* 3. Clean, Uncluttered Cards */}
      {loadingData ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <RefreshCw className="w-7 h-7 text-rose-600 animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">
            Loading nearby requests...
          </p>
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-800">
            No blood requests match this filter right now.
          </p>
          <button
            onClick={() => setFilterMode('ALL')}
            className="mt-3 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
          >
            Show All Requests
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => {
            const myAssignment = getMyAssignmentForRequest(req.id);
            const isAuthorized =
              Boolean(myAssignment) ||
              req.requesterId === user?.uid ||
              activeRole === 'admin' ||
              activeRole === 'hospital';

            const isMatch =
              req.bloodGroup === myProfile.bloodGroup ||
              myProfile.bloodGroup === 'O-';

            const totalAlerted = req.matchingDonorsCount || 120;
            const acceptedCount = req.acceptedCount || 0;

            return (
              <article
                key={req.id}
                className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${
                  req.status === 'fulfilled'
                    ? 'border-l-emerald-500 opacity-80'
                    : isMatch
                    ? 'border-l-rose-600'
                    : 'border-l-slate-300'
                } p-5 shadow-sm hover:shadow-md transition-all space-y-4`}
              >
                {/* Top Info */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-rose-600 text-white flex flex-col items-center justify-center shrink-0">
                      <span className="text-xl font-extrabold leading-none">
                        {req.bloodGroup}
                      </span>
                      <span className="text-[10px] font-bold text-rose-100 mt-1">
                        {req.unitsFulfilled || 0}/{req.unitsRequired} U
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {req.verified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                            <Clock className="w-3 h-3" /> Waiting Approval
                          </span>
                        )}
                        {isMatch && (
                          <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                            Matches You
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                        {req.hospitalName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {req.hospitalArea} ·{' '}
                        <span className="font-semibold text-slate-700">
                          {req.distanceKm || 3.2} km away
                        </span>
                      </p>
                      <p className="text-xs font-semibold text-amber-700 mt-1">
                        {req.urgency}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => onInspectRequest(req)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Map
                  </button>
                </div>

                {/* Simple Patient Details / Privacy Row */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {isAuthorized ? (
                    <>
                      <div className="text-slate-700">
                        <span className="font-bold text-emerald-700 inline-flex items-center gap-1 mr-1.5">
                          <Unlock className="w-3.5 h-3.5" /> Unlocked:
                        </span>
                        <strong>{req.patientName}</strong> · {req.wardNumber} (
                        {req.roomNumber})
                      </div>
                      <a
                        href={`tel:${req.requesterPhone}`}
                        className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {req.requesterPhone}
                      </a>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-slate-600">
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        Patient name &amp; ward unlock once you tap{' '}
                        <strong>I Can Donate</strong>.
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    {totalAlerted} donors notified ·{' '}
                    <strong className="text-emerald-700">
                      {acceptedCount} coming
                    </strong>
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {!req.verified &&
                      (activeRole === 'admin' || activeRole === 'hospital') && (
                        <button
                          onClick={() => onVerifyRequest(req)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Approve &amp; Notify
                        </button>
                      )}

                    {myAssignment ? (
                      <button
                        onClick={onOpenTracking}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5"
                      >
                        <Navigation className="w-4 h-4" />
                        Track My Journey →
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => onDecline(req)}
                          className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold border border-slate-200"
                        >
                          Not Now
                        </button>
                        <button
                          onClick={() => onAccept(req)}
                          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          I Can Donate
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
