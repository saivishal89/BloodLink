import React from 'react';
import { Navigation, Radio, ShieldCheck, UserCheck } from 'lucide-react';

export default function KpiStrip({
  activeCount,
  myProfile,
  assignmentsCount,
  pendingCount,
  isMobileFrame,
}) {
  const gridCols = isMobileFrame
    ? 'grid-cols-2'
    : 'grid-cols-2 lg:grid-cols-4';

  return (
    <section className={`grid ${gridCols} gap-3 mb-6`}>
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Alerts
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {activeCount}
            </span>
            <span className="text-[11px] font-bold text-rose-600">
              Hyderabad Live
            </span>
          </div>
        </div>
        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <Radio className="w-5 h-5 animate-pulse" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            My Donor Status
          </span>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xl font-extrabold text-slate-900">
              {myProfile.bloodGroup}
            </span>
            {myProfile.verificationStatus === 'verified' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3" /> Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                Unverified
              </span>
            )}
          </div>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
          <UserCheck className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Live Journeys
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {assignmentsCount}
            </span>
            <span className="text-[11px] font-bold text-emerald-600">
              GPS Tracked
            </span>
          </div>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
          <Navigation className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Admin Queue
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {pendingCount}
            </span>
            <span className="text-[11px] font-bold text-amber-600">
              Pending Review
            </span>
          </div>
        </div>
        <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
          <ShieldCheck className="w-5 h-5" />
        </div>
      </div>
    </section>
  );
}
