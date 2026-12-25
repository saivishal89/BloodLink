import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { BLOOD_GROUPS, isValidBloodGroup } from '../../utils/compatibility';
import {
  DEFAULT_EMERGENCY_RADIUS_KM,
  isBareHospitalQuery,
  isValidCoordinates,
  isWithinIndia,
  searchPlacesNominatim,
} from '../../utils/geo';
import { compressImageToDataUrl } from '../../utils/imageCompress';
import { parseBloodRequestText } from '../../utils/textRequestParser';
import { GoogleHospitalPicker } from '../maps/GoogleHospitalPicker';
import { StatusBadge } from '../ui/BloodLinkUi';

async function tryBrowserImageOcr(file) {
  if (
    typeof window === 'undefined' ||
    !('TextDetector' in window) ||
    !file?.type?.startsWith('image/')
  ) {
    return '';
  }
  try {
    const bitmap = await createImageBitmap(file);
    const detector = new window.TextDetector();
    const blocks = await detector.detect(bitmap);
    bitmap.close?.();
    return Array.isArray(blocks)
      ? blocks.map((b) => String(b.rawValue || '').trim()).filter(Boolean).join('\n')
      : '';
  } catch {
    return '';
  }
}

function emptyExtractionNotice(noticeText) {
  return {
    patient_name: '',
    blood_group: '',
    units_required: 1,
    hospital_name: '',
    hospital_address: '',
    city: '',
    reason: '',
    required_date: '',
    required_time: '',
    urgency: 'urgent',
    contact_name: '',
    contact_number: '',
    missing_fields: [
      'patient_name',
      'blood_group',
      'hospital_name',
      'hospital_address',
      'contact_name',
      'contact_number',
    ],
    uncertain_fields: ['units_required'],
    confidence: 0,
    mode: 'manual_from_preview',
    notice: noticeText,
  };
}

