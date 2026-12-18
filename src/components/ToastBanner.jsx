import React from 'react';
import { AlertTriangle, CheckCircle2, Radio, X } from 'lucide-react';

export default function ToastBanner({ toast, onDismiss }) {
  if (!toast) return null;

  const palette =
    toast.type === 'error'
      ? 'bg-rose-50 text-rose-600 border-rose-200'
      : toast.type === 'success'
      ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
      : 'bg-sky-50 text-sky-600 border-sky-200';

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm bg-white border border-slate-200 rounded-2xl p-4 shadow-xl flex items-start gap-3">
      <div className={`p-2 rounded-xl border ${palette}`}>
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-5 h-5" />
        ) : toast.type === 'error' ? (
          <AlertTriangle className="w-5 h-5" />
        ) : (
          <Radio className="w-5 h-5 animate-pulse" />
        )}
      </div>
      <div className="flex-1">
        <h4 className="text-sm font-extrabold text-slate-900">{toast.title}</h4>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
          {toast.subtitle}
        </p>
      </div>
      <button
        onClick={onDismiss}
        className="text-slate-400 hover:text-slate-700 p-1"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
