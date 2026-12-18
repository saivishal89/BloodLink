import React from 'react';
import { CheckCircle2, Lock, MapPin, Radio } from 'lucide-react';

export default function FcmPushModal({ request, onAccept, onDecline }) {
  if (!request) return null;

  const totalMatched = request.matchingDonorsCount || 120;
  const accepted = request.acceptedCount || 1;
  const declined = request.declinedCount || 8;
  const pending = Math.max(totalMatched - accepted - declined, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white border-2 border-rose-500 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold">
            <Radio className="w-3.5 h-3.5 animate-ping" />
            Urgent Blood Needed Nearby
          </span>
          <span className="text-xs text-slate-500 font-mono font-bold">
            {request.distanceKm || 3.2} km away
          </span>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-rose-600 flex flex-col items-center justify-center shadow-md shadow-rose-600/20 shrink-0 text-white">
            <span className="text-2xl font-black leading-none">
              {request.bloodGroup}
            </span>
            <span className="text-[10px] font-bold uppercase text-rose-100 mt-1">
              {request.unitsRequired} Units
            </span>
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
              {request.hospitalName}
            </h3>
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
              <MapPin className="w-3.5 h-3.5 text-rose-600" />
              {request.hospitalArea}
            </p>
            <p className="text-xs font-bold text-amber-700 mt-1.5">
              {request.urgency}
            </p>
          </div>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Patient name, ward, and phone number unlock right after you accept.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <div className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
              {totalMatched}
            </div>
            <div className="text-[10px] text-slate-500">Matched</div>
          </div>
          <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
            <div className="text-sm font-extrabold text-emerald-700 font-mono tabular-nums">
              {accepted}
            </div>
            <div className="text-[10px] text-emerald-700">Accepted</div>
          </div>
          <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200">
            <div className="text-sm font-extrabold text-amber-700 font-mono tabular-nums">
              {pending}
            </div>
            <div className="text-[10px] text-amber-700">Pending</div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={() => onDecline(request)}
            className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs border border-slate-200 transition-all"
          >
            Not Now
          </button>
          <button
            onClick={() => onAccept(request)}
            className="flex-[2] py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/25 flex items-center justify-center gap-2 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" />
            I Can Donate
          </button>
        </div>
      </div>
    </div>
  );
}
