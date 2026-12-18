'use client';

import React from 'react';
import { Download, FileCheck2, Share2 } from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { downloadCertificatePdf } from '@/lib/pdfCertificate';
import { Card } from '@/components/ui/Primitives';

export function CertificateDownloadScreen() {
  const { certificates, selectedCertificateId, navigate, showToast } =
    useBloodLink();
  const cert =
    certificates.find((c) => c.id === selectedCertificateId) || certificates[0];

  if (!cert) return null;

  return (
    <div className="max-w-xl mx-auto">
      <Card className="p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
          <FileCheck2 className="w-8 h-8" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Download Hero Certificate PDF
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Certificate ID: <strong>{cert.certificateNumber}</strong> · Verified
            by {cert.hospitalName}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              downloadCertificatePdf(cert);
              showToast(
                'PDF Certificate Downloaded',
                `${cert.certificateNumber}-BloodLink-Certificate.pdf saved.`,
                'success'
              );
            }}
            className="px-5 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download PDF Certificate
          </button>

          <button
            type="button"
            onClick={() =>
              showToast(
                'Share Link Copied (Demo)',
                `Verification link for ${cert.certificateNumber} copied.`,
                'info'
              )
            }
            className="px-4 py-3 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold text-[#172033] inline-flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            Share Achievement
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('certificate-preview', { certId: cert.id })}
          className="text-xs font-bold text-slate-600 hover:text-[#172033]"
        >
          Back to Certificate Preview
        </button>
      </Card>
    </div>
  );
}
