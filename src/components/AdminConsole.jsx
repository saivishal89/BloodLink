import React, { useMemo, useState } from 'react';
import { Activity, Check, Search, ShieldCheck } from 'lucide-react';

export default function AdminConsole({
  requests,
  donors,
  auditLogs,
  pendingCount,
  onVerifyRequest,
  onToggleDonorBadge,
}) {
  const [auditQuery, setAuditQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        (log.action || '').toLowerCase().includes(q) ||
        (log.actor || '').toLowerCase().includes(q) ||
        (log.detail || '').toLowerCase().includes(q)
    );
  }, [auditLogs, auditQuery]);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
          Trusted Backend &amp; Hospital Command
        </span>
        <h2 className="text-xl font-extrabold text-slate-900">
          BloodLink Administration &amp; Verification Console
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Request Verification Queue */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              1. Emergency Request Verification Queue
            </h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              {pendingCount} Pending
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Verify hospital requisition details before dispatching simultaneous
            FCM alerts.
          </p>

          <div className="mt-4 space-y-2.5">
            {requests.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-xs font-extrabold">
                      {r.bloodGroup} ({r.unitsRequired}U)
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      {r.hospitalName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Patient: {r.patientName} · Ward: {r.wardNumber} ·{' '}
                    {r.requesterPhone}
                  </div>
                </div>

                {r.verified ? (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <button
                    onClick={() => onVerifyRequest(r)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Approve &amp; Dispatch FCM
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 2. Donor Verification Registry */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900">
            2. Registered Donors &amp; Blood-Group Verification
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Self-declared blood groups remain labelled unverified until
            confirmed by a blood centre.
          </p>

          <div className="mt-4 space-y-2.5">
            {donors.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-extrabold text-sm flex items-center justify-center shrink-0">
                    {d.bloodGroup}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                      {d.fullName}
                      {d.lastDonationDaysAgo < 90 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                          Cooldown ({d.lastDonationDaysAgo}d)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {d.area}, {d.city} · Radius {d.preferredRadiusKm}km
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onToggleDonorBadge(d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all shrink-0 ${
                    d.verificationStatus === 'verified'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  {d.verificationStatus === 'verified'
                    ? '✓ Verified Donor'
                    : 'Verify Blood Group'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Immutable Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-rose-600" />
            3. Immutable Security &amp; Cloud Functions Audit Logs
          </h3>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Filter action or actor..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2 text-xs"
            >
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                {log.action}
              </span>
              <span className="text-slate-900 font-bold">{log.actor}:</span>
              <span className="text-slate-600">{log.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
