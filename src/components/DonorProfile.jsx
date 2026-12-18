import React from 'react';
import { LocateFixed, MapPin, RefreshCw, ShieldCheck } from 'lucide-react';
import { LOCATION_PRESETS } from '../data/presets';

export default function DonorProfile({
  myProfile,
  locatingUser,
  onDetectLocation,
  onSelectLocationPreset,
  onUpdateProfile,
}) {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        {/* Identity Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-600 flex items-center justify-center text-2xl font-extrabold text-white shadow-sm">
              {myProfile.bloodGroup}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {myProfile.fullName}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {myProfile.verificationStatus.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {myProfile.organization} · {myProfile.city}
              </p>
            </div>
          </div>
        </div>

        {/* Editable Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={myProfile.fullName}
              onChange={(e) => onUpdateProfile({ fullName: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Verified Mobile (OTP Authenticated)
            </label>
            <input
              type="text"
              value={myProfile.phone}
              onChange={(e) => onUpdateProfile({ phone: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              City &amp; Geo-Matching Zone
            </label>
            <input
              type="text"
              value={myProfile.city}
              onChange={(e) => onUpdateProfile({ city: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              NSS / Volunteer Organization
            </label>
            <input
              type="text"
              value={myProfile.organization}
              onChange={(e) =>
                onUpdateProfile({ organization: e.target.value })
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        {/* Live GPS & Zone Controls */}
        <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-rose-600" />
                Live Geo-Matching Coordinates
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Used to compute real distances to hospitals &amp; filter alerts
                within {myProfile.preferredRadiusKm} km.
              </p>
            </div>
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={locatingUser}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:opacity-60"
            >
              {locatingUser ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              {locatingUser ? 'Detecting GPS...' : 'Detect My GPS Location'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Quick Zone Preset
              </label>
              <select
                value={
                  LOCATION_PRESETS.find(
                    (p) => p.label === myProfile.locationLabel
                  )?.id || ''
                }
                onChange={(e) => onSelectLocationPreset?.(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
              >
                <option value="" disabled>
                  {myProfile.locationSource === 'gps'
                    ? `Live GPS: ${myProfile.locationLabel}`
                    : 'Choose Hyderabad Zone'}
                </option>
                {LOCATION_PRESETS.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex flex-col justify-center">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Coordinates ({myProfile.locationSource || 'preset'})
              </span>
              <span className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                {typeof myProfile.lat === 'number' &&
                typeof myProfile.lng === 'number'
                  ? `${myProfile.lat.toFixed(5)}, ${myProfile.lng.toFixed(5)}`
                  : 'Not set'}
              </span>
            </div>
          </div>
        </div>

        {/* Alert Radius & 90-Day Cooldown */}
        <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-bold text-slate-800">
                Preferred Alert Radius
              </span>
              <span className="font-mono font-bold text-rose-600">
                {myProfile.preferredRadiusKm} km
              </span>
            </div>
            <input
              type="range"
              min="5"
              max="50"
              step="5"
              value={myProfile.preferredRadiusKm}
              onChange={(e) =>
                onUpdateProfile({ preferredRadiusKm: Number(e.target.value) })
              }
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
            <span className="text-slate-600">
              Last donation:{' '}
              <strong className="text-slate-900">
                {myProfile.lastDonationDaysAgo} days ago
              </strong>{' '}
              ({myProfile.lastDonationDaysAgo >= 90 ? 'Eligible' : 'Cooldown'})
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateProfile({
                  lastDonationDaysAgo:
                    myProfile.lastDonationDaysAgo >= 90 ? 35 : 120,
                })
              }
              className="text-rose-600 font-bold hover:underline"
            >
              Simulate Cooldown Toggle
            </button>
          </div>
        </div>

        {/* DPDP Privacy Box */}
        <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            DPDP Act Privacy &amp; Location Safeguards
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your exact residential address is never stored or publicly
            searchable. BloodLink uses coarse geohash matching and automatically
            terminates live GPS sharing the moment your hospital donation is
            confirmed.
          </p>
          <label className="flex items-center justify-between pt-2 border-t border-slate-200 cursor-pointer">
            <span className="text-xs font-bold text-slate-800">
              Explicit Emergency Push &amp; Matching Consent
            </span>
            <input
              type="checkbox"
              checked={myProfile.dpdpConsent}
              onChange={(e) =>
                onUpdateProfile({ dpdpConsent: e.target.checked })
              }
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
