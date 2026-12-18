import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { UrgencyLevel } from '@/types/bloodlink';

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-gray-200 rounded-2xl shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  const map: Record<UrgencyLevel, string> = {
    critical: 'bg-red-50 text-[#D92332] border-red-200',
    urgent: 'bg-amber-50 text-amber-800 border-amber-200',
    normal: 'bg-slate-100 text-[#172033] border-slate-200',
  };
  const label: Record<UrgencyLevel, string> = {
    critical: 'Critical Emergency',
    urgent: 'Urgent',
    normal: 'Normal',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${map[urgency]}`}
    >
      {label[urgency]}
    </span>
  );
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'red' | 'green' | 'amber' | 'navy' | 'neutral';
}) {
  const tones = {
    red: 'bg-red-50 text-[#D92332] border-red-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    navy: 'bg-[#172033] text-white border-[#172033]',
    neutral: 'bg-[#F6F7F9] text-slate-700 border-gray-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tones[tone]}`}
    >
      {label}
    </span>
  );
}

export function DemoModeBanner({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold">{title}: </span>
        <span className="text-amber-800">{description}</span>
      </div>
    </div>
  );
}

export function ToastAlert({
  toast,
  onClose,
}: {
  toast: { title: string; message: string; tone: 'success' | 'error' | 'info' } | null;
  onClose: () => void;
}) {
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
    <div className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm bg-white border border-gray-200 rounded-2xl shadow-xl p-4 flex items-start gap-3">
      {icon}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-[#172033]">{toast.title}</p>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.message}</p>
      </div>
      <button
        onClick={onClose}
        className="text-slate-400 hover:text-[#172033] p-0.5"
        aria-label="Close notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
