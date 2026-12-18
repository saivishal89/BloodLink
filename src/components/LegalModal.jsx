import React from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';

export function LegalModal({ activeDoc, onClose }) {
  if (!activeDoc) return null;

  const isPrivacy = activeDoc === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="bg-white rounded-3xl border border-gray-200 max-w-xl w-full p-6 sm:p-7 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-gray-200 pb-3">
          <div className="flex items-center gap-2">
            {isPrivacy ? (
              <ShieldCheck className="w-5 h-5 text-[#D92332]" />
            ) : (
              <FileText className="w-5 h-5 text-[#D92332]" />
            )}
            <h2 id="legal-modal-title" className="text-lg font-extrabold text-[#172033]">
              {isPrivacy ? 'Privacy Policy (DPDP Act 2023)' : 'Terms of Service & Medical Notice'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F6F7F9]"
            aria-label="Close legal dialog"
          >
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        {isPrivacy ? (
          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <p>
              <strong className="text-[#172033]">1. Purpose &amp; Consent:</strong> BloodLink
              collects contact details, blood group, and optional service zone solely to coordinate
              voluntary blood requests under explicit user consent.
            </p>
            <p>
              <strong className="text-[#172033]">2. Location Privacy:</strong> Live browser GPS
              is never activated without explicit permission, is scoped only to an accepted
              donation, and stops automatically on cancellation or completion.
            </p>
            <p>
              <strong className="text-[#172033]">3. Data Protection &amp; Masking:</strong> Public
              donor listings omit full phone numbers and street addresses. Donor Hero certificates
              never expose patient medical records.
            </p>
            <p>
              <strong className="text-[#172033]">4. Erasure Rights:</strong> Under the Digital
              Personal Data Protection (DPDP) Act, 2023, you may request account erasure at any
              time under Settings &amp; Privacy.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <p>
              <strong className="text-[#172033]">1. Coordination Platform Only:</strong> BloodLink
              coordinates voluntary blood requests and hospital referrals. It is not a blood bank,
              ambulance service, or medical diagnostic provider.
            </p>
            <p>
              <strong className="text-[#172033]">2. Clinical Eligibility:</strong> Donor registration
              or request acceptance does not verify medical eligibility. Licensed hospital or blood
              bank staff perform all clinical screening, cross-matching, and phlebotomy.
            </p>
            <p>
              <strong className="text-[#172033]">3. AI Scanner Review:</strong> OCR/AI extractions
              assist data entry and may contain errors; requesters must review and confirm every
              field before broadcasting.
            </p>
            <p>
              <strong className="text-[#172033]">4. Verification &amp; Conduct:</strong> Fraudulent
              requests or misuse may be suspended. Digital Hero certificates are issued only after
              authorized donation verification.
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
