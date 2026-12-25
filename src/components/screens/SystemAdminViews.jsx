import React, { useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Camera,
  Check,
  Flag,
  Lock,
  ShieldCheck,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useBloodLink } from '../../context/BloodLinkContext';
import {
  isAlertSoundEnabled,
  playBloodLinkAlertSound,
  setAlertSoundEnabled,
} from '../../utils/alertSound';
import { BLOOD_GROUPS } from '../../utils/compatibility';
import { compressAvatarToDataUrl } from '../../utils/imageCompress';
import { StatusBadge } from '../ui/BloodLinkUi';

const NOTIF_CATEGORIES = [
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

export function NotificationCenterView() {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate } =
    useBloodLink();
  const [cat, setCat] = useState('All');

  const unread = notifications.filter((n) => !n.isRead).length;
  const list =
    cat === 'All' ? notifications : notifications.filter((n) => n.category === cat);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] flex items-center gap-2">
            Notification Center
            {unread > 0 && <StatusBadge label={`${unread} Unread`} tone="red" />}
          </h1>
          <p className="text-xs text-slate-600">
            In-app history across emergencies, unit reservations, live updates,
            and certificates.
          </p>
        </div>
        <button
          onClick={markAllNotificationsRead}
          className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          Mark All Read
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {NOTIF_CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
              cat === c
                ? 'bg-[#172033] text-white border-[#172033]'
                : 'bg-white text-slate-600 border-gray-200'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="border border-gray-200 rounded-2xl bg-white divide-y divide-gray-100">
        {list.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No notifications in this category.
          </div>
        ) : (
          list.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.isRead ? 'opacity-75' : 'bg-[#FDF2F3]/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge label={n.category} tone="neutral" />
                  {!n.isRead && <StatusBadge label="Unread" tone="red" />}
                </div>
                <h2 className="text-sm font-bold text-[#172033]">{n.title}</h2>
                <p className="text-xs text-slate-600">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    onClick={() => markNotificationRead(n.id)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold"
                  >
                    Read
                  </button>
                )}
                {n.requestId && (
                  <button
                    onClick={() => navigate('request-details', { requestId: n.requestId })}
                    className="px-3 py-1.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
                  >
                    Open
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function UserProfileView() {
  const {
    currentUser,
    certificates,
    updateCurrentUser,
    switchRole,
    navigate,
    showToast,
  } = useBloodLink();
  const profilePhotoRef = useRef(null);
  const myCerts = certificates.filter((c) => c.donorId === currentUser.id);

  const handleProfilePhoto = async (file) => {
    if (!file) return;
    try {
      const compressed = await compressAvatarToDataUrl(file, 180, 0.72);
      await updateCurrentUser({ photoUrl: compressed });
      showToast('Photo Updated', 'Your profile photo has been saved.', 'success');
    } catch (err) {
      showToast(
        'Photo Error',
        err instanceof Error ? err.message : 'Unable to upload profile photo.',
        'error'
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto border border-gray-200 rounded-3xl bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => profilePhotoRef.current?.click()}
            className="relative w-14 h-14 rounded-2xl bg-[#172033] text-white font-extrabold text-lg flex items-center justify-center overflow-hidden shrink-0 border-2 border-[#D92332]/40"
            title="Change profile photo"
          >
            {currentUser.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt={currentUser.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              currentUser.avatarInitials
            )}
            <span className="absolute bottom-0 inset-x-0 bg-[#172033]/75 text-white text-[9px] py-0.5 flex items-center justify-center">
              <Camera className="w-2.5 h-2.5" />
            </span>
          </button>
          <input
            ref={profilePhotoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleProfilePhoto(e.target.files?.[0])}
          />
          <div>
            <h1 className="text-xl font-extrabold text-[#172033]">
              {currentUser.fullName}
            </h1>
            <p className="text-xs text-slate-500">
              {currentUser.email} · {currentUser.mobileNumber}
            </p>
          </div>
        </div>
        <div className="flex gap-1 bg-[#F6F7F9] p-1 rounded-xl border border-gray-200">
          {['donor', 'requester'].map((r) => (
            <button
              key={r}
              onClick={() => switchRole(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                currentUser.activeRole === r ? 'bg-[#D92332] text-white' : 'text-slate-600'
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
            onChange={(e) => updateCurrentUser({ bloodGroup: e.target.value })}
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
        onClick={() => showToast('Profile Saved', 'Your profile changes have been saved.', 'success')}
        className="w-full sm:w-auto px-5 py-3 sm:py-2.5 rounded-xl bg-[#D92332] text-white text-xs font-bold"
      >
        Save Profile
      </button>

      {/* Profile -> My Certificates */}
      <div className="pt-5 border-t border-gray-200 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#172033]">
            My Certificates ({myCerts.length})
          </h2>
          <button
            type="button"
            onClick={() => navigate('hero-profile')}
            className="text-xs font-bold text-[#D92332] hover:underline"
          >
            Hero Profile
          </button>
        </div>
        {myCerts.length === 0 ? (
          <p className="text-xs text-slate-500">
            Verified donation certificates appear here after a completed donation is verified.
          </p>
        ) : (
          <div className="space-y-2.5">
            {myCerts.map((cert) => (
              <div
                key={cert.id}
                className="p-3.5 rounded-xl bg-[#F6F7F9] border border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#172033]">{cert.certificateNumber}</p>
                  <p className="text-slate-500">
                    {cert.hospitalName} · {cert.donationDate} · {cert.bloodGroup}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('certificate-preview', { certId: cert.id })}
                    className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('certificate-download', { certId: cert.id })}
                    className="px-3 py-1.5 rounded-lg bg-[#D92332] text-white font-bold"
                  >
                    PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsView() {
  const {
    currentUser,
    fcmStatus,
    notificationPermission,
    enablePhoneAlerts,
    sendTestPhonePush,
    updateCurrentUser,
    detectUserLocation,
    requestAccountDeletion,
    showToast,
  } = useBloodLink();
  const pushEnabled = currentUser.notificationsEnabled !== false;
  const [soundEnabled, setSoundEnabled] = useState(() => isAlertSoundEnabled());
  const [pushTesting, setPushTesting] = useState(false);
  const [pushDiag, setPushDiag] = useState(null);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-2xl font-extrabold text-[#172033]">
        Settings &amp; Privacy
      </h1>

      <div className="border border-gray-200 rounded-2xl bg-white p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#D92332]" />
            Notification Preferences (100 km Radius)
          </h2>
          <StatusBadge
            label={
              fcmStatus === 'registered'
                ? 'FCM Push Active'
                : fcmStatus === 'missing_vapid_key'
                  ? 'VAPID Key Unset'
                  : `Push: ${notificationPermission}`
            }
            tone={fcmStatus === 'registered' ? 'green' : 'amber'}
          />
        </div>
        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span>Receive compatible emergency alerts within 100 km</span>
          <input
            type="checkbox"
            checked={pushEnabled}
            onChange={async (e) => {
              await updateCurrentUser({ notificationsEnabled: e.target.checked });
              showToast(
                'Updated',
                e.target.checked
                  ? 'Emergency alerts enabled.'
                  : 'Opted out of emergency alerts.',
                'info'
              );
            }}
            className="w-4 h-4 accent-[#D92332]"
          />
        </label>
        <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <Volume2 className="w-4 h-4 text-[#D92332]" />
            <span>Custom BloodLink emergency alert sound</span>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                setSoundEnabled(e.target.checked);
                setAlertSoundEnabled(e.target.checked);
                if (e.target.checked) playBloodLinkAlertSound({ urgent: true, force: true });
              }}
              className="w-4 h-4 accent-[#D92332]"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const played = playBloodLinkAlertSound({ urgent: true, force: true });
              showToast(
                played ? 'Playing Alert Sound' : 'Audio Blocked',
                played
                  ? 'This custom chime plays whenever a live blood request alert arrives.'
                  : 'Tap once on the screen or raise media volume to hear the alert chime.',
                played ? 'info' : 'error'
              );
            }}
            className="px-3 py-1.5 rounded-lg border border-gray-200 bg-[#F6F7F9] hover:bg-gray-200 font-bold text-[#172033]"
          >
            Test Sound
          </button>
        </div>
        <div className="pt-2 border-t border-gray-100 space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {notificationPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={enablePhoneAlerts}
                className="px-4 py-2 rounded-xl bg-[#D92332] text-white text-xs font-bold"
              >
                {fcmStatus === 'registered'
                  ? 'Refresh Push Token'
                  : 'Enable Device Push Notifications'}
              </button>
            )}
            <button
              type="button"
              disabled={pushTesting}
              onClick={async () => {
                setPushTesting(true);
                setPushDiag(null);
                try {
                  const res = await sendTestPhonePush();
                  setPushDiag(res);
                  showToast(
                    res.ok ? 'Test Push Sent' : 'Test Push Failed',
                    res.message,
                    res.ok ? 'success' : 'error'
                  );
                } finally {
                  setPushTesting(false);
                }
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-[#172033] text-white text-xs font-bold disabled:opacity-60"
            >
              {pushTesting ? 'Testing Push...' : 'Send Test Phone Notification'}
            </button>
          </div>
          {pushDiag && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold ${
                pushDiag.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-[#D92332]'
              }`}
            >
              {pushDiag.message}
            </div>
          )}
        </div>
      </div>

      <div className="border border-gray-200 rounded-2xl bg-white p-6 space-y-4">
        <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#D92332]" />
          Location Consent &amp; Data Protection
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Location is accessed only with explicit consent, patient numbers are
          masked publicly, and live sharing stops automatically on completion.
        </p>
        <button
          onClick={detectUserLocation}
          className="px-4 py-2 rounded-xl bg-[#F6F7F9] border border-gray-200 text-xs font-bold"
        >
          {currentUser.locationPermissionGranted
            ? 'Refresh Browser Location'
            : 'Enable Browser Location'}
        </button>
        <div className="pt-4 border-t border-gray-200 flex items-center justify-between">
          <span className="text-xs font-bold text-[#D92332]">
            Account Status: {currentUser.accountStatus}
          </span>
          <button
            onClick={requestAccountDeletion}
            className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-[#D92332] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardView() {
  const {
    currentUser,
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

  if (currentUser.activeRole !== 'admin') {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-gray-200 bg-white p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FDF2F3] text-[#D92332] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-extrabold text-[#172033]">Administrator Access Required</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          This view is restricted to verified administrators with MFA/RBAC claims on the server.
        </p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="px-4 py-2.5 rounded-xl bg-[#172033] text-white text-xs font-bold"
        >
          Return to Home
        </button>
      </div>
    );
  }

  const totalUnitsRequired = requests.reduce((a, r) => a + r.unitsRequired, 0);
  const totalUnitsArranged = requests.reduce((a, r) => a + r.unitsArranged, 0);
  const verifiedDonationsCount = donations.filter(
    (d) => d.verificationState === 'Approved'
  ).length;
  const pendingVerCount = verifications.filter((v) => v.status === 'Pending').length;
  const completedReqCount = requests.filter((r) => r.status === 'fulfilled').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033]">
            Administrator Dashboard
          </h1>
          <p className="text-xs text-slate-600">
            Users, donor accounts, fake request moderation, verifications, and
            audit logs.
          </p>
        </div>
        <StatusBadge label="RBAC Admin Console (Demo)" tone="navy" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Donors', value: donors.length },
          {
            label: 'Active Reqs',
            value: requests.filter(
              (r) => r.status === 'broadcasting' || r.status === 'partially_fulfilled'
            ).length,
          },
          { label: 'Units Req', value: totalUnitsRequired },
          { label: 'Units Arr', value: totalUnitsArranged },
          { label: 'Verified', value: verifiedDonationsCount },
          { label: 'Pending Ver', value: pendingVerCount },
          { label: 'Completed', value: completedReqCount },
        ].map((k) => (
          <div key={k.label} className="p-3.5 rounded-2xl border border-gray-200 bg-white">
            <p className="text-[11px] text-slate-500">{k.label}</p>
            <p className="text-xl font-extrabold text-[#172033] mt-1 tabular-nums">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033]">
            Requests &amp; Fake Request Moderation
          </h2>
          {requests.map((r) => (
            <div
              key={r.id}
              className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold text-[#172033]">
                  {r.bloodGroup} ({r.unitsArranged}/{r.unitsRequired}U) · {r.hospitalName}
                </p>
                <p className="text-slate-500">Status: {r.status}</p>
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
                <StatusBadge label="Flagged" tone="red" />
              )}
            </div>
          ))}
        </div>

        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033]">
            Users &amp; Donor Accounts
          </h2>
          {users.map((u) => (
            <div
              key={u.id}
              className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold text-[#172033]">
                  {u.fullName} ({u.bloodGroup})
                </p>
                <p className="text-slate-500">
                  {u.activeRole} · {u.accountStatus}
                </p>
              </div>
              <button
                onClick={() => toggleUserSuspension(u.id)}
                className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 font-bold"
              >
                {u.accountStatus === 'active' ? 'Suspend' : 'Activate'}
              </button>
            </div>
          ))}
        </div>

        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Verifications &amp; Certificates ({certificates.length})
          </h2>
          {verifications.map((v) => (
            <div
              key={v.id}
              className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2 text-xs"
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

        <div className="border border-gray-200 rounded-2xl bg-white p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#D92332]" />
            Admin Audit Logs
          </h2>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-2.5 rounded-xl bg-[#F6F7F9] text-xs">
                <strong className="text-[#D92332] mr-1">[{log.action}]</strong>
                <strong>{log.actorName}:</strong> {log.details}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
