import React from 'react';
import {
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Droplet,
  FileCheck2,
  Printer,
  Share2,
  ShieldCheck,
  User,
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
          {verifiedDonations.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No verified donations yet. Completed and verified donations will appear here.
            </p>
          ) : (
            verifiedDonations.map((d) => (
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
            ))
          )}
        </div>

        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            Hero Certificates
          </h2>
          {myCerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No certificates issued yet. Certificates are generated after verified donation completion.
            </p>
          ) : (
            myCerts.map((cert) => (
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function BloodLinkCertificateTemplate({ cert }) {
  const donorName = cert?.donorName || 'Donor Name';
  const bloodGroup = cert?.bloodGroup || '—';
  const donationDate = cert?.donationDate || '—';
  const certId = cert?.certificateNumber || '—';
  const status = cert?.verificationStatus || 'Verified';
  const hospital = cert?.hospitalName || '—';

  return (
    <div
      className="bloodlink-cert-print-target relative w-full overflow-hidden rounded-2xl border-2 border-[#C8102E] shadow-xl select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FFF9F8 58%, #FCEEEF 100%)',
      }}
    >
      {/* Top-Left Crimson Silk Waves */}
      <svg
        viewBox="0 0 380 200"
        className="pointer-events-none absolute top-0 left-0 w-[34%] max-w-[260px] h-auto z-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tlWaveDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6E0714" />
            <stop offset="55%" stopColor="#B80D24" />
            <stop offset="100%" stopColor="#E62238" />
          </linearGradient>
          <linearGradient id="tlWaveBright" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C8102E" />
            <stop offset="50%" stopColor="#F0485A" />
            <stop offset="100%" stopColor="#9E0B1A" />
          </linearGradient>
        </defs>
        <path
          d="M0,0 L340,0 C250,42 150,76 80,148 C40,188 15,196 0,200 Z"
          fill="url(#tlWaveDark)"
        />
        <path
          d="M0,26 C85,55 142,20 225,0 L285,0 C190,48 118,86 0,136 Z"
          fill="url(#tlWaveBright)"
          opacity="0.88"
        />
        <path
          d="M0,98 C82,66 156,36 270,0"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeOpacity="0.65"
        />
      </svg>

      {/* Bottom-Right Crimson Silk Waves */}
      <svg
        viewBox="0 0 420 210"
        className="pointer-events-none absolute bottom-0 right-0 w-[38%] max-w-[300px] h-auto z-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="brWaveDark" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8A0A1A" />
            <stop offset="55%" stopColor="#C8102E" />
            <stop offset="100%" stopColor="#F24B5C" />
          </linearGradient>
        </defs>
        <path
          d="M0,210 C115,192 205,152 292,76 C338,36 378,12 420,0 L420,210 Z"
          fill="url(#brWaveDark)"
        />
        <path
          d="M72,210 C192,166 286,120 420,56 L420,96 C305,148 212,188 128,210 Z"
          fill="#6E0714"
          opacity="0.55"
        />
        <path
          d="M42,210 C166,162 276,108 420,30"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeOpacity="0.6"
        />
      </svg>

      {/* Subtle Medical Plus Watermarks */}
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute left-[4%] bottom-[22%] text-[#F4D9DC] font-black text-4xl leading-none"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute left-[7%] bottom-[16%] text-[#F4D9DC] font-black text-2xl leading-none"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute right-[4%] top-[27%] text-[#F4D9DC] font-black text-4xl leading-none"
      >
        +
      </span>

      {/* Top-Left Vertical Ribbon + Gold BLOODLINK HERO Seal */}
      <div className="pointer-events-none hidden sm:flex flex-col items-center absolute left-[4%] top-0 z-20">
        <div
          className="w-11 h-24 md:h-28 shadow-md"
          style={{
            background: 'linear-gradient(90deg, #7A0716 0%, #C8102E 50%, #7A0716 100%)',
          }}
        />
        <svg
          viewBox="0 0 180 215"
          className="w-24 md:w-28 h-auto -mt-8 drop-shadow-lg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F9DF8B" />
              <stop offset="45%" stopColor="#D4A242" />
              <stop offset="100%" stopColor="#8F6315" />
            </linearGradient>
            <linearGradient id="ribbonTail" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D92332" />
              <stop offset="100%" stopColor="#7A0716" />
            </linearGradient>
          </defs>
          {/* Ribbon Tails */}
          <path d="M56,125 L34,205 L64,186 L86,210 L96,132 Z" fill="url(#ribbonTail)" />
          <path d="M124,125 L146,205 L116,186 L94,210 L84,132 Z" fill="url(#ribbonTail)" />
          {/* Scalloped Gold Outer Seal */}
          <circle cx="90" cy="88" r="68" fill="url(#goldRing)" stroke="#8F6315" strokeWidth="2.5" strokeDasharray="8 4" />
          <circle cx="90" cy="88" r="59" fill="url(#goldRing)" />
          <circle cx="90" cy="88" r="52" fill="#0F1B2D" stroke="#F9DF8B" strokeWidth="2" />
          {/* Laurel Dots */}
          <path
            d="M52,110 C43,92 45,68 58,56 M128,110 C137,92 135,68 122,56"
            fill="none"
            stroke="#F2C864"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="2 7"
          />
          {/* Red Blood Drop + White Cross */}
          <path
            d="M90,42 C90,42 74,62 74,73 C74,82 81,89 90,89 C99,89 106,82 106,73 C106,62 90,42 90,42 Z"
            fill="#E01A2B"
            stroke="#F9DF8B"
            strokeWidth="1.2"
          />
          <rect x="87" y="64" width="6" height="16" rx="1.5" fill="#FFFFFF" />
          <rect x="82" y="69" width="16" height="6" rx="1.5" fill="#FFFFFF" />
          {/* Seal Text */}
          <text
            x="90"
            y="102"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.5"
            fontWeight="800"
            letterSpacing="0.8"
            fontFamily="Inter, sans-serif"
          >
            BLOODLINK
          </text>
          <text
            x="90"
            y="116"
            textAnchor="middle"
            fill="#F9DF8B"
            fontSize="12.5"
            fontWeight="900"
            letterSpacing="1.2"
            fontFamily="Inter, sans-serif"
          >
            HERO
          </text>
          <text x="90" y="129" textAnchor="middle" fill="#F9DF8B" fontSize="9.5">
            ★ ★ ★
          </text>
        </svg>
      </div>

      {/* Right Side Hand + Glossy Crimson Drop */}
      <svg
        viewBox="0 0 180 220"
        className="pointer-events-none hidden md:block absolute right-[2%] bottom-[26%] w-28 lg:w-32 h-auto z-10 opacity-95"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="certDrop3d" cx="35%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FF6B78" />
            <stop offset="45%" stopColor="#D91B2C" />
            <stop offset="100%" stopColor="#850816" />
          </radialGradient>
        </defs>
        <circle cx="96" cy="86" r="56" fill="none" stroke="#F4D2D6" strokeWidth="1.5" />
        <path
          d="M96,22 C96,22 58,74 58,104 C58,125 75,142 96,142 C117,142 134,125 134,104 C134,74 96,22 96,22 Z"
          fill="url(#certDrop3d)"
        />
        <ellipse cx="82" cy="96" rx="7" ry="16" transform="rotate(-14 82 96)" fill="#FFFFFF" opacity="0.38" />
        {/* Gentle Cradling Hand */}
        <path
          d="M28,150 C36,148 56,166 76,170 C90,173 108,168 122,160 C138,151 154,145 162,150 C166,153 160,162 146,170 C130,179 116,188 94,191 C68,194 48,180 34,166 C26,158 24,151 28,150 Z"
          fill="#E87D86"
          opacity="0.88"
        />
        <path
          d="M44,174 C60,188 86,196 116,188 C134,183 148,174 158,166 C164,162 170,167 164,174 C150,192 126,204 94,205 C68,206 46,194 34,180 Z"
          fill="#F2A4AA"
          opacity="0.72"
        />
      </svg>

      {/* Main Content Area */}
      <div className="relative z-10 px-5 sm:px-10 md:px-14 pt-6 sm:pt-8 pb-6 sm:pb-8 flex flex-col items-center text-center">
        {/* Top Brand + Quote Row */}
        <div className="w-full flex flex-col sm:flex-row items-center justify-center relative mb-4 sm:mb-5">
          <div className="flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="BloodLink"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain"
            />
            <div className="text-left">
              <div className="text-3xl sm:text-4xl font-black tracking-tight leading-none">
                <span className="text-[#0F1B2D]">Blood</span>
                <span className="text-[#C8102E]">Link</span>
              </div>
              <p className="text-[11px] sm:text-xs font-semibold text-[#0F1B2D] tracking-wide mt-1">
                Connecting Donors. Saving Lives.
              </p>
            </div>
          </div>

          {/* Top-Right Quote + Heart Flourish */}
          <div className="hidden md:flex flex-col items-end absolute right-0 top-0 text-right">
            <p className="text-[11px] lg:text-xs italic font-semibold text-[#0F1B2D] leading-snug">
              Because someone,
              <br />
              somewhere needs you...
            </p>
            <svg viewBox="0 0 120 26" className="w-24 h-6 -mt-1" aria-hidden="true">
              <path
                d="M2,22 C35,24 68,8 92,15 C106,19 102,4 111,4 C118,4 116,13 108,20 C102,13 99,7 104,4"
                fill="none"
                stroke="#C8102E"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Certificate Title */}
        <h2 className="text-2xl sm:text-4xl md:text-[42px] font-black tracking-wide leading-tight mt-1">
          <span className="text-[#0F1B2D]">CERTIFICATE </span>
          <span className="text-[#0F1B2D] font-bold text-xl sm:text-3xl">OF </span>
          <span className="text-[#C8102E]">APPRECIATION</span>
        </h2>

        {/* Crimson Pill Subtitle */}
        <div className="flex items-center justify-center gap-3 w-full max-w-lg my-3">
          <span className="h-[2px] flex-1 bg-gradient-to-r from-transparent to-[#C8102E]" />
          <span
            className="px-5 sm:px-7 py-1.5 rounded-full text-white text-[11px] sm:text-xs font-extrabold tracking-[0.2em] shadow-sm whitespace-nowrap"
            style={{
              background: 'linear-gradient(90deg, #9E0B1A 0%, #D92332 50%, #9E0B1A 100%)',
            }}
          >
            REAL HERO - LIFE SAVER
          </span>
          <span className="h-[2px] flex-1 bg-gradient-to-l from-transparent to-[#C8102E]" />
        </div>

        <p className="text-sm sm:text-base font-medium text-[#0F1B2D] mt-2">
          This certificate is presented to
        </p>

        {/* Dynamic Script Donor Name */}
        <div className="w-full max-w-xl my-1 sm:my-2">
          <p className="font-script-cert text-5xl sm:text-6xl md:text-[66px] text-[#0F1B2D] leading-tight px-2 break-words">
            {donorName}
          </p>
          <div className="h-[2px] w-[78%] mx-auto bg-gradient-to-r from-transparent via-[#C8102E]/80 to-transparent mt-1" />
        </div>

        {/* Description */}
        <p className="text-xs sm:text-sm md:text-[15px] text-[#0F1B2D] max-w-lg leading-relaxed mt-2">
          For completing a verified voluntary{' '}
          <strong className="text-[#C8102E] font-extrabold">blood donation</strong> and helping
          support a{' '}
          <strong className="text-[#C8102E] font-extrabold">life-saving</strong> effort.
        </p>

        {/* 6-Cell Rounded Details Grid */}
        <div className="w-full max-w-2xl mt-5 sm:mt-6 rounded-2xl border border-[#C8102E]/70 bg-white/85 backdrop-blur-[2px] overflow-hidden shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#C8102E]/35">
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <User className="w-4 h-4 text-[#0F1B2D] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Donor Name</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800 break-words">
                  {donorName}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <Droplet className="w-4 h-4 text-[#C8102E] fill-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Blood Group</span>
                <span className="text-xs sm:text-sm font-extrabold text-[#C8102E]">
                  {bloodGroup}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <Calendar className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Donation Date</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800 tabular-nums">
                  {donationDate}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-[#C8102E]/35 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#C8102E]/35">
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <CreditCard className="w-4 h-4 text-[#0F1B2D] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Certificate ID</span>
                <span className="text-xs sm:text-[13px] font-bold text-slate-800 tabular-nums break-all">
                  {certId}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <ShieldCheck className="w-4 h-4 text-[#0F1B2D] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Status</span>
                <span className="mt-0.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-[11px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  {status}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 flex items-start gap-2.5 text-left">
              <Building2 className="w-4 h-4 text-[#0F1B2D] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#0F1B2D] block">Hospital</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-800 break-words">
                  {hospital}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Heartbeat ECG Divider */}
        <svg
          viewBox="0 0 600 44"
          className="w-full max-w-xl h-8 mt-4 sm:mt-5"
          aria-hidden="true"
        >
          <path
            d="M10,24 L202,24 L212,24 L219,12 L226,34 L234,6 L242,38 L249,24 L268,24"
            fill="none"
            stroke="#C8102E"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M300,36 C300,36 280,22 280,12 C280,6 285,2 291,2 C295,2 298,5 300,8 C302,5 305,2 309,2 C315,2 320,6 320,12 C320,22 300,36 300,36 Z"
            fill="#FFFFFF"
            stroke="#C8102E"
            strokeWidth="2.5"
          />
          <path
            d="M332,24 L351,24 L358,12 L365,34 L373,6 L381,38 L388,24 L398,24 L590,24"
            fill="none"
            stroke="#C8102E"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Bottom Tagline */}
        <div className="flex items-center justify-center gap-3 w-full max-w-md mt-1">
          <span className="h-[1.5px] w-10 sm:w-14 bg-[#C8102E]/70" />
          <p className="text-[10px] sm:text-xs font-extrabold tracking-[0.18em] text-[#0F1B2D] whitespace-nowrap">
            EVERY DROP COUNTS. EVERY LIFE MATTERS.
          </p>
          <span className="h-[1.5px] w-10 sm:w-14 bg-[#C8102E]/70" />
        </div>
      </div>
    </div>
  );
}

