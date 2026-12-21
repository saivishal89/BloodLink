import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Radio,
  Search,
  Share2,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import {
  BLOOD_GROUPS,
  getCompatibleDonorGroups,
  isDonorCompatible,
} from '../../utils/compatibility';
import {
  buildGoogleMapsDirectionsUrl,
  buildOsmEmbedUrl,
  getBrowserLocation,
  hasGoogleMapsKey,
  haversineDistanceKm,
  isValidCoordinates,
  searchPlacesNominatim,
} from '../../utils/geo';
import { DemoBanner, StatusBadge, UnitDots, UrgencyTag } from '../ui/BloodLinkUi';

export function ManualRequestView() {
  const { draftRequest, setDraftRequest, navigate, showToast } = useBloodLink();
  const [mapQuery, setMapQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingMap, setSearchingMap] = useState(false);

  const handleSearchHospital = async () => {
    if (searchingMap) return;
    const q = mapQuery.trim() || `${draftRequest.hospitalName} ${draftRequest.city}`.trim();
    if (q.length < 3) {
      showToast('Enter Hospital or Area', 'Type at least 3 characters to search on the map.', 'info');
      return;
    }
    setSearchingMap(true);
    setSearchResults([]);
    try {
      const results = await searchPlacesNominatim(q);
      setSearchResults(results);
      if (results.length === 0) {
        showToast('No Matches Found', 'Try adding city or area name.', 'info');
      }
    } catch (err) {
      showToast(
        'Map Search Unavailable',
        err instanceof Error ? err.message : 'Enter hospital address manually below.',
        'error'
      );
    } finally {
      setSearchingMap(false);
    }
  };

  const handleSelectHospital = (place) => {
    setDraftRequest((prev) => ({
      ...prev,
      hospitalPlaceId: place.id,
      hospitalName: place.name,
      hospitalAddress: place.address || place.displayName,
      city: place.city || prev.city,
      lat: place.lat,
      lng: place.lng,
    }));
    setMapQuery(place.name);
    setSearchResults([]);
  };

  const handleUseMyGps = async () => {
    try {
      const coords = await getBrowserLocation();
      setDraftRequest((prev) => ({
        ...prev,
        lat: coords.lat,
        lng: coords.lng,
      }));
      showToast('GPS Pin Updated', `Pinned coordinates ${coords.lat}, ${coords.lng}`, 'success');
    } catch (err) {
      showToast(
        'GPS Unavailable',
        err instanceof Error ? err.message : 'Allow browser location access.',
        'error'
      );
    }
  };

  const osmPreview = buildOsmEmbedUrl(draftRequest.lat, draftRequest.lng, 0.015);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Manual Blood Request
          </h1>
          <p className="text-xs text-slate-600">
            Select hospital location on the map and preview before publishing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('ai-scanner')}
          className="px-4 py-2 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Scan Screenshot Instead
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValidCoordinates(draftRequest.lat, draftRequest.lng)) {
            showToast(
              'Pin Hospital Location',
              'Search and select a hospital on the map (or tap Use Current GPS only if you are at the hospital) before previewing.',
              'error'
            );
            return;
          }
          setDraftRequest((prev) => ({ ...prev, sourceType: 'manual' }));
          navigate('request-preview');
        }}
        className="border border-gray-200 rounded-3xl bg-white p-6 sm:p-8 space-y-5"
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
              onChange={(e) => setDraftRequest({ ...draftRequest, patientName: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Blood Group *
            </label>
            <select
              value={draftRequest.bloodGroup}
              onChange={(e) => setDraftRequest({ ...draftRequest, bloodGroup: e.target.value })}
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
                setDraftRequest({ ...draftRequest, unitsRequired: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Urgency *
            </label>
            <select
              value={draftRequest.urgency}
              onChange={(e) => setDraftRequest({ ...draftRequest, urgency: e.target.value })}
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
              onChange={(e) => setDraftRequest({ ...draftRequest, requiredDate: e.target.value })}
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
              onChange={(e) => setDraftRequest({ ...draftRequest, requiredTime: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Real Hospital Input + Live Map Search */}
        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#D92332]" />
              Hospital Location &amp; Map Pin
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUseMyGps}
                className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-[#172033] inline-flex items-center gap-1"
              >
                <LocateFixed className="w-3 h-3 text-[#D92332]" />
                Use Current GPS
              </button>
              <StatusBadge
                label={hasGoogleMapsKey() ? 'Google Maps Connected' : 'OpenStreetMap Search'}
                tone={hasGoogleMapsKey() ? 'green' : 'amber'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-3 min-w-0">
              <div className="flex items-stretch gap-2 w-full min-w-0">
                <input
                  type="text"
                  placeholder="Search hospital or area (e.g., KIMS Begumpet)"
                  value={mapQuery}
                  onChange={(e) => {
                    setMapQuery(e.target.value);
                    if (e.target.value.trim().length === 0) setSearchResults([]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchHospital();
                    }
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={handleSearchHospital}
                  disabled={searchingMap}
                  className="px-4 py-2.5 rounded-xl bg-[#172033] hover:bg-[#25324D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  {searchingMap ? 'Finding...' : 'Find'}
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {searchResults.map((place) => (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelectHospital(place)}
                      className="w-full p-2.5 rounded-xl border border-gray-200 bg-white hover:border-[#D92332] text-left text-xs transition-colors"
                    >
                      <div className="font-bold text-[#172033] truncate">{place.name}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">
                        {place.address || place.displayName}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                required
                placeholder="Hospital Name *"
                value={draftRequest.hospitalName}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, hospitalName: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Hospital Full Address *"
                value={draftRequest.hospitalAddress}
                onChange={(e) =>
                  setDraftRequest({ ...draftRequest, hospitalAddress: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="City *"
                value={draftRequest.city}
                onChange={(e) => setDraftRequest({ ...draftRequest, city: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            {osmPreview && (
              <div className="rounded-xl overflow-hidden border border-gray-200 bg-white min-h-[220px]">
                <iframe
                  title="Hospital map pin"
                  src={osmPreview}
                  className="w-full h-full min-h-[220px] border-0"
                  loading="lazy"
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Contact Person *"
            value={draftRequest.contactName}
            onChange={(e) => setDraftRequest({ ...draftRequest, contactName: e.target.value })}
            className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Contact Phone *"
            value={draftRequest.contactNumber}
            onChange={(e) => setDraftRequest({ ...draftRequest, contactNumber: e.target.value })}
            className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            placeholder="Medical Reason (optional)"
            value={draftRequest.reason}
            onChange={(e) => setDraftRequest({ ...draftRequest, reason: e.target.value })}
            className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
          />
          <input
            type="text"
            placeholder="Additional Instructions (optional)"
            value={draftRequest.additionalInstructions}
            onChange={(e) =>
              setDraftRequest({ ...draftRequest, additionalInstructions: e.target.value })
            }
            className="rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold"
        >
          Preview Request
        </button>
      </form>
    </div>
  );
}

export function RequestPreviewView() {
  const { draftRequest, publishDraftRequest, navigate } = useBloodLink();
  const [publishing, setPublishing] = useState(false);
  const [publishFailed, setPublishFailed] = useState(false);

  const handleBroadcast = async () => {
    if (publishing) return;
    setPublishing(true);
    setPublishFailed(false);
    try {
      const created = await publishDraftRequest();
      if (created) {
        navigate('request-published');
      } else {
        setPublishFailed(true);
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <button
        type="button"
        disabled={publishing}
        onClick={() =>
          navigate(draftRequest.sourceType === 'ai_scanner' ? 'ai-review' : 'manual-request')
        }
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 disabled:opacity-50"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Edit
      </button>

      <div className="border border-gray-200 rounded-3xl bg-white p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-gray-200">
          <div>
            <p className="text-xs font-bold uppercase text-[#D92332]">
              Confirm Broadcast Preview
            </p>
            <h1 className="text-xl font-extrabold text-[#172033] mt-1">
              BLOOD NEEDED - {draftRequest.bloodGroup} ({draftRequest.unitsRequired} Unit)
            </h1>
          </div>
          <UrgencyTag urgency={draftRequest.urgency} />
        </div>

        <div className="p-4 rounded-2xl bg-[#F6F7F9] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500">Patient</span>
            <p className="font-bold text-[#172033]">{draftRequest.patientName || 'Patient'}</p>
          </div>
          <div>
            <span className="text-slate-500">Required By</span>
            <p className="font-bold text-[#172033]">
              {draftRequest.requiredDate || 'Today'} {draftRequest.requiredTime || ''}
            </p>
          </div>
          <div className="sm:col-span-2">
            <span className="text-slate-500">Hospital</span>
            <p className="font-bold text-[#172033] break-words">
              {draftRequest.hospitalName}
              {draftRequest.hospitalAddress &&
              !draftRequest.hospitalAddress
                .toLowerCase()
                .startsWith(String(draftRequest.hospitalName || '').toLowerCase())
                ? ` — ${draftRequest.hospitalAddress}`
                : ''}
            </p>
          </div>
          <div className="sm:col-span-2">
            <span className="text-slate-500">Reason</span>
            <p className="text-slate-700">{draftRequest.reason || 'Urgent requirement'}</p>
          </div>
        </div>

        {publishFailed && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#D92332] font-semibold flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Could not confirm broadcast to Firestore yet. Your request ID is preserved so retrying will not create a duplicate. Check your connection and tap Retry.
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={publishing}
          onClick={handleBroadcast}
          className="w-full py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Radio className="w-4 h-4" />
          {publishing
            ? 'Broadcasting Request...'
            : publishFailed
              ? 'Retry Broadcast Request'
              : 'Confirm & Broadcast Request'}
        </button>
      </div>
    </div>
  );
}

export function RequestPublishedView() {
  const { requests, selectedRequestId, navigate } = useBloodLink();
  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];
  return (
    <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-5">
      <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
        <CheckCircle2 className="w-8 h-8" />
      </div>
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">Request Published</h1>
        <p className="text-xs text-slate-600 mt-1">
          Live broadcast dispatched to <strong>{req?.notifiedDonorCount ?? 0}</strong>{' '}
          registered BloodLink user(s) in real time.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => navigate('requester-tracking')}
          className="px-5 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
        >
          Track Accepted Donors
        </button>
        <button
          onClick={() => navigate('active-requests')}
          className="px-5 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Active Requests
        </button>
      </div>
    </div>
  );
}

export function ActiveRequestsView() {
  const { requests, currentUser, navigate, showToast } = useBloodLink();
  const [onlyCompat, setOnlyCompat] = useState(false);

  const list = requests
    .filter((r) => r.status !== 'cancelled' && r.status !== 'flagged')
    .filter((r) =>
      onlyCompat ? isDonorCompatible(currentUser.bloodGroup, r.bloodGroup) : true
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Active Blood Requests
          </h1>
          <p className="text-xs text-slate-600">
            Multi-unit requests reserve 1 unit atomically per accepting donor.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
          <button
            onClick={() => setOnlyCompat((v) => !v)}
            className={`px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-bold border ${
              onlyCompat ? 'bg-[#172033] text-white' : 'bg-white border-gray-200'
            }`}
          >
            Compatible ({currentUser.bloodGroup})
          </button>
          <button
            onClick={() => navigate('manual-request')}
            className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold"
          >
            + Request Blood
          </button>
        </div>
      </div>

      <div className="border border-gray-200 rounded-2xl bg-white divide-y divide-gray-100">
        {list.map((req) => {
          const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
          const dist =
            haversineDistanceKm(currentUser.lat, currentUser.lng, req.lat, req.lng) ?? 3.2;

          return (
            <div
              key={req.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#D92332] text-white font-extrabold flex items-center justify-center shrink-0">
                  {req.bloodGroup}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <UrgencyTag urgency={req.urgency} />
                    <UnitDots arranged={req.unitsArranged} required={req.unitsRequired} />
                    <span className="text-xs text-slate-500">{dist} km</span>
                  </div>
                  <h2 className="text-sm font-extrabold text-[#172033]">
                    {req.hospitalName || 'Hospital'}
                  </h2>
                  <p className="text-xs text-slate-500 break-words">
                    {req.hospitalAddress || req.city || 'See hospital map'} · Reason:{' '}
                    {req.reason || 'Urgent requirement'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                <button
                  onClick={() =>
                    showToast('Share Summary Copied', `${req.bloodGroup} at ${req.hospitalName || 'Hospital'}`, 'info')
                  }
                  className="p-2.5 sm:p-2 rounded-xl border border-gray-200 text-slate-600 shrink-0"
                  title="Share Request"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => navigate('request-details', { requestId: req.id })}
                  className="flex-1 md:flex-none px-3.5 py-2.5 sm:py-2 rounded-xl border border-gray-200 text-xs font-bold text-center"
                >
                  View Details
                </button>
                {remaining > 0 && (
                  <button
                    onClick={() => navigate('donor-acceptance', { requestId: req.id })}
                    className="flex-1 md:flex-none px-4 py-2.5 sm:py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold text-center"
                  >
                    I Can Donate
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RequestDetailsView() {
  const { requests, requestUnits, donations, selectedRequestId, currentUser, navigate } =
    useBloodLink();
  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];
  if (!req) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Blood Request Selected</h1>
        <p className="text-xs text-slate-500">
          Create a new blood request or wait for a live request to arrive.
        </p>
        <button
          onClick={() => navigate('manual-request')}
          className="px-4 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
        >
          Request Blood
        </button>
      </div>
    );
  }

  const units = requestUnits.filter((u) => u.requestId === req.id);
  const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
  const isCreator =
    req.requesterId === currentUser.id || req.requestCreatorId === currentUser.id;
  const acceptedDonations = donations.filter(
    (d) => d.requestId === req.id && !d.cancelledAt
  );
  const myDonation = donations.find(
    (d) => d.requestId === req.id && d.donorId === currentUser.id && !d.cancelledAt
  );

  return (
    <div className="max-w-3xl mx-auto border border-gray-200 rounded-3xl bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-gray-200">
        <div>
          <UrgencyTag urgency={req.urgency} />
          <h1 className="text-xl font-extrabold text-[#172033] mt-2">
            {req.bloodGroup} Needed · {req.hospitalName}
          </h1>
          <p className="text-xs text-slate-600">
            {req.hospitalAddress}, {req.city} · Required by {req.requiredDate} {req.requiredTime}
          </p>
        </div>
        <a
          href={buildGoogleMapsDirectionsUrl(req.lat, req.lng)}
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <MapPin className="w-4 h-4 text-[#D92332]" />
          Hospital Map
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {units.map((u) => (
          <div
            key={u.id}
            className={`p-3 rounded-xl border text-xs ${
              u.status === 'open' ? 'bg-[#FDF2F3] border-red-200' : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="font-bold text-[#172033]">Unit {u.unitNumber}</div>
            <div className="uppercase text-[11px] font-semibold">{u.status}</div>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-2xl bg-[#F6F7F9] text-xs space-y-1.5">
        <p>
          <strong>Compatible Donor Groups:</strong>{' '}
          {getCompatibleDonorGroups(req.bloodGroup).join(', ') || '—'}
        </p>
        <p>
          <strong>Reason:</strong> {req.reason || 'Urgent requirement'}
        </p>
        <p>
          <strong>Instructions:</strong> {req.additionalInstructions || 'Report to blood bank.'}
        </p>
      </div>

      {isCreator && (
        <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#172033]">
              Accepted Donors ({acceptedDonations.length})
            </h2>
            {acceptedDonations.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('requester-tracking')}
                className="text-xs font-bold text-[#D92332] hover:underline"
              >
                Open Live Map
              </button>
            )}
          </div>
          {acceptedDonations.length === 0 ? (
            <p className="text-xs text-slate-500">
              No donor has accepted yet. Eligible donors within {req.radiusKm || 100} km are alerted in real time.
            </p>
          ) : (
            <div className="space-y-2">
              {acceptedDonations.map((don) => (
                <div
                  key={don.id}
                  className="p-3 rounded-xl bg-white border border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#172033]">
                      {don.donorName} ({don.donorBloodGroup})
                    </p>
                    <p className="text-slate-500">
                      Status: <strong>{don.status}</strong> · {don.donorPhoneMasked}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('requester-tracking', { donationId: don.id })}
                      className="px-3 py-1.5 rounded-lg bg-[#172033] text-white font-bold"
                    >
                      Track
                    </button>
                    {don.status === 'Donation Completed' && (
                      <button
                        type="button"
                        onClick={() => navigate('donation-verification', { donationId: don.id })}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2">
        {isCreator ? (
          <StatusBadge label="Your Blood Request (Cannot Self-Accept)" tone="neutral" />
        ) : myDonation ? (
          <button
            onClick={() => navigate('donor-tracking', { donationId: myDonation.id })}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Navigation className="w-4 h-4" />
            Open Donor Tracking
          </button>
        ) : remaining > 0 ? (
          <button
            onClick={() => navigate('donor-acceptance', { requestId: req.id })}
            className="px-5 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
          >
            I Can Donate (Reserve 1 Unit)
          </button>
        ) : (
          <StatusBadge label="Requirement Fulfilled" tone="green" />
        )}
      </div>
    </div>
  );
}

export function DonorAcceptanceView() {
  const { requests, selectedRequestId, currentUser, acceptRequestUnit, navigate } =
    useBloodLink();
  const req = requests.find((r) => r.id === selectedRequestId) || requests[0];
  const [checked, setChecked] = useState(false);

  if (!req) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-extrabold text-[#172033]">No Active Request</h1>
        <p className="text-xs text-slate-500">There is no active request selected right now.</p>
        <button
          onClick={() => navigate('home')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Back to Home
        </button>
      </div>
    );
  }
  const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);
  const isCreator =
    req.requesterId === currentUser.id || req.requestCreatorId === currentUser.id;
  const compatible = isDonorCompatible(currentUser.bloodGroup, req.bloodGroup);

  if (isCreator) {
    return (
      <div className="max-w-lg mx-auto border border-gray-200 rounded-3xl bg-white p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-[#D92332] mx-auto" />
        <h1 className="text-xl font-extrabold text-[#172033]">
          Cannot Accept Your Own Request
        </h1>
        <p className="text-xs text-slate-600">
          For donor safety and verification integrity, request creators cannot reserve a unit slot on their own blood request.
        </p>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => navigate('requester-tracking')}
            className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
          >
            View Accepted Donors
          </button>
          <button
            onClick={() => navigate('active-requests')}
            className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold"
          >
            Back to Requests
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto border border-gray-200 rounded-3xl bg-white p-6 space-y-5">
      <div>
        <span className="text-xs font-bold uppercase text-[#D92332]">
          Donor Acceptance Confirmation
        </span>
        <h1 className="text-xl font-extrabold text-[#172033] mt-1">
          Reserve 1 Unit at {req.hospitalName}
        </h1>
      </div>

      <div className="p-4 rounded-2xl bg-[#F6F7F9] text-xs space-y-2">
        <div className="flex justify-between">
          <span className="text-slate-500">Patient (Privacy Protected)</span>
          <strong className="text-[#172033]">{req.patientName}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Required Blood Group</span>
          <strong className="text-[#D92332]">{req.bloodGroup}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Remaining Units</span>
          <strong className="text-[#172033]">
            {remaining} of {req.unitsRequired}
          </strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Contact</span>
          <strong className="text-[#172033] inline-flex items-center gap-1">
            <Phone className="w-3 h-3 text-[#D92332]" />
            {req.contactName} ({req.contactNumber})
          </strong>
        </div>
      </div>

      {!compatible && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {currentUser.bloodGroup} is not a standard PRBC match for {req.bloodGroup}.
          </span>
        </div>
      )}

      <div className="p-3.5 rounded-xl border border-gray-200 text-xs text-slate-600 space-y-2">
        <p>
          <strong>Medical Eligibility Disclaimer:</strong> Donation eligibility
          must be confirmed by qualified healthcare professionals at the blood
          centre.
        </p>
        <label className="flex items-center gap-2 font-bold text-[#172033] cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="w-4 h-4 accent-[#D92332]"
          />
          I confirm my availability to travel and donate.
        </label>
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => navigate('active-requests')}
          className="flex-1 py-3 rounded-xl border border-gray-200 text-xs font-semibold"
        >
          Back
        </button>
        <button
          disabled={!checked || remaining === 0}
          onClick={() => acceptRequestUnit(req.id)}
          className="flex-[2] py-3 rounded-xl bg-[#D92332] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          Confirm &amp; Reserve 1 Unit
        </button>
      </div>
    </div>
  );
}

export function DonorDashboardView() {
  const {
    currentUser,
    donors,
    requests,
    donations,
    certificates,
    toggleMyDonorAvailability,
    detectUserLocation,
    navigate,
  } = useBloodLink();

  const myDonor = donors.find((d) => d.userId === currentUser.id);
  const compatCount = requests.filter(
    (r) =>
      (r.status === 'broadcasting' || r.status === 'partially_fulfilled') &&
      isDonorCompatible(currentUser.bloodGroup, r.bloodGroup)
  ).length;
  const verifiedCount = donations.filter(
    (d) => d.donorId === currentUser.id && d.verificationState === 'Approved'
  ).length;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#172033] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Donor Dashboard</h1>
          <p className="text-xs text-slate-300 mt-1">
            Registered Group: <strong>{currentUser.bloodGroup}</strong> · Hospital
            screening confirms medical eligibility prior to donation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={detectUserLocation}
            className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold"
          >
            Location Permission
          </button>
          <button
            onClick={toggleMyDonorAvailability}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              myDonor?.available ? 'bg-emerald-600 text-white' : 'bg-white text-[#172033]'
            }`}
          >
            {myDonor?.available ? 'Available for Alerts' : 'Unavailable'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-gray-200 bg-white">
          <p className="text-xs text-slate-500">Compatible Emergencies</p>
          <p className="text-3xl font-extrabold text-[#D92332] mt-1">{compatCount}</p>
          <button
            onClick={() => navigate('active-requests')}
            className="text-xs font-bold text-[#172033] hover:underline mt-2"
          >
            View Requests
          </button>
        </div>
        <div className="p-5 rounded-2xl border border-gray-200 bg-white">
          <p className="text-xs text-slate-500">Verified Donations</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1">{verifiedCount}</p>
          <button
            onClick={() => navigate('hero-profile')}
            className="text-xs font-bold text-[#172033] hover:underline mt-2"
          >
            Hero History
          </button>
        </div>
        <div className="p-5 rounded-2xl border border-gray-200 bg-white">
          <p className="text-xs text-slate-500">Certificates Issued</p>
          <p className="text-3xl font-extrabold text-[#172033] mt-1">
            {certificates.filter((c) => c.donorId === currentUser.id).length}
          </p>
          <button
            onClick={() => navigate('certificate-preview')}
            className="text-xs font-bold text-[#D92332] hover:underline mt-2"
          >
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}
