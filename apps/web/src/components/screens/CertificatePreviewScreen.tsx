'use client';

import React from 'react';
import { Download, Droplet, ShieldCheck } from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { Card } from '@/components/ui/Primitives';

export function CertificatePreviewScreen() {
  const { certificates, selectedCertificateId, navigate } = useBloodLink();
  const cert =
    certificates.find((c) => c.id === selectedCertificateId) || certificates[0];

  if (!cert) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-bold text-[#172033]">
          No verified certificates issued yet.
        </p>
      </Card>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Certificate Preview
        </h1>
        <button
          onClick={() => navigate('certificate-download', { certId: cert.id })}
          className="px-4 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" />
          Go to Certificate Download
        </button>
      </div>

      <div className="bg-white border-4 border-[#D92332] rounded-3xl p-4 sm:p-6 shadow-lg">
        <div className="border-2 border-[#172033] rounded-2xl p-6 sm:p-10 text-center space-y-5">
          <div className="flex items-center justify-center gap-2 text-[#D92332]">
            <Droplet className="w-6 h-6 fill-[#D92332]" />
            <span className="text-xl font-extrabold tracking-widest">
              BLOODLINK
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033] tracking-tight">
              CERTIFICATE OF APPRECIATION
            </h2>
            <p className="text-xs font-extrabold tracking-widest text-[#D92332] mt-1">
              REAL HERO - LIFE SAVER
            </p>
          </div>

          <p className="text-xs text-slate-600 italic">
            This certificate is presented to
          </p>

          <p className="text-3xl font-extrabold text-[#172033] border-b-2 border-gray-200 pb-3 max-w-md mx-auto">
            {cert.donorName}
          </p>

          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            For completing a verified voluntary blood donation and helping
            support a life-saving effort.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left bg-[#F6F7F9] border border-gray-200 rounded-2xl p-4 text-xs max-w-xl mx-auto">
            <div>
              <span className="text-slate-500 block">Donor Name</span>
              <strong className="text-[#172033]">{cert.donorName}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Blood Group</span>
              <strong className="text-[#D92332]">{cert.bloodGroup}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Donation Date</span>
              <strong className="text-[#172033]">{cert.donationDate}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Certificate ID</span>
              <strong className="text-[#172033]">{cert.certificateNumber}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Verification Status</span>
              <strong className="text-emerald-700 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {cert.verificationStatus}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Verified Hospital</span>
              <strong className="text-[#172033]">{cert.hospitalName}</strong>
            </div>
          </div>

          <p className="text-xs font-extrabold text-[#172033] tracking-wide pt-2">
            Every Drop Counts. Every Life Matters.
          </p>
        </div>
      </div>
    </div>
  );
}
