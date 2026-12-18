import React from 'react';
import {
  Building2,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  BLOOD_GROUPS,
  HYDERABAD_HOSPITALS,
  LOCATION_PRESETS,
} from '../data/presets';

export default function DonorReadinessPanel({
  myProfile,
  hospitals = HYDERABAD_HOSPITALS,
  locatingUser,
  onDetectLocation,
  onSelectLocationPreset,
  onUpdateProfile,
}) {
  const cooldownPct = Math.min(
    Math.round((myProfile.lastDonationDaysAgo / 90) * 100),
    100
  );
  const eligibleCooldown = myProfile.lastDonationDaysAgo >= 90;

  return (
    <div className="space-y-5">
      {/* Donor Readiness Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              My Donor Readiness
            </h3>
            <p className="text-xs text-slate-500">
              Blood group &amp; alert radius settings
            </p>
          </div>
          <button
            onClick={() =>
              onUpdateProfile({ available: !myProfile.available })
            }
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all ${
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
            {myProfile.available ? 'Available' : 'Paused'}
          </button>
        </div>

        {/* Blood Group Selector */}
        <div className="mt-4">
          <label className="text-xs font-bold text-slate-700 block mb-2">
            Your Blood Group
          </label>
          <div className="grid grid-cols-4 gap-2">
            {BLOOD_GROUPS.map((bg) => (
              <button
                key={bg}
                onClick={() => onUpdateProfile({ bloodGroup: bg })}
                className={`py-2 rounded-xl font-extrabold text-xs border transition-all ${
                  myProfile.bloodGroup === bg
                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>
        </div>

        {/* Radius Slider */}
        <div className="mt-4">
          {/* Live Location & Zone Picker */}
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>My Geo-Location</span>
              </div>
              <button
                type="button"
                onClick={onDetectLocation}
                disabled={locatingUser}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-all disabled:opacity-60"
              >
                {locatingUser ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <LocateFixed className="w-3 h-3" />
                )}
                {locatingUser ? 'Detecting...' : 'Use Live GPS'}
              </button>
            </div>

            <select
              value={
                LOCATION_PRESETS.find(
                  (p) => p.label === myProfile.locationLabel
                )?.id || ''
              }
              onChange={(e) => onSelectLocationPreset?.(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
            >
              <option value="" disabled>
                {myProfile.locationSource === 'gps'
                  ? `Live GPS: ${myProfile.locationLabel}`
                  : 'Select Hyderabad Zone Preset'}
              </option>
              {LOCATION_PRESETS.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>

            {typeof myProfile.lat === 'number' &&
              typeof myProfile.lng === 'number' && (
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>
                    {myProfile.locationSource === 'gps'
                      ? 'Browser GPS Locked'
                      : 'Zone Coordinates'}
                  </span>
                  <span>
                    {myProfile.lat.toFixed(4)}, {myProfile.lng.toFixed(4)}
                  </span>
                </div>
              )}
          </div>

          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-slate-700">
              Preferred Alert Radius
            </span>
            <span className="font-mono font-bold text-rose-600 tabular-nums">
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
              onUpdateProfile({
                preferredRadiusKm: Number(e.target.value),
              })
            }
            className="w-full accent-rose-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>5 km (Local)</span>
            <span>25 km (City)</span>
            <span>50 km (Metro)</span>
          </div>
        </div>

        {/* 90-Day Cooldown Check */}
        <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              90-Day Donation Cooldown
            </span>
            <span
              className={`font-bold font-mono tabular-nums ${
                eligibleCooldown ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {myProfile.lastDonationDaysAgo}d ago
            </span>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all ${
                eligibleCooldown ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{ width: `${cooldownPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">
              {eligibleCooldown
                ? 'Eligible for whole blood donation'
                : `${90 - myProfile.lastDonationDaysAgo}d left in recovery`}
            </span>
            <button
              onClick={() =>
                onUpdateProfile({
                  lastDonationDaysAgo: eligibleCooldown ? 35 : 120,
                })
              }
              className="text-[11px] text-rose-600 hover:underline font-bold"
            >
              Simulate Toggle
            </button>
          </div>
        </div>
      </div>

      {/* Verified Hospitals Directory */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-emerald-600" />
          Verified Blood Centres (Hyderabad)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Partner centres for crossmatching &amp; check-in
        </p>

        <div className="mt-3 space-y-2">
          {hospitals.slice(0, 4).map((h) => (
            <div
              key={h.id}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  {h.name}
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="text-[11px] text-slate-500">
                  {h.area} · {h.distanceKm} km
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${h.name} ${h.area}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-lg bg-white border border-slate-200 hover:border-rose-300 text-rose-600 shrink-0"
                title="Open in Google Maps"
              >
                <Navigation className="w-3.5 h-3.5" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
