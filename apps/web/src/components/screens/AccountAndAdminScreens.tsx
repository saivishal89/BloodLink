'use client';

import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Check,
  Flag,
  Lock,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useBloodLink } from '@/context/BloodLinkContext';
import { BLOOD_GROUPS } from '@/lib/compatibility';
import { BloodGroup, NotificationCategory, UserRole } from '@/types/bloodlink';
import {
  Card,
  DemoModeBanner,
  StatusPill,
} from '@/components/ui/Primitives';

const NOTIFICATION_CATEGORIES: Array<'All' | NotificationCategory> = [
  'All',
  'Emergency blood requests',
  'Donor acceptance',
  'Unit availability updates',
  'Donor cancellation',
  'Donor location/status updates',
  'Donation verification',
  'Certificate generated',
  'General announcements',
];

export function NotificationCenterScreen() {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
  } = useBloodLink();
  const [selectedCat, setSelectedCat] = useState<'All' | NotificationCategory>(
    'All'
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filtered =
    selectedCat === 'All'
      ? notifications
      : notifications.filter((n) => n.category === selectedCat);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] flex items-center gap-2">
            Notification Center
            {unreadCount > 0 && (
              <StatusPill label={`${unreadCount} Unread`} tone="red" />
            )}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            In-app notification history across requests, slots, live status, and
            certificates.
          </p>
        </div>
        <button
          onClick={markAllNotificationsRead}
          className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#172033] inline-flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          Mark All Read
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {NOTIFICATION_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
              selectedCat === cat
                ? 'bg-[#172033] text-white border-[#172033]'
                : 'bg-white text-slate-600 border-gray-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card className="p-8 text-center text-xs text-slate-500">
            No notifications in this category yet.
          </Card>
        ) : (
          filtered.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.isRead ? 'opacity-80' : 'border-l-4 border-l-[#D92332]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusPill label={n.category} tone="neutral" />
                  {!n.isRead && <StatusPill label="New" tone="red" />}
                </div>
                <h2 className="text-sm font-bold text-[#172033]">{n.title}</h2>
                <p className="text-xs text-slate-600">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-semibold"
                  >
                    Mark Read
                  </button>
                )}
                {n.requestId && (
                  <button
                    onClick={() =>
                      navigate('request-details', { requestId: n.requestId })
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
                  >
                    Open Request
                  </button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export function UserProfileScreen() {
  const { currentUser, updateCurrentUser, switchRole, showToast } =
    useBloodLink();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#172033] text-white font-extrabold text-lg flex items-center justify-center">
              {currentUser.avatarInitials}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#172033]">
                {currentUser.fullName}
              </h1>
              <p className="text-xs text-slate-500">
                {currentUser.email} · {currentUser.mobileNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-[#F6F7F9] p-1 rounded-xl border border-gray-200">
            {(['donor', 'requester'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => switchRole(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                  currentUser.activeRole === r
                    ? 'bg-[#D92332] text-white'
                    : 'text-slate-600'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={currentUser.fullName}
              onChange={(e) => updateCurrentUser({ fullName: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Blood Group
            </label>
            <select
              value={currentUser.bloodGroup}
              onChange={(e) =>
                updateCurrentUser({ bloodGroup: e.target.value as BloodGroup })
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
              City
            </label>
            <input
              type="text"
              value={currentUser.city}
              onChange={(e) => updateCurrentUser({ city: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Preferred Service Area
            </label>
            <input
              type="text"
              value={currentUser.preferredServiceArea}
              onChange={(e) =>
                updateCurrentUser({ preferredServiceArea: e.target.value })
              }
              className="w-full rounded-xl border border-gray-200 bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            showToast('Profile Updated', 'Changes saved in Demo Mode.', 'success')
          }
          className="px-5 py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
        >
          Save Changes
        </button>
      </Card>
    </div>
  );
}

export function SettingsScreen() {
  const {
    currentUser,
    donors,
    detectUserLocation,
    requestAccountDeletion,
    showToast,
  } = useBloodLink();
  const myDonor = donors.find((d) => d.userId === currentUser.id);
  const [pushOn, setPushOn] = useState(myDonor?.notificationPrefs.push ?? true);
  const [emailOn, setEmailOn] = useState(myDonor?.notificationPrefs.email ?? true);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl font-extrabold text-[#172033]">
        Privacy, Notifications &amp; Settings
      </h1>

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#D92332]" />
          Notification Preferences
        </h2>
        <label className="flex items-center justify-between text-xs">
          <span>Emergency Push &amp; In-App Alerts</span>
          <input
            type="checkbox"
            checked={pushOn}
            onChange={(e) => {
              setPushOn(e.target.checked);
              showToast('Preference Updated', 'Push preference saved (Demo).', 'info');
            }}
            className="w-4 h-4 accent-[#D92332]"
          />
        </label>
        <label className="flex items-center justify-between text-xs">
          <span>Email Verification &amp; Certificate Receipts</span>
          <input
            type="checkbox"
            checked={emailOn}
            onChange={(e) => setEmailOn(e.target.checked)}
            className="w-4 h-4 accent-[#D92332]"
          />
        </label>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#D92332]" />
          Privacy &amp; Location Consent (India Data Protection)
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          BloodLink collects location only with explicit permission, restricts
          patient contact details from public feeds, and ends live tracking
          automatically once a donation closes.
        </p>
        <button
          type="button"
          onClick={detectUserLocation}
          className="px-4 py-2 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-bold text-[#172033]"
        >
          {currentUser.locationPermissionGranted
            ? 'Refresh Browser Location Consent'
            : 'Enable Browser Location Consent'}
        </button>

        <div className="pt-4 border-t border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#D92332]">
              Account Deletion &amp; Data Erasure
            </p>
            <p className="text-[11px] text-slate-500">
              Status: {currentUser.accountStatus}
            </p>
          </div>
          <button
            type="button"
            onClick={requestAccountDeletion}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-[#D92332] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Request Account Deletion
          </button>
        </div>
      </Card>
    </div>
  );
}

export function AdminDashboardScreen() {
  const {
    users,
    donors,
    requests,
    donations,
    verifications,
    certificates,
    auditLogs,
    flagFakeRequest,
    toggleUserSuspension,
    navigate,
  } = useBloodLink();

  const totalUnitsRequired = requests.reduce((acc, r) => acc + r.unitsRequired, 0);
  const totalUnitsArranged = requests.reduce((acc, r) => acc + r.unitsArranged, 0);
  const verifiedDonationsCount = donations.filter(
    (d) => d.verificationState === 'Approved'
  ).length;
  const pendingVerCount = verifications.filter(
    (v) => v.status === 'Pending'
  ).length;
  const completedReqCount = requests.filter(
    (r) => r.status === 'fulfilled'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Administrator Dashboard
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Platform analytics, request moderation, user governance, donation
            verifications, and audit logs.
          </p>
        </div>
        <StatusPill label="Role-Based Access Control (Demo)" tone="navy" />
      </div>

      {/* Analytics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Donors', value: donors.length },
          {
            label: 'Active Requests',
            value: requests.filter(
              (r) => r.status === 'broadcasting' || r.status === 'partially_fulfilled'
            ).length,
          },
          { label: 'Units Required', value: totalUnitsRequired },
          { label: 'Units Arranged', value: totalUnitsArranged },
          { label: 'Verified Donations', value: verifiedDonationsCount },
          { label: 'Pending Verify', value: pendingVerCount },
          { label: 'Completed Reqs', value: completedReqCount },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-3.5">
            <p className="text-[11px] font-semibold text-slate-500">
              {kpi.label}
            </p>
            <p className="text-xl font-extrabold text-[#172033] mt-1 tabular-nums">
              {kpi.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Blood Requests & Fake Request Moderation */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033]">
            Blood Requests &amp; Fraud Moderation
          </h2>
          <div className="space-y-2.5">
            {requests.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#172033]">
                    {r.bloodGroup} ({r.unitsArranged}/{r.unitsRequired}U) ·{' '}
                    {r.hospitalName}
                  </p>
                  <p className="text-slate-500">
                    Status: {r.status} · Source: {r.sourceType}
                  </p>
                </div>
                {r.status !== 'flagged' ? (
                  <button
                    onClick={() => flagFakeRequest(r.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-red-50 text-[#D92332] border border-red-200 font-bold inline-flex items-center gap-1"
                  >
                    <Flag className="w-3 h-3" />
                    Flag Fake
                  </button>
                ) : (
                  <StatusPill label="Flagged" tone="red" />
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Registered Users Governance */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033]">
            Registered Users &amp; Donor Accounts
          </h2>
          <div className="space-y-2.5">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#172033]">
                    {u.fullName} ({u.bloodGroup})
                  </p>
                  <p className="text-slate-500">
                    Role: {u.activeRole} · Status: {u.accountStatus}
                  </p>
                </div>
                <button
                  onClick={() => toggleUserSuspension(u.id)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-bold text-[#172033]"
                >
                  {u.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                </button>
              </div>
            ))}
          </div>
        </Card>

        {/* Donation Verifications & Certificates */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Donation Verification &amp; Certificate Records
          </h2>
          <div className="space-y-2.5">
            {verifications.map((v) => (
              <div
                key={v.id}
                className="p-3 rounded-xl bg-[#F6F7F9] border border-gray-200 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#172033]">
                    {v.donorName} ({v.bloodGroup}) · {v.donationReference}
                  </p>
                  <p className="text-slate-500">
                    {v.hospitalName} · {v.status}
                  </p>
                </div>
                <button
                  onClick={() =>
                    navigate('donation-verification', { donationId: v.donationId })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#172033] text-white font-bold"
                >
                  Review
                </button>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 pt-1">
            Total Issued Certificates: {certificates.length}
          </p>
        </Card>

        {/* Audit Logs */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#D92332]" />
            Admin Audit Logs
          </h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs"
              >
                <span className="font-bold text-[#D92332] mr-1.5">
                  [{log.action}]
                </span>
                <span className="font-semibold text-[#172033]">
                  {log.actorName}:
                </span>{' '}
                <span className="text-slate-600">{log.details}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
