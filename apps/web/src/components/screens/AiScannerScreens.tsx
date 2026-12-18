'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { BLOOD_GROUPS, isValidBloodGroup } from '@/lib/compatibility';
import { HYDERABAD_HOSPITAL_PRESETS } from '@/data/mockData';
import { AiExtractionResult, BloodGroup, UrgencyLevel } from '@/types/bloodlink';
import { Card, DemoModeBanner, StatusPill } from '@/components/ui/Primitives';

export function AiScannerUploadScreen() {
  const {
    navigate,
    setAiExtraction,
    uploadedScanPreview,
    setUploadedScanPreview,
    showToast,
  } = useBloodLink();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileSelected = (file: File) => {
    setErrorMsg('');
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('File exceeds 5 MB limit.');
      return;
    }
    setSelectedFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => setUploadedScanPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setUploadedScanPreview(null);
    }
  };

  const runExtraction = async (samplePreset?: string) => {
    setErrorMsg('');
    navigate('ai-loading');
    try {
      const body = new FormData();
      if (selectedFile && !samplePreset) {
        body.append('file', selectedFile);
      }
      if (samplePreset) {
        body.append('samplePreset', samplePreset);
      }

      const res = await fetch('/api/ai/scan-request', {
        method: 'POST',
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI extraction failed.');
      }
      setAiExtraction(data as AiExtractionResult);
      navigate('ai-review');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to scan image.';
      setErrorMsg(message);
      showToast('Extraction Failed', message, 'error');
      navigate('ai-scanner');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          AI Blood Request Scanner
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Upload an NSS WhatsApp screenshot, hospital slip photo, or document.
          BloodLink extracts fields for your review before broadcasting.
        </p>
      </div>

      <DemoModeBanner
        title="Groq Vision / OCR Pipeline"
        description="Calls /api/ai/scan-request on the server. When GROQ_API_KEY is unset, runs realistic Demo Extraction without inventing missing fields."
      />

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D92332] font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <Card className="p-6 space-y-5">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) handleFileSelected(dropped);
          }}
          className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
            dragActive
              ? 'border-[#D92332] bg-[#FDF2F3]'
              : 'border-gray-300 bg-[#F6F7F9]'
          }`}
        >
          <Upload className="w-8 h-8 text-[#D92332] mx-auto mb-3" />
          <p className="text-sm font-bold text-[#172033]">
            Drag &amp; drop a blood request screenshot, photo, or PDF
          </p>
          <p className="text-xs text-slate-500 mt-1">
            PNG, JPG, WEBP, or PDF up to 5 MB
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              Upload Screenshot / Document
            </button>

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-[#172033] hover:bg-[#25324D] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              Capture with Camera
            </button>

            <button
              type="button"
              onClick={() => navigate('manual-request')}
              className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 text-[#172033] text-xs font-semibold"
            >
              Manual Entry Instead
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelected(f);
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelected(f);
            }}
          />
        </div>

        {/* Upload Preview */}
        {(selectedFile || uploadedScanPreview) && (
          <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {uploadedScanPreview ? (
                <img
                  src={uploadedScanPreview}
                  alt="Uploaded blood request preview"
                  className="w-16 h-16 object-cover rounded-xl border border-gray-200"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-white border border-gray-200 flex items-center justify-center">
                  <FileText className="w-6 h-6 text-[#D92332]" />
                </div>
              )}
              <div>
                <p className="text-xs font-bold text-[#172033]">
                  {selectedFile?.name || 'Uploaded Request Image'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Original image preserved for authorized review only.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => runExtraction()}
              className="px-5 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              Scan &amp; Extract Details
            </button>
          </div>
        )}

        {/* Quick Demo Samples */}
        <div className="pt-4 border-t border-gray-200 space-y-2.5">
          <p className="text-xs font-bold text-[#172033]">
            Quick Sample Screenshots (Test AI Extraction &amp; Missing-Field Highlights)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => runExtraction('whatsapp_emergency')}
              className="px-3.5 py-2 rounded-xl bg-[#F6F7F9] hover:bg-gray-200 border border-gray-200 text-xs font-semibold text-[#172033]"
            >
              Test WhatsApp Emergency Message (B+ · 2 Units)
            </button>
            <button
              type="button"
              onClick={() => runExtraction('incomplete_slip')}
              className="px-3.5 py-2 rounded-xl bg-[#F6F7F9] hover:bg-gray-200 border border-gray-200 text-xs font-semibold text-[#172033]"
            >
              Test Incomplete Hospital Slip (Missing Blood Group)
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function AiExtractionLoadingScreen() {
  const { navigate } = useBloodLink();
  return (
    <div className="max-w-lg mx-auto">
      <Card className="p-8 text-center space-y-5">
        <div className="relative w-20 h-20 rounded-2xl bg-[#FDF2F3] border border-red-200 mx-auto overflow-hidden flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#D92332] animate-spin" />
          <div className="absolute inset-x-0 top-0 h-1 bg-[#D92332] animate-scan-beam" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-[#172033]">
            Scanning Blood Request...
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Running OCR &amp; structured JSON extraction. Missing or uncertain
            fields will never be guessed.
          </p>
        </div>
        <div className="space-y-2 text-left max-w-xs mx-auto text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>1. Uploading image securely</span>
          </div>
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-[#D92332] animate-spin" />
            <span>2. Scanning medical &amp; hospital details</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles className="w-4 h-4" />
            <span>3. Preparing editable verification form</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('ai-scanner')}
          className="text-xs font-semibold text-slate-500 hover:text-[#172033]"
        >
          Cancel &amp; Retry
        </button>
      </Card>
    </div>
  );
}

export function AiResultsReviewScreen() {
  const {
    aiExtraction,
    uploadedScanPreview,
    setDraftRequest,
    navigate,
    showToast,
  } = useBloodLink();

  const [form, setForm] = useState({
    patientName: aiExtraction?.patient_name || '',
    bloodGroup: isValidBloodGroup(aiExtraction?.blood_group || '')
      ? (aiExtraction!.blood_group as BloodGroup)
      : ('' as BloodGroup | ''),
    unitsRequired: aiExtraction?.units_required || 1,
    hospitalName: aiExtraction?.hospital_name || '',
    hospitalAddress: aiExtraction?.hospital_address || '',
    city: aiExtraction?.city || 'Hyderabad',
    reason: aiExtraction?.reason || '',
    requiredDate:
      aiExtraction?.required_date || new Date().toISOString().slice(0, 10),
    requiredTime: aiExtraction?.required_time || '',
    urgency: (aiExtraction?.urgency || 'urgent') as UrgencyLevel,
    contactName: aiExtraction?.contact_name || '',
    contactNumber: aiExtraction?.contact_number || '',
    additionalInstructions: aiExtraction?.additional_instructions || '',
  });

  const missingSet = new Set(aiExtraction?.missing_fields || []);
  const uncertainSet = new Set(aiExtraction?.uncertain_fields || []);

  const fieldRing = (key: string, emptyValue: boolean) => {
    if (missingSet.has(key) || emptyValue) {
      return 'border-red-300 bg-red-50/40';
    }
    if (uncertainSet.has(key)) {
      return 'border-amber-300 bg-amber-50/40';
    }
    return 'border-gray-200 bg-[#F6F7F9]';
  };

  const handleConfirmPublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidBloodGroup(form.bloodGroup)) {
      showToast(
        'Blood Group Required',
        'Please select a medically valid blood group before publishing.',
        'error'
      );
      return;
    }
    if (!form.patientName.trim() || !form.hospitalName.trim() || !form.hospitalAddress.trim() || !form.contactNumber.trim()) {
      showToast(
        'Complete Missing Fields',
        'Patient name, hospital name, address, and contact number are required.',
        'error'
      );
      return;
    }

    const matchedHospital = HYDERABAD_HOSPITAL_PRESETS.find((h) =>
      form.hospitalName.toLowerCase().includes(h.name.split(',')[0].toLowerCase())
    );

    setDraftRequest({
      patientName: form.patientName.trim(),
      bloodGroup: form.bloodGroup,
      unitsRequired: Number(form.unitsRequired),
      hospitalName: form.hospitalName.trim(),
      hospitalAddress: form.hospitalAddress.trim(),
      city: form.city.trim() || 'Hyderabad',
      lat: matchedHospital?.lat ?? 17.4156,
      lng: matchedHospital?.lng ?? 78.4092,
      reason: form.reason.trim(),
      requiredDate: form.requiredDate,
      requiredTime: form.requiredTime || 'ASAP',
      urgency: form.urgency,
      contactName: form.contactName.trim() || 'Family Coordinator',
      contactNumber: form.contactNumber.trim(),
      additionalInstructions: form.additionalInstructions.trim(),
      sourceType: 'ai_scanner',
      uploadedImagePreview: uploadedScanPreview || undefined,
    });

    navigate('request-preview');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Review Extracted Details
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Verify every extracted field. Red = missing, Amber = uncertain. No
            request is broadcast without your confirmation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill
            label={`Confidence: ${aiExtraction?.confidence ?? 80}%`}
            tone={(aiExtraction?.confidence ?? 80) >= 75 ? 'green' : 'amber'}
          />
          <button
            type="button"
            onClick={() => navigate('ai-scanner')}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Re-scan
          </button>
        </div>
      </div>

      {aiExtraction?.notice && (
        <DemoModeBanner title="AI Review Status" description={aiExtraction.notice} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Original Image + Raw JSON Preview */}
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-[#172033]">
            Source Document
          </h2>
          {uploadedScanPreview ? (
            <img
              src={uploadedScanPreview}
              alt="Original uploaded request"
              className="w-full rounded-xl border border-gray-200 object-contain max-h-60"
            />
          ) : (
            <div className="p-6 rounded-xl bg-[#F6F7F9] border border-gray-200 text-center text-xs text-slate-500">
              Sample extraction source (upload an image to preview it here).
            </div>
          )}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Extracted JSON Structure
            </p>
            <pre className="p-3 rounded-xl bg-[#172033] text-slate-100 text-[10px] overflow-x-auto max-h-52">
              {JSON.stringify(aiExtraction || {}, null, 2)}
            </pre>
          </div>
        </Card>

        {/* Editable Verification Form */}
        <Card className="lg:col-span-2 p-6">
          <form onSubmit={handleConfirmPublish} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.patientName}
                  onChange={(e) =>
                    setForm({ ...form, patientName: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'patient_name',
                    !form.patientName
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between mb-1">
                  <span>Required Blood Group *</span>
                  {!form.bloodGroup && (
                    <span className="text-[10px] text-[#D92332] font-bold">
                      Select manually
                    </span>
                  )}
                </label>
                <select
                  required
                  value={form.bloodGroup}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      bloodGroup: e.target.value as BloodGroup,
                    })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold ${fieldRing(
                    'blood_group',
                    !form.bloodGroup
                  )}`}
                >
                  <option value="">-- Select Blood Group --</option>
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
                  value={form.unitsRequired}
                  onChange={(e) =>
                    setForm({ ...form, unitsRequired: Number(e.target.value) })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'units_required',
                    false
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Urgency Level *
                </label>
                <select
                  value={form.urgency}
                  onChange={(e) =>
                    setForm({
                      ...form,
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
                  Hospital Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.hospitalName}
                  onChange={(e) =>
                    setForm({ ...form, hospitalName: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'hospital_name',
                    !form.hospitalName
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Hospital Address *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Confirm exact hospital address"
                  value={form.hospitalAddress}
                  onChange={(e) =>
                    setForm({ ...form, hospitalAddress: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'hospital_address',
                    !form.hospitalAddress
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Required Date
                </label>
                <input
                  type="date"
                  value={form.requiredDate}
                  onChange={(e) =>
                    setForm({ ...form, requiredDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Required Time
                </label>
                <input
                  type="time"
                  value={form.requiredTime}
                  onChange={(e) =>
                    setForm({ ...form, requiredTime: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'required_time',
                    !form.requiredTime
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Contact Person *
                </label>
                <input
                  type="text"
                  required
                  value={form.contactName}
                  onChange={(e) =>
                    setForm({ ...form, contactName: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'contact_name',
                    !form.contactName
                  )}`}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Contact Phone *
                </label>
                <input
                  type="text"
                  required
                  value={form.contactNumber}
                  onChange={(e) =>
                    setForm({ ...form, contactNumber: e.target.value })
                  }
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${fieldRing(
                    'contact_number',
                    !form.contactNumber
                  )}`}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Medical Reason
              </label>
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Human verification required: confirm all details above before
                sending to compatible donors.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                Preview &amp; SEND REQUEST
              </button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
