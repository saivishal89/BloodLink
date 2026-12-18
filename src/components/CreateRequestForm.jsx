import React, { useState } from 'react';
import {
  AlertTriangle,
  LocateFixed,
  Lock,
  MapPin,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { BLOOD_GROUPS, HYDERABAD_HOSPITALS } from '../data/presets';
import { getBrowserLocation } from '../utils/geo';

export default function CreateRequestForm({
  form,
  setForm,
  hospitals = HYDERABAD_HOSPITALS,
  onSubmit,
}) {
  const [pinningGps, setPinningGps] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const isCustomHospital = form.hospitalId === 'custom';
  const selectedHospital =
    hospitals.find((h) => h.id === form.hospitalId) || hospitals[0];

  const handlePinCustomGps = async () => {
    setPinningGps(true);
    setGpsError('');
    try {
      const coords = await getBrowserLocation();
      setForm((prev) => ({
        ...prev,
        hospitalId: 'custom',
        customLat: coords.lat,
        customLng: coords.lng,
        customHospitalArea:
          prev.customHospitalArea ||
          `GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      }));
    } catch (err) {
      setGpsError(err.message || 'Unable to get current GPS coordinates.');
    } finally {
      setPinningGps(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Request Urgent Blood
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Fill in these 3 quick steps to alert nearby donors right away.
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        {/* Step 1 */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center">
              1
            </span>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Required Blood Group &amp; Units
            </h3>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {BLOOD_GROUPS.map((bg) => (
              <button
                type="button"
                key={bg}
                onClick={() => setForm({ ...form, bloodGroup: bg })}
                className={`py-2.5 rounded-xl font-extrabold text-sm border transition-all ${
                  form.bloodGroup === bg
                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Units Required
              </label>
              <select
                value={form.unitsRequired}
                onChange={(e) =>
                  setForm({ ...form, unitsRequired: Number(e.target.value) })
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              >
                {[1, 2, 3, 4, 5, 6].map((u) => (
                  <option key={u} value={u}>
                    {u} {u === 1 ? 'Unit (350ml)' : 'Units'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Clinical Urgency Window
              </label>
              <select
                value={form.urgency}
                onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              >
                <option value="Critical Emergency (Within 2 Hrs)">
                  Critical Emergency (Within 2 Hrs)
                </option>
                <option value="High Priority (Within 4 Hrs)">
                  High Priority (Within 4 Hrs)
                </option>
                <option value="Scheduled Surgery Standby (Today)">
                  Scheduled Surgery Standby (Today)
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Step 2 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Hospital &amp; Licensed Blood Centre
              </h3>
            </div>

            <button
              type="button"
              onClick={handlePinCustomGps}
              disabled={pinningGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-all disabled:opacity-60"
            >
              {pinningGps ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-600" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 text-rose-600" />
              )}
              {pinningGps ? 'Pinning GPS...' : 'Use My GPS Location'}
            </button>
          </div>

          <select
            value={form.hospitalId}
            onChange={(e) => setForm({ ...form, hospitalId: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
          >
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} — {h.area} ({h.distanceKm} km)
              </option>
            ))}
            <option value="custom">
              + Other / Custom Hospital Location (Manual or GPS)
            </option>
          </select>

          {isCustomHospital ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Custom Hospital Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Continental Hospitals"
                    value={form.customHospitalName}
                    onChange={(e) =>
                      setForm({ ...form, customHospitalName: e.target.value })
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Area / Landmark *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Nanakramguda, Hyderabad"
                    value={form.customHospitalArea}
                    onChange={(e) =>
                      setForm({ ...form, customHospitalArea: e.target.value })
                    }
                    className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
              {typeof form.customLat === 'number' &&
                typeof form.customLng === 'number' && (
                  <div className="text-[11px] font-mono text-emerald-700 font-semibold">
                    GPS Coordinates Pinned: {form.customLat.toFixed(5)},{' '}
                    {form.customLng.toFixed(5)}
                  </div>
                )}
              {gpsError && (
                <div className="text-[11px] text-rose-600 font-semibold">
                  {gpsError}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-600" />
                {selectedHospital.area} ({selectedHospital.distanceKm} km away)
              </span>
              <span className="font-mono font-bold text-slate-800">
                {selectedHospital.phone}
              </span>
            </div>
          )}
        </section>

        {/* Step 3 */}
        <section className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              <span className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Patient &amp; Contact Details
              </span>
            </div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500">
              Only shown to accepting donor
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                Patient Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Lakshmi Narayana"
                value={form.patientName}
                onChange={(e) =>
                  setForm({ ...form, patientName: e.target.value })
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                Ward / Floor / Block *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Surgical ICU Block B"
                value={form.wardNumber}
                onChange={(e) =>
                  setForm({ ...form, wardNumber: e.target.value })
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                Room / Bed Number
              </label>
              <input
                type="text"
                placeholder="e.g., Bed 09"
                value={form.roomNumber}
                onChange={(e) =>
                  setForm({ ...form, roomNumber: e.target.value })
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">
                Attendant / Coordinator Phone *
              </label>
              <input
                type="text"
                required
                value={form.requesterPhone}
                onChange={(e) =>
                  setForm({ ...form, requesterPhone: e.target.value })
                }
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Medical Reason / Blood Bank Requisition Note
            </label>
            <input
              type="text"
              placeholder="e.g., Dengue platelet support / Emergency trauma surgery"
              value={form.medicalReason}
              onChange={(e) =>
                setForm({ ...form, medicalReason: e.target.value })
              }
              className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        </section>

        {/* Fast-Track Verification Toggle */}
        <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Alert nearby donors immediately
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Uncheck if you want Hospital/Admin staff to review first.
            </div>
          </div>
          <input
            type="checkbox"
            checked={form.autoVerifyAsVolunteer}
            onChange={(e) =>
              setForm({ ...form, autoVerifyAsVolunteer: e.target.checked })
            }
            className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
          />
        </label>

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm shadow-md shadow-rose-600/20 flex items-center justify-center gap-2 transition-all"
        >
          <Radio className="w-4 h-4 animate-pulse" />
          Send Blood Request
        </button>
      </form>
    </div>
  );
}
