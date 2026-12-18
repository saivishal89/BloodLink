'use client';

import React, { useState } from 'react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { VerificationState } from '@/types/bloodlink';
import { Card, StatusPill } from '@/components/ui/Primitives';

export function DonationVerificationScreen() {
  const {
    donations,
    verifications,
    selectedDonationId,
    verifyDonation,
    navigate,
  } = useBloodLink();

  const targetDonation =
    donations.find(
      (d) => d.id === selectedDonationId && d.status === 'Donation Completed'
    ) ||
    donations.find((d) => d.status === 'Donation Completed') ||
    donations[0];

  const existingVer = verifications.find(
    (v) => v.donationId === targetDonation?.id
  );

  const [verifierName, setVerifierName] = useState(
    existingVer?.authorizedVerifier || 'Dr. Meera Nair (Blood Bank Officer)'
  );
  const [referenceId, setReferenceId] = useState(
    existingVer?.donationReference || 'APL-BB-8842'
  );
  const [notes, setNotes] = useState(
    existingVer?.notes || 'Confirmed 350ml whole blood collection.'
  );

  if (!targetDonation) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Donation Verification
        </h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Only verified donations update official history and issue Hero
          certificates. Patient medical records stay private.
        </p>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200">
          <div>
            <p className="text-xs font-bold text-slate-500">
              Donation Reference: {targetDonation.id}
            </p>
            <h2 className="text-lg font-extrabold text-[#172033]">
              {targetDonation.donorName} ({targetDonation.donorBloodGroup}) ·{' '}
              {targetDonation.hospitalName}
            </h2>
          </div>
          <StatusPill
            label={targetDonation.verificationState}
            tone={
              targetDonation.verificationState === 'Approved'
                ? 'green'
                : targetDonation.verificationState === 'Rejected'
                ? 'red'
                : 'amber'
            }
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Donation Reference ID *
            </label>
            <input
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Authorized Verifier *
            </label>
            <input
              type="text"
              value={verifierName}
              onChange={(e) => setVerifierName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Verification Notes
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {(
            [
              { state: 'Approved', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
              {
                state: 'Requires additional information',
                cls: 'bg-amber-500 hover:bg-amber-600 text-white',
              },
              { state: 'Rejected', cls: 'bg-[#D92332] hover:bg-[#B91C28] text-white' },
            ] as { state: VerificationState; cls: string }[]
          ).map((btn) => (
            <button
              key={btn.state}
              type="button"
              onClick={() => {
                verifyDonation(
                  targetDonation.id,
                  btn.state,
                  verifierName,
                  referenceId,
                  notes
                );
                if (btn.state === 'Approved') {
                  navigate('certificate-preview');
                }
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold ${btn.cls}`}
            >
              {btn.state === 'Approved' ? 'Approve & Issue Certificate' : btn.state}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
