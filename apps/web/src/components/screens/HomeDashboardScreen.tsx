'use client';

import React from 'react';
import {
  Activity,
  Award,
  Camera,
  ChevronRight,
  Clock,
  Droplet,
  HeartHandshake,
  MapPin,
  Navigation,
  PlusCircle,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { Card, StatusPill, UrgencyBadge } from '@/components/ui/Primitives';
import { haversineDistanceKm } from '@/lib/geo';
import { isDonorCompatible } from '@/lib/compatibility';

export function HomeDashboardScreen() {
  const {
    currentUser,
    requests,
    donors,
    donations,
    certificates,
    auditLogs,
    navigate,
  } = useBloodLink();

  const activeEmergencies = requests.filter(
    (r) =>
      r.status === 'broadcasting' || r.status === 'partially_fulfilled'
  );
  const myRequests = requests.filter((r) => r.requesterId === currentUser.id);
  const myActiveDonations = donations.filter(
    (d) =>
      d.donorId === currentUser.id &&
      d.status !== 'Verified' &&
      d.cancelledAt === null
  );
  const verifiedDonationsCount = donations.filter(
    (d) => d.donorId === currentUser.id && d.verificationState === 'Approved'
  ).length;
  const availableDonors = donors.filter((d) => d.available);

  return (
    <div className="space-y-6">
      {/* Greeting & Main Emergency CTAs */}
      <section className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#D92332]" />
              {currentUser.preferredServiceArea}, {currentUser.city}
            </p>
            <h1 className="text-2xl font-extrabold text-[#172033] mt-1">
              Hello, {currentUser.fullName}!
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Every Drop Counts. Every Life Matters. Coordinate requests or
              respond to compatible emergencies nearby.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill label={`Blood Group: ${currentUser.bloodGroup}`} tone="red" />
            <StatusPill
              label={`${verifiedDonationsCount} Verified Donation(s)`}
              tone="green"
            />
          </div>
        </div>

        {/* 3 Prominent CTA Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
          <button
            onClick={() => navigate('manual-request')}
            className="p-4 rounded-2xl bg-[#D92332] hover:bg-[#B91C28] text-white text-left transition-colors shadow-sm"
          >
            <PlusCircle className="w-5 h-5 mb-2" />
            <div className="text-sm font-bold">Request Blood</div>
            <div className="text-[11px] text-red-100 mt-0.5">
              Create a verified manual request
            </div>
          </button>

          <button
            onClick={() => navigate('ai-scanner')}
            className="p-4 rounded-2xl bg-[#172033] hover:bg-[#25324D] text-white text-left transition-colors shadow-sm"
          >
            <Camera className="w-5 h-5 mb-2" />
            <div className="text-sm font-bold">Upload Blood Request</div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              AI scanner for WhatsApp / hospital slips
            </div>
          </button>

          <button
            onClick={() => navigate('active-requests')}
            className="p-4 rounded-2xl bg-[#F6F7F9] hover:bg-gray-200 text-[#172033] text-left border border-gray-200 transition-colors"
          >
            <Search className="w-5 h-5 mb-2 text-[#D92332]" />
            <div className="text-sm font-bold">Find Blood Donors</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Browse requests &amp; compatible donors
            </div>
          </button>
        </div>
      </section>

      {/* Impact & Active Donations Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-500">
            Active Emergencies
          </p>
          <p className="text-2xl font-extrabold text-[#172033] mt-1 tabular-nums">
            {activeEmergencies.length}
          </p>
          <p className="text-[11px] text-[#D92332] font-semibold mt-1">
            Broadcasting now
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-500">
            Available Registered Donors
          </p>
          <p className="text-2xl font-extrabold text-[#172033] mt-1 tabular-nums">
            {availableDonors.length}
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold mt-1">
            Demo donor pool
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-500">
            Donation Impact
          </p>
          <p className="text-2xl font-extrabold text-[#172033] mt-1 tabular-nums">
            {verifiedDonationsCount * 3} Lives
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            From {verifiedDonationsCount} verified donation(s)
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-500">
            Hero Achievements
          </p>
          <p className="text-2xl font-extrabold text-[#172033] mt-1 tabular-nums">
            {certificates.filter((c) => c.donorId === currentUser.id).length}
          </p>
          <button
            onClick={() => navigate('hero-profile')}
            className="text-[11px] text-[#D92332] font-bold hover:underline mt-1"
          >
            View Certificates →
          </button>
        </Card>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Active & Nearby Blood Requests */}
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#172033]">
                Active &amp; Nearby Blood Requests
              </h2>
              <button
                onClick={() => navigate('active-requests')}
                className="text-xs font-bold text-[#D92332] hover:underline inline-flex items-center gap-1"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {activeEmergencies.map((req) => {
                const dist = haversineDistanceKm(
                  currentUser.lat,
                  currentUser.lng,
                  req.lat,
                  req.lng
                );
                const compatible = isDonorCompatible(
                  currentUser.bloodGroup,
                  req.bloodGroup
                );
                const remaining = Math.max(
                  req.unitsRequired - req.unitsArranged,
                  0
                );

                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-[#D92332] text-white font-extrabold text-base flex items-center justify-center shrink-0">
                        {req.bloodGroup}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <UrgencyBadge urgency={req.urgency} />
                          {compatible && (
                            <StatusPill label="Compatible with You" tone="green" />
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-[#172033] mt-1">
                          {req.hospitalName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {dist} km away · Required by {req.requiredDate} {req.requiredTime}
                        </p>
                        <p className="text-xs font-semibold text-[#172033] mt-1">
                          Units: {req.unitsArranged}/{req.unitsRequired} arranged ·{' '}
                          <span className="text-[#D92332]">
                            {remaining} remaining
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() =>
                          navigate('request-details', { requestId: req.id })
                        }
                        className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-[#172033] hover:bg-gray-100"
                      >
                        View Details
                      </button>
                      <button
                        onClick={() =>
                          navigate('donor-acceptance', { requestId: req.id })
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#D92332] hover:bg-[#B91C28] text-white text-xs font-bold"
                      >
                        I Can Donate
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* My Active Donations & My Blood Requests */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-[#D92332]" />
                  My Active Donations
                </h2>
                <button
                  onClick={() => navigate('donor-dashboard')}
                  className="text-xs font-bold text-[#D92332] hover:underline"
                >
                  Donor Hub
                </button>
              </div>
              {myActiveDonations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No active donor journeys right now. Respond to a compatible
                  request above.
                </p>
              ) : (
                myActiveDonations.map((don) => (
                  <div
                    key={don.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#172033]">
                        {don.hospitalName}
                      </span>
                      <StatusPill label={don.status} tone="navy" />
                    </div>
                    <button
                      onClick={() =>
                        navigate('donor-tracking', { donationId: don.id })
                      }
                      className="text-xs font-bold text-[#D92332] hover:underline"
                    >
                      Open Live Tracking →
                    </button>
                  </div>
                ))
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 text-[#D92332]" />
                  My Blood Requests
                </h2>
                <button
                  onClick={() => navigate('requester-tracking')}
                  className="text-xs font-bold text-[#D92332] hover:underline"
                >
                  Track Donors
                </button>
              </div>
              {myRequests.length === 0 ? (
                <p className="text-xs text-slate-500">
                  You have not published a request under this account yet.
                </p>
              ) : (
                myRequests.slice(0, 2).map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>
                        {r.bloodGroup} · {r.patientName}
                      </span>
                      <span className="text-[#D92332]">
                        {r.unitsArranged}/{r.unitsRequired} Units
                      </span>
                    </div>
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>

        {/* Right Column: Available Donors, Recent Activity & Achievements */}
        <div className="space-y-5">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#D92332]" />
              Available Registered Donors
            </h2>
            <p className="text-[11px] text-slate-500">
              Phone numbers are protected and masked publicly.
            </p>
            <div className="space-y-2.5">
              {donors.map((d) => {
                const dist = haversineDistanceKm(
                  currentUser.lat,
                  currentUser.lng,
                  d.lat,
                  d.lng
                );
                return (
                  <div
                    key={d.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-white border border-gray-200 font-extrabold text-xs text-[#D92332] flex items-center justify-center">
                        {d.bloodGroup}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-[#172033] flex items-center gap-1">
                          {d.fullName}
                          {d.accountVerified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {d.serviceArea} · ~{dist} km ·{' '}
                          {d.lastDonationDate
                            ? `Last: ${d.lastDonationDate}`
                            : 'No prior record'}
                        </div>
                      </div>
                    </div>
                    <StatusPill
                      label={d.available ? 'Available' : 'Unavailable'}
                      tone={d.available ? 'green' : 'neutral'}
                    />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#D92332]" />
              Recent Activity
            </h2>
            <div className="space-y-2">
              {auditLogs.slice(0, 3).map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs"
                >
                  <p className="font-semibold text-[#172033]">{log.details}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#D92332]" />
                Hero Achievements
              </h2>
              <button
                onClick={() => navigate('hero-profile')}
                className="text-xs font-bold text-[#D92332] hover:underline"
              >
                Open
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Verified donations unlock official badges &amp; downloadable Digital
              Hero PDF certificates.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
