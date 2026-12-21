import React, { useState } from 'react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { StatusBadge } from '../ui/BloodLinkUi';

export function DonationVerificationView() {
  const {
    currentUser,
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
    donations.find(
      (d) =>
        d.status === 'Donation Completed' &&
        (d.requesterId === currentUser.id || currentUser.activeRole === 'admin')
    ) ||
    donations.find((d) => d.id === selectedDonationId) ||
    donations[0];

  const existing = verifications.find((v) => v.donationId === targetDonation?.id);
  const canVerify =
    targetDonation &&
    (currentUser.activeRole === 'admin' ||
      (targetDonation.requesterId === currentUser.id &&
        targetDonation.donorId !== currentUser.id));

  const [verifierName, setVerifierName] = useState(
    existing?.authorizedVerifier && !existing.authorizedVerifier.startsWith('Pending')
      ? existing.authorizedVerifier
      : currentUser.fullName || ''
  );
  const [referenceId, setReferenceId] = useState(
    existing?.donationReference || ''
  );
  const [notes, setNotes] = useState(
    existing?.notes || ''
  );

  if (!targetDonation) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Donations Pending Verification</h1>
        <p className="text-xs text-slate-500">
          Once a donor marks a donation completed, it appears here for authorization.
        </p>
        <button
          onClick={() => navigate('home')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto border border-gray-200 rounded-3xl bg-white p-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-xl font-extrabold text-[#172033]">
            Donation Verification
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {targetDonation.donorName} ({targetDonation.donorBloodGroup}) ·{' '}
            {targetDonation.hospitalName}
          </p>
        </div>
        <StatusBadge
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
          Verification Notes (Patient medical details remain hidden)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
        />
      </div>

      {!canVerify && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
          Only the blood request creator or an authorized administrator can verify donation completion and issue a certificate.
        </div>
      )}

      <div className="flex flex-wrap gap-2.5 pt-2">
        {[
          { state: 'Approved', label: 'Approve & Issue Certificate', cls: 'bg-emerald-600 text-white' },
          { state: 'Requires additional information', label: 'Requires additional info', cls: 'bg-amber-500 text-white' },
          { state: 'Rejected', label: 'Reject', cls: 'bg-[#D92332] text-white' },
        ].map((btn) => (
          <button
            key={btn.state}
            type="button"
            disabled={!canVerify}
            onClick={async () => {
              await verifyDonation(
                targetDonation.id,
                btn.state,
                verifierName,
                referenceId,
                notes
              );
              if (btn.state === 'Approved') navigate('certificate-preview');
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold disabled:opacity-50 ${btn.cls}`}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
}
