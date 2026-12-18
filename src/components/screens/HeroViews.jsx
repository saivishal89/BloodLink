import React from 'react';
import {
  Award,
  Download,
  Droplet,
  FileCheck2,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { downloadCertificatePdf } from '../../utils/pdfCertificate';
import { DemoBanner, StatusBadge } from '../ui/BloodLinkUi';

export function HeroProfileView() {
  const { currentUser, donations, certificates, navigate } = useBloodLink();

  const verifiedDonations = donations.filter(
    (d) => d.donorId === currentUser.id && d.verificationState === 'Approved'
  );
  const myCerts = certificates.filter((c) => c.donorId === currentUser.id);
  const verifiedCount = verifiedDonations.length;

  const badges = [
    { title: 'First Donation', desc: '1 verified donation', req: 1 },
    { title: 'Life Saver', desc: '3 verified donations', req: 3 },
    { title: 'Community Hero', desc: '5 verified donations', req: 5 },
    { title: 'Regular Donor', desc: '10 verified donations', req: 10 },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#172033] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#D92332] flex items-center justify-center text-xl font-extrabold">
            {currentUser.avatarInitials}
          </div>
          <div>
            <h1 className="text-xl font-extrabold">
              {currentUser.fullName} - Hero Profile
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Verified Donations: <strong>{verifiedCount}</strong> | Community Impact:{' '}
              <strong>Up to {verifiedCount * 3} lives</strong>
            </p>
          </div>
        </div>
        <StatusBadge label={`Blood Group: ${currentUser.bloodGroup}`} tone="red" />
      </div>

      <DemoBanner
        title="Verified Donations Only"
        text="Achievements and PDF certificates are awarded strictly after authorized donation verification."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {badges.map((b) => {
          const unlocked = verifiedCount >= b.req;
          return (
            <div
              key={b.title}
              className={`p-5 rounded-2xl border ${
                unlocked
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-[#F6F7F9] border-gray-200 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <Award
                  className={`w-5 h-5 ${unlocked ? 'text-emerald-600' : 'text-slate-400'}`}
                />
                <StatusBadge
                  label={unlocked ? 'Unlocked' : `${b.req} Needed`}
                  tone={unlocked ? 'green' : 'neutral'}
                />
              </div>
              <h2 className="text-sm font-extrabold text-[#172033] mt-3">{b.title}</h2>
              <p className="text-xs text-slate-600 mt-0.5">{b.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            Verified Donation History
          </h2>
          {verifiedDonations.map((d) => (
            <div
              key={d.id}
              className="p-3.5 rounded-xl bg-[#F6F7F9] flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-bold text-[#172033]">{d.hospitalName}</p>
                <p className="text-slate-500">
                  {d.donorBloodGroup} · {d.verifiedAt?.slice(0, 10)}
                </p>
              </div>
              <StatusBadge label="Verified" tone="green" />
            </div>
          ))}
        </div>

        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            Hero Certificates
          </h2>
          {myCerts.map((cert) => (
            <div
              key={cert.id}
              className="p-3.5 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold text-[#172033]">{cert.certificateNumber}</p>
                <p className="text-slate-500">
                  {cert.hospitalName} · {cert.donationDate}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => navigate('certificate-preview', { certId: cert.id })}
                  className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold"
                >
                  Preview
                </button>
                <button
                  onClick={() => navigate('certificate-download', { certId: cert.id })}
                  className="px-3 py-1.5 rounded-lg bg-[#D92332] text-white font-bold"
                >
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CertificatePreviewView() {
  const { certificates, selectedCertificateId, navigate } = useBloodLink();
  const cert =
    certificates.find((c) => c.id === selectedCertificateId) || certificates[0];

  if (!cert) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Certificate Selected</h1>
        <p className="text-xs text-slate-500">
          Certificates are issued once a completed donation is verified.
        </p>
        <button
          onClick={() => navigate('hero-profile')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Back to Hero Profile
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Digital Hero Certificate
        </h1>
        <button
          onClick={() => navigate('certificate-download', { certId: cert.id })}
          className="px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
      </div>

      {/* Ivory & Crimson Certificate Frame */}
      <div className="bg-[#FFFDF8] border-4 border-[#D92332] rounded-3xl p-4 sm:p-6 shadow-lg">
        <div className="border-2 border-[#172033] rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="flex items-center justify-center gap-2 text-[#D92332]">
            <Droplet className="w-6 h-6 fill-[#D92332]" />
            <span className="text-xl font-black tracking-widest">BLOODLINK</span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033]">
              CERTIFICATE OF APPRECIATION
            </h2>
            <p className="text-xs font-extrabold tracking-widest text-[#D92332] mt-1">
              REAL HERO - LIFE SAVER
            </p>
          </div>

          <p className="text-xs text-slate-500 italic">This certificate is presented to</p>

          <p className="font-serif-cert text-3xl sm:text-4xl font-bold text-[#172033] border-b border-gray-300 pb-3 max-w-md mx-auto">
            {cert.donorName}
          </p>

          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
            For completing a verified voluntary blood donation and helping support a
            life-saving effort.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left bg-white border border-gray-200 rounded-2xl p-4 text-xs max-w-xl mx-auto">
            <div>
              <span className="text-slate-400 block">Donor Name</span>
              <strong className="text-[#172033]">{cert.donorName}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Blood Group</span>
              <strong className="text-[#D92332]">{cert.bloodGroup}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Donation Date</span>
              <strong className="text-[#172033]">{cert.donationDate}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Certificate ID</span>
              <strong className="text-[#172033]">{cert.certificateNumber}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">Status</span>
              <strong className="text-emerald-700 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {cert.verificationStatus}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block">Verified Hospital</span>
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

export function CertificateDownloadView() {
  const { certificates, selectedCertificateId, navigate, showToast } =
    useBloodLink();
  const cert =
    certificates.find((c) => c.id === selectedCertificateId) || certificates[0];

  if (!cert) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Certificate Selected</h1>
        <p className="text-xs text-slate-500">
          Certificates are issued once a completed donation is verified.
        </p>
        <button
          onClick={() => navigate('hero-profile')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Back to Hero Profile
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-5">
      <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
        <FileCheck2 className="w-8 h-8" />
      </div>
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Download Certificate PDF
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          {cert.certificateNumber} | {cert.hospitalName}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => {
            downloadCertificatePdf(cert);
            showToast(
              'PDF Downloaded',
              `${cert.certificateNumber}-BloodLink-Certificate.pdf saved.`,
              'success'
            );
          }}
          className="px-5 py-3 rounded-xl bg-[#D92332] text-white text-xs font-bold inline-flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
        <button
          onClick={() =>
            showToast('Share Link Copied', `Copied link for ${cert.certificateNumber}`, 'info')
          }
          className="px-4 py-3 rounded-xl border border-gray-200 bg-[#F6F7F9] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Share2 className="w-4 h-4" />
          Share
        </button>
      </div>
      <button
        onClick={() => navigate('certificate-preview', { certId: cert.id })}
        className="text-xs font-bold text-slate-500 hover:text-[#172033]"
      >
        Back to Preview
      </button>
    </div>
  );
}
