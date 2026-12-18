import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export function UrgencyTag({ urgency }) {
  const styles = {
    critical: 'bg-[#FDF2F3] text-[#D92332] border-red-200',
    urgent: 'bg-amber-50 text-amber-800 border-amber-200',
    normal: 'bg-slate-100 text-[#172033] border-slate-200',
  };
  const labels = {
    critical: 'Critical',
    urgent: 'Urgent',
    normal: 'Normal',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
        styles[urgency] || styles.normal
      }`}
    >
      {labels[urgency] || 'Urgent'}
    </span>
  );
}

export function StatusBadge({ label, tone = 'neutral' }) {
  const tones = {
    red: 'bg-[#FDF2F3] text-[#D92332] border-red-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    navy: 'bg-[#172033] text-white border-[#172033]',
    neutral: 'bg-[#F6F7F9] text-slate-600 border-gray-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
        tones[tone] || tones.neutral
      }`}
    >
      {label}
    </span>
  );
}

export function UnitDots({ arranged, required }) {
  return (
    <div className="flex items-center gap-1.5" title={`${arranged} of ${required} units arranged`}>
      <div className="flex items-center gap-1">
        {Array.from({ length: required }, (_, i) => (
          <span
            key={i}
            className={`w-2.5 h-2.5 rounded-full ${
              i < arranged ? 'bg-emerald-600' : 'bg-gray-200 border border-gray-300'
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-bold text-[#172033] tabular-nums">
        {arranged}/{required} units
      </span>
    </div>
  );
}

export function DemoBanner({ title, text }) {
  return (
    <div className="rounded-xl bg-[#F6F7F9] border-l-4 border-l-amber-500 border border-gray-200 px-4 py-2.5 flex items-start gap-2.5 text-xs text-slate-700">
      <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <strong className="text-[#172033]">{title}:</strong> {text}
      </div>
    </div>
  );
}

export function ToastNotification({ toast, onClose }) {
  if (!toast) return null;
  const icon =
    toast.tone === 'success' ? (
      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
    ) : toast.tone === 'error' ? (
      <AlertTriangle className="w-5 h-5 text-[#D92332] shrink-0" />
    ) : (
      <Info className="w-5 h-5 text-[#172033] shrink-0" />
    );

  return (
    <div className="fixed bottom-20 md:bottom-6 right-5 z-50 max-w-sm bg-[#172033] text-white rounded-2xl shadow-2xl p-4 flex items-start gap-3">
      {icon}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold">{toast.title}</p>
        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>
      </div>
      <button onClick={onClose} className="text-slate-400 hover:text-white p-0.5">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function SkeletonCard({ rows = 3 }) {
  return (
    <div
      className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 animate-pulse"
      aria-busy="true"
      aria-label="Loading content"
    >
      <div className="h-4 w-1/3 rounded bg-slate-200" />
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={`h-3 rounded bg-slate-100 ${i === rows - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </div>
  );
}