export function AiScannerUploadView() {
  const {
    firebaseUser,
    navigate,
    setAiExtraction,
    setAiSourceSample,
    uploadedScanPreview,
    setUploadedScanPreview,
    showToast,
  } = useBloodLink();

  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFile = async (file) => {
    setErrorMsg('');
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('File exceeds 15 MB limit.');
      return;
    }
    setSelectedFile(file);
    setAiSourceSample(null);
    if (file.type.startsWith('image/')) {
      try {
        const thumb = await compressImageToDataUrl(file, {
          maxDimension: 420,
          quality: 0.68,
        });
        setUploadedScanPreview(thumb);
      } catch {
        const reader = new FileReader();
        reader.onload = () => setUploadedScanPreview(String(reader.result || ''));
        reader.readAsDataURL(file);
      }
    } else {
      setUploadedScanPreview(null);
    }
  };

  const callGroqEndpoint = async (payload) => {
    const endpoint = import.meta.env.VITE_AI_SCAN_ENDPOINT || '/api/ai/scan-request';
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (firebaseUser?.getIdToken) {
      const token = await firebaseUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35_000);
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error('AI scanner timed out. Please retry or enter details manually.');
      }
      throw new Error('Network error reaching AI scanner. Check your connection and retry.');
    } finally {
      clearTimeout(timer);
    }

    const rawText = await res.text();
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let json = null;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch {
      json = null;
    }

    if (!res.ok) {
      if (res.status === 413) {
        throw new Error('Image was too large for the server. Please crop or retry.');
      }
      if (import.meta.env.DEV) {
        console.warn('[BloodLink OCR] Server error', { status: res.status, contentType });
      }
      throw new Error(
        json?.error || `AI scanner service error (HTTP ${res.status}). Please retry or use manual entry.`
      );
    }

    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      const looksLikeHtml =
        contentType.includes('text/html') || /^\s*<!doctype\s+html|^\s*<html/i.test(rawText);
      if (import.meta.env.DEV) {
        console.warn('[BloodLink OCR] Non-JSON response', { endpoint, status: res.status, contentType, looksLikeHtml });
      }
      throw new Error(
        looksLikeHtml
          ? 'The OCR service is currently unreachable (received a web page instead of structured data). You can retry or enter the details manually.'
          : 'The OCR service returned an empty or unreadable response. Please retry or enter details manually.'
      );
    }

    if (json.error) {
      throw new Error(String(json.error));
    }

    if (json.extractionStatus === 'error') {
      throw new Error('Could not read text from this image. Please try a clearer screenshot or manual entry.');
    }

    return json;
  };

  const fileToDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Unable to read uploaded file.'));
      reader.readAsDataURL(file);
    });

  const runImageExtraction = async () => {
    if (!selectedFile) {
      setErrorMsg('Upload an image or document first.');
      return;
    }
    setErrorMsg('');
    navigate('ai-loading');

    try {
      if (selectedFile.type.startsWith('image/')) {
        let dataUrl = '';
        try {
          dataUrl = await compressImageToDataUrl(selectedFile, {
            maxDimension: 1400,
            quality: 0.82,
          });
        } catch {
          dataUrl = uploadedScanPreview || (await fileToDataUrl(selectedFile));
        }
        const json = await callGroqEndpoint({ imageDataUrl: dataUrl });
        setAiExtraction(json);
        navigate('ai-review');
        return;
      }

      const detectedText = await tryBrowserImageOcr(selectedFile);
      if (detectedText.trim().length > 8) {
        const parsed = parseBloodRequestText(detectedText, 'browser_ocr');
        setAiExtraction({
          ...parsed,
          notice:
            'Extracted text from document. Verify every field before sending.',
        });
        navigate('ai-review');
        return;
      }

      setAiExtraction(
        emptyExtractionNotice(
          'PDF preview uploaded. Review your document and fill or paste the text directly — zero fields were guessed.'
        )
      );
      navigate('ai-review');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to scan document.';
      setErrorMsg(msg);
      showToast('Scan Failed', msg, 'error');
      navigate('ai-scanner');
    }
  };

  const runTextExtraction = async () => {
    if (!pastedText.trim()) {
      setErrorMsg('Paste the WhatsApp / hospital blood request message first.');
      return;
    }
    setErrorMsg('');
    setAiSourceSample({ rawLines: pastedText.split('\n').filter(Boolean) });
    navigate('ai-loading');
    try {
      const json = await callGroqEndpoint({ text: pastedText });
      setAiExtraction(json);
      navigate('ai-review');
    } catch {
      const parsed = parseBloodRequestText(pastedText, 'text_parsed');
      setAiExtraction({
        ...parsed,
        notice:
          'Parsed directly from your pasted message without guessing missing fields. Complete any red fields before sending.',
      });
      navigate('ai-review');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            AI Blood Request Scanner
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Upload a blood request screenshot or paste a WhatsApp message to extract real fields without guessing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('manual-request')}
          className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#172033]"
        >
          Switch to Manual Entry
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D92332] font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Image / Document */}
        <div className="lg:col-span-7 border border-gray-200 rounded-3xl bg-white p-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${dragActive
              ? 'border-[#D92332] bg-[#FDF2F3]'
              : 'border-gray-300 bg-[#F6F7F9]'
              }`}
          >
            <Upload className="w-9 h-9 text-[#D92332] mx-auto mb-3" />
            <p className="text-sm font-extrabold text-[#172033]">
              Drop blood request screenshot, photo, or document
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports PNG, JPG, WEBP, PDF up to 5 MB
            </p>

            <div className="flex flex-wrap justify-center gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                Upload Screenshot / Doc
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-[#172033] hover:bg-[#25324D] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                Capture Camera
              </button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
          </div>

          {(selectedFile || uploadedScanPreview) && (
            <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {uploadedScanPreview ? (
                  <img
                    src={uploadedScanPreview}
                    alt="Uploaded preview"
                    className="w-14 h-14 rounded-xl object-cover border border-gray-200 shrink-0"
                  />
                ) : (
                  <FileText className="w-8 h-8 text-[#D92332] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">
                    {selectedFile?.name || 'Uploaded Image'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Preserved for authorized review only
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={runImageExtraction}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                Scan Uploaded File
              </button>
            </div>
          )}
        </div>

        {/* Paste Real WhatsApp / SMS Text */}
        <div className="lg:col-span-5 border border-gray-200 rounded-3xl bg-white p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-[#D92332]" />
              <h2 className="text-sm font-extrabold text-[#172033]">
                Paste WhatsApp / SMS Message
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Copy the blood requirement text from WhatsApp/SMS and paste it here for instant structured parsing with zero guesswork.
            </p>
            <textarea
              rows={9}
              maxLength={2500}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={`Location: KIMS Sunshine Hospital, Begumpet, Hyderabad\nContact Person: Swaroop\nContact Number: 8106231131\nBlood Group: B+ (2 units)`}
              className="w-full rounded-2xl border border-gray-200 bg-[#F6F7F9] p-3.5 text-xs leading-relaxed focus:outline-none focus:border-[#D92332]"
            />
          </div>

          <button
            type="button"
            onClick={runTextExtraction}
            className="w-full py-3 rounded-xl bg-[#172033] hover:bg-[#25324D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-[#D92332]" />
            Parse Message Text
          </button>
        </div>
      </div>
    </div>
  );
}

export function AiLoadingView() {
  const { navigate } = useBloodLink();
  return (
    <div className="max-w-md mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-5">
      <div className="relative w-24 h-28 rounded-2xl bg-[#F6F7F9] border border-gray-200 mx-auto overflow-hidden flex items-center justify-center">
        <FileText className="w-9 h-9 text-slate-400" />
        <div className="absolute inset-x-2 h-0.5 bg-[#D92332] shadow-[0_0_8px_#D92332] animate-scan-sweep" />
      </div>
      <div>
        <h1 className="text-xl font-extrabold text-[#172033]">
          Extracting Blood Request...
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Parsing patient, hospital, and contact fields without guessing missing details.
        </p>
      </div>
      <div className="inline-flex items-center gap-2 text-xs font-bold text-[#D92332]">
        <Loader2 className="w-4 h-4 animate-spin" />
        Scanning &amp; validating blood group format
      </div>
      <div>
        <button
          type="button"
          onClick={() => navigate('ai-scanner')}
          className="text-xs font-semibold text-slate-500 hover:text-[#172033]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function AiReviewView() {
  const {
    currentUser,
    aiExtraction,
    aiSourceSample,
    uploadedScanPreview,
    setDraftRequest,
    navigate,
    showToast,
  } = useBloodLink();

  const cleanExtracted = (val) => {
    const s = String(val ?? '').trim();
    return /^(null|undefined|n\/a|none)$/i.test(s) ? '' : s;
  };
  const normalizeExtractedBg = (val) => {
    const s = cleanExtracted(val)
      .toUpperCase()
      .replace(/POSITIVE|\+?VE|POS/g, '+')
      .replace(/NEGATIVE|-VE|NEG/g, '-')
      .replace(/\s+/g, '');
    return isValidBloodGroup(s) ? s : '';
  };

  const [form, setForm] = useState({
    patientName: cleanExtracted(aiExtraction?.patient_name),
    bloodGroup: normalizeExtractedBg(aiExtraction?.blood_group),
    unitsRequired: Math.min(10, Math.max(1, Number(aiExtraction?.units_required) || 1)),
    hospitalPlaceId: '',
    hospitalName: cleanExtracted(aiExtraction?.hospital_name),
    hospitalAddress: cleanExtracted(aiExtraction?.hospital_address),
    city: cleanExtracted(aiExtraction?.city),
    lat: null,
    lng: null,
    reason: cleanExtracted(aiExtraction?.reason),
    requiredDate:
      cleanExtracted(aiExtraction?.required_date) || new Date().toISOString().slice(0, 10),
    requiredTime: cleanExtracted(aiExtraction?.required_time),
    urgency: ['critical', 'urgent', 'normal'].includes(
      cleanExtracted(aiExtraction?.urgency).toLowerCase()
    )
      ? cleanExtracted(aiExtraction?.urgency).toLowerCase()
      : 'urgent',
    contactName: cleanExtracted(aiExtraction?.contact_name),
    contactNumber: cleanExtracted(aiExtraction?.contact_number),
    additionalInstructions: cleanExtracted(aiExtraction?.additional_instructions),
  });
  const [locating, setLocating] = useState(false);

  const missingSet = new Set(aiExtraction?.missing_fields || []);
  const uncertainSet = new Set(aiExtraction?.uncertain_fields || []);

  const inputCls = (key, isEmpty) => {
    if (missingSet.has(key) || isEmpty) return 'border-[#D92332] bg-red-50/40';
    if (uncertainSet.has(key)) return 'border-amber-400 bg-amber-50/40';
    return 'border-gray-200 bg-[#F6F7F9]';
  };

  const handlePinHospital = async () => {
    const queryStr = [form.hospitalName, form.hospitalAddress, form.city]
      .filter(Boolean)
      .join(', ');
    if (isBareHospitalQuery(queryStr)) {
      showToast(
        'Enter Specific Hospital',
        'Type the exact hospital name and city/area (not just "hospital").',
        'error'
      );
      return;
    }
    setLocating(true);
    try {
      const results = await searchPlacesNominatim(queryStr);
      if (results.length > 0) {
        const top = results[0];
        setForm((prev) => ({
          ...prev,
          hospitalPlaceId: top.id,
          hospitalName: prev.hospitalName || top.name,
          hospitalAddress: prev.hospitalAddress || top.address || top.displayName,
          lat: top.lat,
          lng: top.lng,
          city: prev.city || top.city,
        }));
        showToast('Indian Hospital Located', top.address || top.displayName, 'success');
      } else {
        showToast('Location Not Found', 'Try adding city/area name or tap directly on the India map.', 'info');
      }
    } catch (err) {
      showToast(
        'Map Search Error',
        err instanceof Error ? err.message : 'Unable to search hospital.',
        'error'
      );
    } finally {
      setLocating(false);
    }
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!isValidBloodGroup(form.bloodGroup)) {
      showToast('Blood Group Required', 'Please select a valid blood group.', 'error');
      return;
    }
    if (
      !form.patientName.trim() ||
      !form.hospitalName.trim() ||
      !form.hospitalAddress.trim() ||
      !form.city.trim()
    ) {
      showToast(
        'Missing Required Fields',
        'Please complete patient name, hospital name, full address, and city.',
        'error'
      );
      return;
    }
    if (isBareHospitalQuery(form.hospitalName)) {
      showToast(
        'Specific Hospital Required',
        'Enter the exact Indian hospital name (not just "hospital").',
        'error'
      );
      return;
    }

    if (!isWithinIndia(form.lat, form.lng)) {
      showToast(
        'Pin Indian Hospital Location',
        'Select a verified hospital branch on the India map (or tap directly on the hospital building) before continuing.',
        'error'
      );
      return;
    }

    setDraftRequest({
      hospitalPlaceId: form.hospitalPlaceId || '',
      patientName: form.patientName.trim(),
      bloodGroup: form.bloodGroup,
      unitsRequired: Number(form.unitsRequired),
      hospitalName: form.hospitalName.trim(),
      hospitalAddress: form.hospitalAddress.trim(),
      city: form.city.trim(),
      lat: form.lat,
      lng: form.lng,
      reason: form.reason.trim(),
      requiredDate: form.requiredDate,
      requiredTime: form.requiredTime || '',
      urgency: form.urgency,
      contactName: form.contactName.trim() || currentUser.fullName,
      contactNumber: form.contactNumber.trim(),
      additionalInstructions: form.additionalInstructions.trim(),
      radiusKm: DEFAULT_EMERGENCY_RADIUS_KM,
      sourceType: 'ai_scanner',
      uploadedImagePreview: uploadedScanPreview || null,
      clientRequestId: `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    });
    navigate('request-preview');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Review Extracted Details
          </h1>
          <p className="text-xs text-slate-600">
            Red fields are missing; Amber fields are uncertain. Confirm before publishing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            label={`Confidence: ${aiExtraction?.confidence ?? 0}%`}
            tone={(aiExtraction?.confidence ?? 0) >= 75 ? 'green' : 'amber'}
          />
          <button
            type="button"
            onClick={() => navigate('ai-scanner')}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>

      {aiExtraction?.notice && (
        <div className="rounded-xl bg-[#F6F7F9] border-l-4 border-l-amber-500 border border-gray-200 px-4 py-2.5 text-xs text-slate-700">
          {aiExtraction.notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="border border-gray-200 rounded-2xl bg-white p-4 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Source Preview
            </h2>
            {uploadedScanPreview ? (
              <img
                src={uploadedScanPreview}
                alt="Uploaded request"
                className="w-full rounded-xl border border-gray-200 object-contain max-h-64"
              />
            ) : aiSourceSample?.rawLines ? (
              <div className="p-3 rounded-xl bg-[#F6F7F9] text-xs font-mono text-slate-700 space-y-1">
                {aiSourceSample.rawLines.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No preview image attached.</p>
            )}
          </div>

          <div className="border border-gray-200 rounded-2xl bg-white p-4 space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#172033]">
              Extraction Checklist
            </p>
            <div className="space-y-1.5 text-xs">
              {[
                { label: 'Patient Name', ok: Boolean(form.patientName.trim()) },
                { label: 'Blood Group', ok: isValidBloodGroup(form.bloodGroup) },
                { label: 'Units Required', ok: Number(form.unitsRequired) >= 1 },
                { label: 'Hospital Name', ok: Boolean(form.hospitalName.trim()) },
                {
                  label: 'Verified India Map Pin',
                  ok: isWithinIndia(form.lat, form.lng),
                },
                { label: 'Contact Phone', ok: Boolean(form.contactNumber.trim()) },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between py-0.5">
                  <span className="text-slate-600">{item.label}</span>
                  <span
                    className={`font-bold ${
                      item.ok ? 'text-emerald-700' : 'text-[#D92332]'
                    }`}
                  >
                    {item.ok ? '✓ Ready' : 'Needs Review'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleConfirm}
          className="lg:col-span-8 border border-gray-200 rounded-2xl bg-white p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Patient Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter patient name"
                value={form.patientName}
                onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
                  'patient_name',
                  !form.patientName
                )}`}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Blood Group *
              </label>
              <select
                required
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold ${inputCls(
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
                onChange={(e) => setForm({ ...form, unitsRequired: Number(e.target.value) })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
                  'units_required',
                  false
                )}`}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Urgency Level
              </label>
              <select
                value={form.urgency}
                onChange={(e) => setForm({ ...form, urgency: e.target.value })}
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
                placeholder="e.g., KIMS Sunshine Hospital"
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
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
                placeholder="Confirm full hospital address"
                value={form.hospitalAddress}
                onChange={(e) => setForm({ ...form, hospitalAddress: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
                  'hospital_address',
                  !form.hospitalAddress
                )}`}
              />
            </div>

            <div className="sm:col-span-2">
              <GoogleHospitalPicker
                compact
                initialQuery={[form.hospitalName, form.city].filter(Boolean).join(' ')}
                autoSearchQuery={form.hospitalName ? [form.hospitalName, form.city].filter(Boolean).join(' ') : ''}
                selectedHospital={{
                  placeId: form.hospitalPlaceId,
                  hospitalName: form.hospitalName,
                  hospitalAddress: form.hospitalAddress,
                  city: form.city,
                  lat: form.lat,
                  lng: form.lng,
                }}
                onSelectHospital={(place) =>
                  setForm((prev) => ({
                    ...prev,
                    hospitalPlaceId: place.placeId,
                    hospitalName: place.hospitalName || prev.hospitalName,
                    hospitalAddress: place.hospitalAddress || prev.hospitalAddress,
                    city: place.city || prev.city,
                    lat: place.lat,
                    lng: place.lng,
                  }))
                }
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                City *
              </label>
              <input
                type="text"
                required
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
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
                onChange={(e) => setForm({ ...form, requiredTime: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Contact Name *
              </label>
              <input
                type="text"
                required
                placeholder="Contact person"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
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
                placeholder="Phone number"
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${inputCls(
                  'contact_number',
                  !form.contactNumber
                )}`}
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Never broadcast without human confirmation. Review missing fields above.
            </span>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            SEND REQUEST (Preview First)
          </button>
        </form>
      </div>
    </div>
  );
}
