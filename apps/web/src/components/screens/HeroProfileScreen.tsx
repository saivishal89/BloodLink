'use client';

import React from 'react';
import { Award } from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { AchievementBadge } from '@/types/bloodlink';
import { Card, DemoModeBanner, StatusPill } from '@/components/ui/Primitives';

export function HeroProfileScreen() {
  const { currentUser, donations, certificates, navigate } = useBloodLink();

  const verifiedDonations = donations.filter(
    (d) => d.donorId === currentUser.id && d.verificationState === 'Approved'
  );
  const myCerts = certificates.filter((c) => c.donorId === currentUser.id);
  const verifiedCount = verifiedDonations.length;

  const achievements: AchievementBadge[] = [
    {
      id: 'ach_1',
      title: 'First Donation',
      description: 'Complete 1 hospital-verified blood donation.',
      requiredVerifiedDonations: 1,
      unlocked: verifiedCount >= 1,
    },
    {
      id: 'ach_2',
      title: 'Life Saver',
      description: 'Complete 3 verified donations.',
      requiredVerifiedDonations: 3,
      unlocked: verifiedCount >= 3,
    },
    {
      id: 'ach_3',
      title: 'Community Hero',
      description: 'Complete 5 verified donations.',
      requiredVerifiedDonations: 5,
      unlocked: verifiedCount >= 5,
    },
    {
      id: 'ach_4',
      title: 'Regular Donor',
      description: 'Complete 10 verified donations.',
      requiredVerifiedDonations: 10,
      unlocked: verifiedCount >= 10,
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#D92332] text-white flex items-center justify-center text-xl font-extrabold">
            {currentUser.avatarInitials}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#172033]">
              {currentUser.fullName} — Hero Profile
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Verified Donations: <strong>{verifiedCount}</strong> · Community
              Impact: <strong>Up to {verifiedCount * 3} lives supported</strong>
            </p>
          </div>
        </div>
        <StatusPill label={`Blood Group: ${currentUser.bloodGroup}`} tone="red" />
      </Card>

      <DemoModeBanner
        title="Verified-Only Rewards"
        description="Achievements and certificates are unlocked strictly for verified completed donations—never for merely accepting a request."
      />

      <Card className="p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
          <Award className="w-5 h-5 text-[#D92332]" />
          Hero Achievements
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {achievements.map((b) => (
            <div
              key={b.id}
              className={`p-4 rounded-2xl border ${
                b.unlocked
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-[#F6F7F9] border-gray-200 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <Award
                  className={`w-5 h-5 ${
                    b.unlocked ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <StatusPill
                  label={b.unlocked ? 'Unlocked' : `${b.requiredVerifiedDonations} Needed`}
                  tone={b.unlocked ? 'green' : 'neutral'}
                />
              </div>
              <h3 className="text-sm font-bold text-[#172033] mt-2">{b.title}</h3>
              <p className="text-[11px] text-slate-600 mt-0.5">{b.description}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            Verified Donation History
          </h2>
          {verifiedDonations.length === 0 ? (
            <p className="text-xs text-slate-500">No verified donations yet.</p>
          ) : (
            verifiedDonations.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-[#172033]">{d.hospitalName}</p>
                  <p className="text-slate-500">
                    {d.donorBloodGroup} · Verified {d.verifiedAt?.slice(0, 10)}
                  </p>
                </div>
                <StatusPill label="Verified" tone="green" />
              </div>
            ))
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">
            Digital Certificates
          </h2>
          {myCerts.map((cert) => (
            <div
              key={cert.id}
              className="p-3.5 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold text-[#172033]">{cert.certificateNumber}</p>
                <p className="text-slate-500">
                  {cert.hospitalName} · {cert.donationDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    navigate('certificate-preview', { certId: cert.id })
                  }
                  className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold text-[#172033]"
                >
                  Preview
                </button>
                <button
                  onClick={() =>
                    navigate('certificate-download', { certId: cert.id })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#D92332] text-white font-bold"
                >
                  PDF
                </button>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
