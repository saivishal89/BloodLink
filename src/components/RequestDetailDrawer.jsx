import React from 'react';
import {
  CheckCircle2,
  Lock,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { buildGoogleMapsSearchUrl, buildOsmEmbedUrl } from '../utils/geo';

export default function RequestDetailDrawer({
  request,
  myAssignment,
  user,
  activeRole,
  onClose,
  onAccept,
  onDecline,
  onOpenTracking,
}) {
  if (!request) return null;

  const isAuthorized =
    Boolean(myAssignment) ||
    request.requesterId === user?.uid ||
    activeRole === 'admin' ||
    activeRole === 'hospital';

  const mapsUrl =
    typeof request.lat === 'number' && typeof request.lng === 'number'
      ? buildGoogleMapsSearchUrl(request.lat, request.lng)
      : buildGoogleMapsSearchUrl(`${request.hospitalName} ${request.hospitalArea}`);
  const osmUrl = buildOsmEmbedUrl(request.lat, request.lng);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex flex-col items-center justify-center font-extrabold">
                <span className="text-lg leading-none">{request.bloodGroup}</span>
                <span className="text-[9px] text-rose-100 mt-0.5">
                  {request.unitsRequired}U
                </span>
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                  Clinical Request Brief
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  {request.hospitalName}
                </h3>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
              aria-label="Close detail drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Hospital Location */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-600" />
                {request.hospitalArea}
              </span>
              <span className="font-mono font-bold text-slate-800">
                {request.distanceKm || 3.2} km
              </span>
            </div>
            <div className="text-xs font-semibold text-amber-700">
              {request.urgency}
            </div>
            {osmUrl && (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white mt-2">
                <iframe
                  title={`Map for ${request.hospitalName}`}
                  src={osmUrl}
                  className="w-full h-36 border-0"
                  loading="lazy"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" />
                Open in Google Maps
              </a>
              {typeof request.lat === 'number' &&
                typeof request.lng === 'number' && (
                  <span className="text-[10px] font-mono text-slate-500">
                    {request.lat.toFixed(4)}, {request.lng.toFixed(4)}
                  </span>
                )}
            </div>
          </div>

          {/* Matching Summary */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Donor Response Summary
            </h4>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-base font-extrabold text-slate-900 font-mono tabular-nums">
                  {request.matchingDonorsCount || 120}
                </div>
                <div className="text-[10px] text-slate-500">Matched</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-base font-extrabold text-emerald-700 font-mono tabular-nums">
                  {request.acceptedCount || 0}
                </div>
                <div className="text-[10px] text-emerald-700">Accepted</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-base font-extrabold text-amber-700 font-mono tabular-nums">
                  {request.declinedCount || 0}
                </div>
                <div className="text-[10px] text-amber-700">Declined</div>
              </div>
            </div>
          </div>

          {/* Restricted Sub-Record */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  isAuthorized ? 'text-emerald-700' : 'text-slate-800'
                }`}
              >
                {isAuthorized ? (
                  <>
                    <Unlock className="w-4 h-4" />
                    Patient &amp; Ward Details
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-rose-600" />
                    Patient Details Locked
                  </>
                )}
              </span>
              {request.verified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            {isAuthorized ? (
              <div className="text-xs text-slate-700 space-y-1.5 pt-1">
                <p>
                  <strong>Patient:</strong> {request.patientName}
                </p>
                <p>
                  <strong>Ward / Bed:</strong> {request.wardNumber} (
                  {request.roomNumber})
                </p>
                <p>
                  <strong>Clinical Reason:</strong> {request.medicalReason}
                </p>
                <p>
                  <strong>Coordinator:</strong> {request.requesterName}
                </p>
                <a
                  href={`tel:${request.requesterPhone}`}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call {request.requesterPhone}
                </a>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Patient identity, ICU ward, and attendant phone are masked until
                you accept this request or review it as Hospital/Admin staff.
              </p>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center gap-2.5">
          {myAssignment ? (
            <button
              onClick={() => {
                onClose();
                onOpenTracking();
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Navigation className="w-4 h-4" />
              Open Live Journey Tracker
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  onDecline(request);
                  onClose();
                }}
                className="flex-1 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200"
              >
                Not Now
              </button>
              <button
                onClick={() => {
                  onAccept(request);
                  onClose();
                }}
                className="flex-[2] py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                I Can Donate
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