export function CertificatePreviewView() {
  const { certificates, selectedCertificateId, navigate, showToast } = useBloodLink();
  const cert =
    certificates.find((c) => c.id === selectedCertificateId) || certificates[0];

  if (!cert) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Certificate Yet</h1>
        <p className="text-xs text-slate-500">
          Certificates are issued dynamically once a completed donation is verified.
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
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Digital Hero Certificate
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically filled with verified donor details.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-[#172033] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button
            type="button"
            onClick={() => {
              downloadCertificatePdf(cert);
              showToast(
                'PDF Downloaded',
                `${cert.certificateNumber}-BloodLink-Certificate.pdf saved.`,
                'success'
              );
            }}
            className="px-4 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
        </div>
      </div>

      <BloodLinkCertificateTemplate cert={cert} />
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
            if (cert.downloadUrl) {
              window.open(cert.downloadUrl, '_blank', 'noopener,noreferrer');
            } else {
              downloadCertificatePdf(cert);
            }
            showToast(
              'PDF Downloaded',
              `${cert.certificateNumber}-BloodLink-Certificate.pdf ready.`,
              'success'
            );
          }}
          className="px-5 py-3 rounded-xl bg-[#D92332] text-white text-xs font-bold inline-flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
        <button
          onClick={async () => {
            const shareText = `BloodLink Verified Donation Certificate (${cert.certificateNumber}) — ${cert.donorName} (${cert.bloodGroup}) at ${cert.hospitalName} on ${cert.donationDate}.`;
            if (navigator.share) {
              try {
                await navigator.share({
                  title: 'BloodLink Hero Certificate',
                  text: shareText,
                  ...(cert.downloadUrl ? { url: cert.downloadUrl } : {}),
                });
                return;
              } catch {
                // fall back to clipboard copy
              }
            }
            try {
              await navigator.clipboard?.writeText(
                cert.downloadUrl ? `${shareText} ${cert.downloadUrl}` : shareText
              );
              showToast('Certificate Details Copied', `Copied details for ${cert.certificateNumber}.`, 'info');
            } catch {
              showToast('Share Unavailable', shareText, 'info');
            }
          }}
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
