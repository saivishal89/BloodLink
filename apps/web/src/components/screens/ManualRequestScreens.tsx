'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { BLOOD_GROUPS } from '@/lib/compatibility';
import { HYDERABAD_HOSPITAL_PRESETS } from '@/data/mockData';
import { hasGoogleMapsKey } from '@/lib/geo';
import { BloodGroup, UrgencyLevel } from '@/types/bloodlink';
import {
  Card,
  DemoModeBanner,
  StatusPill,
  UrgencyBadge,
} from '@/components/ui/Primitives';

export function ManualBloodRequestScreen() {
  const { draftRequest, setDraftRequest, navigate } = useBloodLink();
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);

  const selectHospitalPin = (idx: number) => {
    setSelectedPresetIdx(idx);
    const h = HYDERABAD_HOSPITAL_PRESETS[idx];
    if (!h) return;
    setDraftRequest((prev) => ({
      ...prev,
      hospitalName: h.name,
      hospitalAddress: h.address,
      city: h.city,
      lat: h.lat,
      lng: h.lng,
      sourceType: 'manual',
    }));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Create Blood Request
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Complete the details below and review your request preview before
            broadcasting.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('ai-scanner')}
          className="px-3.5 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Use AI Screenshot Scanner
        </button>
      </div>

      <Card className="p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDraftRequest((prev) => ({ ...prev, sourceType: 'manual' }));
            navigate('request-preview');
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Patient Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Rahul Sharma"
                value={draftRequest.patientName}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, patientName: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Blood Group *
              </label>
              <select
                value={draftRequest.bloodGroup}
                onChange={(e) =>
                  setDraftRequest({
                    ...draftRequest,
                    bloodGroup: e.target.value as BloodGroup,
                  })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm font-bold"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Units Required *
              </label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={draftRequest.unitsRequired}
                onChange={(e) =>
                  setDraftRequest({
                    ...draftRequest,
                    unitsRequired: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Emergency Level *
              </label>
              <select
                value={draftRequest.urgency}
                onChange={(e) =>
                  setDraftRequest({
                    ...draftRequest,
                    urgency: e.target.value as UrgencyLevel,
                  })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              >
                <option value="critical">Critical</option>
                <option value="urgent">Urgent</option>
                <option value="normal">Normal</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Required Date *
              </label>
              <input
                type="date"
                required
                value={draftRequest.requiredDate}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, requiredDate: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Required Time *
              </label>
              <input
                type="time"
                required
                value={draftRequest.requiredTime}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, requiredTime: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Interactive Hospital Map Selector */}
          <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#D92332]" />
                Select Hospital Location on Map
              </span>
              <StatusPill
                label={
                  hasGoogleMapsKey()
                    ? 'Google Maps Connected'
                    : 'Demo Interactive Map Picker'
                }
                tone={hasGoogleMapsKey() ? 'green' : 'amber'}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {HYDERABAD_HOSPITAL_PRESETS.map((hosp, idx) => (
                <button
                  key={hosp.name}
                  type="button"
                  onClick={() => selectHospitalPin(idx)}
                  className={`p-2.5 rounded-xl border text-left text-xs transition-colors ${
                    selectedPresetIdx === idx
                      ? 'bg-white border-[#D92332] ring-1 ring-[#D92332]'
                      : 'bg-white/70 border-gray-200 hover:bg-white'
                  }`}
                >
                  <div className="font-bold text-[#172033]">{hosp.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {hosp.address} · ({hosp.lat.toFixed(3)}, {hosp.lng.toFixed(3)})
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Hospital Name *
                </label>
                <input
                  type="text"
                  required
                  value={draftRequest.hospitalName}
                  onChange={(e) =>
                    setDraftRequest({ ...draftRequest, hospitalName: e.target.value })
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Hospital Address *
                </label>
                <input
                  type="text"
                  required
                  value={draftRequest.hospitalAddress}
                  onChange={(e) =>
                    setDraftRequest({
                      ...draftRequest,
                      hospitalAddress: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                value={draftRequest.contactName}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, contactName: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Contact Phone *
              </label>
              <input
                type="text"
                required
                value={draftRequest.contactNumber}
                onChange={(e) =>
                  setDraftRequest({
                    ...draftRequest,
                    contactNumber: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Medical Reason (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Surgery / Accident"
                value={draftRequest.reason}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, reason: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Additional Instructions (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Gate 2 Blood Bank Counter"
                value={draftRequest.additionalInstructions}
                onChange={(e) =>
                  setDraftRequest({
                    ...draftRequest,
                    additionalInstructions: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
          >
            Review Request Preview
          </button>
        </form>
      </Card>
    </div>
  );
}

export function RequestPreviewScreen() {
  const { draftRequest, publishDraftRequest, navigate } = useBloodLink();

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <button
        type="button"
        onClick={() =>
          navigate(
            draftRequest.sourceType === 'ai_scanner'
              ? 'ai-review'
              : 'manual-request'
          )
        }
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#172033]"
      >
        <ArrowLeft className="w-4 h-4" />
        Edit Details
      </button>

      <Card className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-200">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#D92332]">
              Confirm Before Publishing
            </p>
            <h1 className="text-xl font-extrabold text-[#172033] mt-1">
              BLOOD NEEDED – {draftRequest.urgency.toUpperCase()}
            </h1>
          </div>
          <UrgencyBadge urgency={draftRequest.urgency} />
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs bg-[#F6F7F9] p-4 rounded-2xl border border-gray-200">
          <div>
            <span className="text-slate-500">Blood Group</span>
            <p className="text-base font-extrabold text-[#D92332]">
              {draftRequest.bloodGroup}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Units Required</span>
            <p className="text-base font-extrabold text-[#172033]">
              {draftRequest.unitsRequired} Unit(s)
            </p>
          </div>
          <div>
            <span className="text-slate-500">Patient</span>
            <p className="font-bold text-[#172033]">
              {draftRequest.patientName || 'Patient'}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Required By</span>
            <p className="font-bold text-[#172033]">
              {draftRequest.requiredDate} {draftRequest.requiredTime}
            </p>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">Hospital</span>
            <p className="font-bold text-[#172033]">
              {draftRequest.hospitalName} — {draftRequest.hospitalAddress},{' '}
              {draftRequest.city}
            </p>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">Reason &amp; Instructions</span>
            <p className="text-slate-700">
              {draftRequest.reason || 'Urgent medical need'}{' '}
              {draftRequest.additionalInstructions
                ? `· ${draftRequest.additionalInstructions}`
                : ''}
            </p>
          </div>
        </div>

        <DemoModeBanner
          title="Broadcast Privacy Notice"
          description="Public donor alerts mask personal phone numbers until a donor accepts a unit slot."
        />

        <button
          type="button"
          onClick={() => {
            publishDraftRequest();
            navigate('request-published');
          }}
          className="w-full py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Radio className="w-4 h-4" />
          Confirm &amp; Broadcast to Compatible Donors
        </button>
      </Card>
    </div>
  );
}

export function RequestPublishedConfirmationScreen() {
  const { requests, selectedRequestId, navigate } = useBloodLink();
  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];

  return (
    <div className="max-w-xl mx-auto">
      <Card className="p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Blood Request Published
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            In-app notifications sent to{' '}
            <strong>{req?.notifiedDonorCount || 12}</strong> compatible donors
            in demo mode (external WhatsApp / SMS not connected).
          </p>
        </div>

        {req && (
          <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 text-xs space-y-1">
            <p className="font-extrabold text-[#172033]">
              {req.bloodGroup} · {req.unitsRequired} Unit(s) · {req.hospitalName}
            </p>
            <p className="text-slate-600">
              Units Arranged: {req.unitsArranged} / {req.unitsRequired}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => navigate('requester-tracking')}
            className="px-5 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-4 h-4" />
            Track Accepted Donors
          </button>
          <button
            onClick={() => navigate('active-requests')}
            className="px-5 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
          >
            View Active Requests
          </button>
        </div>
      </Card>
    </div>
  );
}
