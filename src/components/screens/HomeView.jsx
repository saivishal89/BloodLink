import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BellRing,
  Camera,
  ChevronRight,
  Clock,
  Droplet,
  MapPin,
  Navigation,
  PlusCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import { BLOOD_GROUPS, isDonorCompatible } from '../../utils/compatibility';
import { haversineDistanceKm } from '../../utils/geo';
import { StatusBadge, UnitDots, UrgencyTag } from '../ui/BloodLinkUi';

export function HomeView() {
  const {
    currentUser,
    requests,
    donors,
    donations,
    notifications,
    statusHistory,
    certificates,
    auditLogs,
    updateCurrentUser,
    toggleMyDonorAvailability,
    detectUserLocation,
    firestoreError,
    notificationPermission,
    enablePhoneAlerts,
    navigate,
  } = useBloodLink();

  // Persistent cloud activity derived from Firestore-synced collections (never lost on refresh/update)
  const recentActivity = React.useMemo(() => {
    const items = [];
    for (const log of auditLogs || []) {
      items.push({
        id: `aud_${log.id}`,
        text: log.details,
        timestamp: log.timestamp,
      });
    }
    for (const r of requests || []) {
      if (r.requesterId === currentUser.id) {
        items.push({
          id: `req_${r.id}`,
          text: `Requested ${r.bloodGroup} (${r.unitsRequired}U) at ${r.hospitalName}`,
          timestamp: r.createdAt,
        });
      }
    }
    for (const d of donations || []) {
      if (d.donorId === currentUser.id || d.requesterId === currentUser.id) {
        items.push({
          id: `don_${d.id}`,
          text: `${d.donorName} · ${d.status} at ${d.hospitalName}`,
          timestamp: d.verifiedAt || d.completedAt || d.acceptedAt,
        });
      }
    }
    for (const n of notifications || []) {
      items.push({
        id: `not_${n.id}`,
        text: n.title,
        timestamp: n.createdAt,
      });
    }
    for (const h of statusHistory || []) {
      items.push({
        id: `hist_${h.id}`,
        text: `${h.status}: ${h.note}`,
        timestamp: h.timestamp,
      });
    }
    const seen = new Set();
    return items
      .filter((i) => i.timestamp && i.text && !seen.has(i.id) && seen.add(i.id))
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
      .slice(0, 5);
  }, [auditLogs, requests, donations, notifications, statusHistory, currentUser.id]);

  const myDonor = donors.find((d) => d.userId === currentUser.id);
  const activeRequests = requests.filter(
    (r) => r.status === 'broadcasting' || r.status === 'partially_fulfilled'
  );
  const myActiveDonations = donations.filter(
    (d) => d.donorId === currentUser.id && d.status !== 'Verified' && !d.cancelledAt
  );
  const myRequests = requests.filter((r) => r.requesterId === currentUser.id);
  const verifiedDonationsCount = donations.filter(
    (d) => d.donorId === currentUser.id && d.verificationState === 'Approved'
  ).length;

  return (
    <div className="space-y-8">
      {firestoreError && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-4 flex items-start gap-3 text-xs text-amber-950"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Cloud Firestore Setup Needed</p>
            <p className="mt-0.5 leading-relaxed">{firestoreError}</p>
          </div>
        </div>
      )}

      {notificationPermission === 'default' && (
        <div className="rounded-2xl bg-[#FDF2F3] border border-red-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-[#172033]">
            <BellRing className="w-4 h-4 text-[#D92332] shrink-0" />
            <span>
              Enable phone/browser emergency alerts to get notified instantly when someone posts a blood request.
            </span>
          </div>
          <button
            type="button"
            onClick={enablePhoneAlerts}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#D92332] text-white font-bold text-center"
          >
            Enable Alerts
          </button>
        </div>
      )}

      {/* Asymmetric Executive Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-[#172033] text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={detectUserLocation}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white bg-white/10 px-3 py-1 rounded-full"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
                {currentUser.preferredServiceArea}, {currentUser.city}
              </button>
              <span className="text-xs font-semibold text-emerald-400">
                {activeRequests.length} active emergencies nearby
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-5">
              Hello, {currentUser.fullName}!
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-xl leading-relaxed">
              Every Drop Counts. Every Life Matters. Start a blood request, scan a
              WhatsApp slip with AI, or respond to a compatible patient nearby.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-7">
            <button
              onClick={() => navigate('manual-request')}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              Request Blood
            </button>
            <button
              onClick={() => navigate('ai-scanner')}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white text-[#172033] hover:bg-slate-100 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Camera className="w-4 h-4 text-[#D92332]" />
              Upload Blood Request
            </button>
            <button
              onClick={() => navigate('active-requests')}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 border border-white/15"
            >
              <Search className="w-4 h-4" />
              Find Blood Donors
            </button>
          </div>
        </div>

        {/* Right: Donor Readiness Compact Panel */}
        <div className="lg:col-span-4 bg-[#F6F7F9] border border-gray-200 rounded-3xl p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Donor Readiness
              </span>
              <h2 className="text-base font-extrabold text-[#172033]">
                {currentUser.bloodGroup} · {myDonor?.available ? 'Ready' : 'Paused'}
              </h2>
            </div>
            <button
              type="button"
              onClick={toggleMyDonorAvailability}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                myDonor?.available
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-gray-300'
              }`}
            >
              {myDonor?.available ? 'Available' : 'Paused'}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {BLOOD_GROUPS.map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => updateCurrentUser({ bloodGroup: bg })}
                className={`py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  currentUser.bloodGroup === bg
                    ? 'bg-[#D92332] text-white border-[#D92332]'
                    : 'bg-white text-[#172033] border-gray-200 hover:border-gray-300'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-gray-200 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-500 block">Verified Impact</span>
              <strong className="text-[#172033]">
                {verifiedDonationsCount} Donation(s) · {certificates.length} Certificate(s)
              </strong>
            </div>
            <button
              type="button"
              onClick={() => navigate('hero-profile')}
              className="text-[#D92332] font-bold hover:underline inline-flex items-center gap-0.5"
            >
              Hero <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Editorial Split: Left List Feed + Right Live Context */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Active Requests Hairline Table/List */}
        <div className="lg:col-span-8 space-y-6">
          <div className="border border-gray-200 rounded-2xl bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#172033]">
                  Emergency &amp; Nearby Blood Requests
                </h2>
                <p className="text-sm text-slate-500">
                  Matched using medically validated compatibility &amp; distance
                </p>
              </div>
              <button
                onClick={() => navigate('active-requests')}
                className="text-sm font-bold text-[#D92332] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                All requests <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-gray-100">
              {activeRequests.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-bold text-[#172033]">
                    No active blood requests right now
                  </p>
                  <p className="text-xs text-slate-500">
                    When you or any signed-in member publishes a blood request, it appears here live across all phones.
                  </p>
                </div>
              ) : (
                activeRequests.map((req) => {
                  const dist =
                    haversineDistanceKm(currentUser.lat, currentUser.lng, req.lat, req.lng) ?? 3.2;
                  const compatible = isDonorCompatible(currentUser.bloodGroup, req.bloodGroup);
                  const remaining = Math.max(req.unitsRequired - req.unitsArranged, 0);

                  return (
                    <div
                      key={req.id}
                      className="p-5 hover:bg-[#F6F7F9]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-[#FDF2F3] border border-red-200 text-[#D92332] font-extrabold text-base flex items-center justify-center shrink-0">
                          {req.bloodGroup}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <UrgencyTag urgency={req.urgency} />
                            {compatible && <StatusBadge label="Compatible" tone="green" />}
                            <span className="text-xs text-slate-500 tabular-nums">
                              {dist} km away
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-[#172033]">
                            {req.hospitalName}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3">
                            <UnitDots arranged={req.unitsArranged} required={req.unitsRequired} />
                            <span className="text-xs text-slate-500">
                              By {req.requiredDate} {req.requiredTime}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                          onClick={() => navigate('request-details', { requestId: req.id })}
                          className={`px-3 py-2.5 sm:py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-[#172033] hover:bg-gray-50 ${
                            remaining > 0 ? '' : 'col-span-2'
                          }`}
                        >
                          Details
                        </button>
                        {remaining > 0 && (
                          <button
                            onClick={() => navigate('donor-acceptance', { requestId: req.id })}
                            className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
                          >
                            I Can Donate
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Donations & My Requests Split */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-gray-200 rounded-2xl p-5 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-[#D92332]" />
                  My Active Donations
                </h3>
                <button
                  onClick={() => navigate('donor-dashboard')}
                  className="text-xs font-bold text-[#D92332] hover:underline"
                >
                  Donor Hub
                </button>
              </div>
              {myActiveDonations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Accept a compatible request above to begin live donor tracking.
                </p>
              ) : (
                myActiveDonations.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#172033]">{d.hospitalName}</p>
                      <p className="text-slate-500">{d.status}</p>
                    </div>
                    <button
                      onClick={() => navigate('donor-tracking', { donationId: d.id })}
                      className="font-bold text-[#D92332] hover:underline"
                    >
                      Track
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="border border-gray-200 rounded-2xl p-5 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                  <Droplet className="w-4 h-4 text-[#D92332]" />
                  My Blood Requests
                </h3>
                <button
                  onClick={() => navigate('requester-tracking')}
                  className="text-xs font-bold text-[#D92332] hover:underline"
                >
                  Track Donors
                </button>
              </div>
              {myRequests.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No requests published under {currentUser.fullName} yet.
                </p>
              ) : (
                myRequests.slice(0, 2).map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-[#172033]">
                      {r.bloodGroup} · {r.patientName}
                    </span>
                    <span className="font-bold text-[#D92332]">
                      {r.unitsArranged}/{r.unitsRequired}U
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Editorial Rail: Donors + Activity + Hero */}
        <div className="lg:col-span-4 space-y-6">
          <div className="border border-gray-200 rounded-2xl bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h2 className="text-sm font-extrabold text-[#172033]">
                Available Registered Donors
              </h2>
              <p className="text-[11px] text-slate-500">
                Contact numbers masked for donor privacy
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              {donors.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Registered BloodLink members appear here as they sign in.
                </div>
              ) : (
                donors.map((d) => {
                  const dist =
                    haversineDistanceKm(currentUser.lat, currentUser.lng, d.lat, d.lng);
                  return (
                    <div key={d.id} className="px-5 py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-lg bg-[#F6F7F9] border border-gray-200 text-xs font-extrabold text-[#D92332] flex items-center justify-center">
                          {d.bloodGroup}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#172033] flex items-center gap-1">
                            {d.fullName}
                            {d.accountVerified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {d.serviceArea || d.city || 'Nearby'}
                            {dist !== null ? ` · ~${dist} km` : ''}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label={d.available ? 'Active' : 'Away'}
                        tone={d.available ? 'green' : 'neutral'}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#D92332]" />
              Recent Activity
            </h2>
            <div className="space-y-2.5">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Your real-time Firestore requests, donations, and alerts appear here permanently.
                </p>
              ) : (
                recentActivity.map((log) => (
                  <div key={log.id} className="text-xs border-l-2 border-[#D92332] pl-3">
                    <p className="font-medium text-[#172033]">{log.text}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(log.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => navigate('hero-profile')}
            className="w-full p-5 rounded-2xl bg-[#FFFDF8] border border-amber-200 text-left hover:border-amber-300 transition-colors flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-extrabold text-[#172033] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#D92332]" />
                Hero Achievements &amp; Certificates
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                View badges &amp; download verified PDFs
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </section>
    </div>
  );
}
