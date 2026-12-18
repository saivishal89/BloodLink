'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  AdminAuditLogEntity,
  AiExtractionResult,
  BloodGroup,
  BloodRequestEntity,
  CertificateEntity,
  DonationEntity,
  DonationJourneyStatus,
  DonationStatusHistoryEntity,
  DonorProfileEntity,
  LocationSessionEntity,
  NotificationCategory,
  NotificationEntity,
  RequestUnitEntity,
  ScreenId,
  UrgencyLevel,
  UserEntity,
  UserRole,
  VerificationRecordEntity,
  VerificationState,
} from '@/types/bloodlink';
import {
  SEED_AUDIT_LOGS,
  SEED_CERTIFICATES,
  SEED_CURRENT_USER,
  SEED_DONATIONS,
  SEED_DONORS,
  SEED_LOCATION_SESSIONS,
  SEED_NOTIFICATIONS,
  SEED_REQUESTS,
  SEED_REQUEST_UNITS,
  SEED_STATUS_HISTORY,
  SEED_USERS,
  SEED_VERIFICATIONS,
} from '@/data/mockData';
import { isDonorCompatible } from '@/lib/compatibility';
import {
  estimateEtaMinutes,
  getBrowserLocation,
  haversineDistanceKm,
} from '@/lib/geo';

export interface DraftRequestInput {
  patientName: string;
  bloodGroup: BloodGroup;
  unitsRequired: number;
  hospitalName: string;
  hospitalAddress: string;
  city: string;
  lat: number;
  lng: number;
  reason: string;
  requiredDate: string;
  requiredTime: string;
  urgency: UrgencyLevel;
  contactName: string;
  contactNumber: string;
  additionalInstructions: string;
  sourceType: 'manual' | 'ai_scanner';
  uploadedImagePreview?: string;
}

interface ToastState {
  title: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface BloodLinkContextValue {
  screen: ScreenId;
  navigate: (screen: ScreenId, opts?: { requestId?: string; donationId?: string; certId?: string }) => void;
  isAuthenticated: boolean;
  currentUser: UserEntity;
  users: UserEntity[];
  donors: DonorProfileEntity[];
  requests: BloodRequestEntity[];
  requestUnits: RequestUnitEntity[];
  donations: DonationEntity[];
  statusHistory: DonationStatusHistoryEntity[];
  locationSessions: LocationSessionEntity[];
  notifications: NotificationEntity[];
  certificates: CertificateEntity[];
  verifications: VerificationRecordEntity[];
  auditLogs: AdminAuditLogEntity[];
  selectedRequestId: string;
  selectedDonationId: string;
  selectedCertificateId: string;
  draftRequest: DraftRequestInput;
  setDraftRequest: React.Dispatch<React.SetStateAction<DraftRequestInput>>;
  aiExtraction: AiExtractionResult | null;
  setAiExtraction: React.Dispatch<React.SetStateAction<AiExtractionResult | null>>;
  uploadedScanPreview: string | null;
  setUploadedScanPreview: React.Dispatch<React.SetStateAction<string | null>>;
  toast: ToastState | null;
  dismissToast: () => void;
  showToast: (title: string, message: string, tone?: 'success' | 'error' | 'info') => void;
  loginDemo: (role?: UserRole) => void;
  logoutDemo: () => void;
  switchRole: (role: UserRole) => void;
  updateCurrentUser: (patch: Partial<UserEntity>) => void;
  toggleMyDonorAvailability: () => void;
  detectUserLocation: () => Promise<void>;
  publishDraftRequest: () => BloodRequestEntity;
  acceptRequestUnit: (requestId: string) => void;
  cancelDonationAssignment: (donationId: string, reason?: string) => void;
  advanceDonationStatus: (donationId: string, nextStatus: DonationJourneyStatus) => void;
  reportDonationIssue: (donationId: string, reason: string) => void;
  toggleLocationConsent: (donationId: string) => void;
  syncDonationLiveGps: (donationId: string) => Promise<void>;
  verifyDonation: (
    donationId: string,
    decision: VerificationState,
    verifierName: string,
    referenceId: string,
    notes: string
  ) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  flagFakeRequest: (requestId: string) => void;
  toggleUserSuspension: (userId: string) => void;
  requestAccountDeletion: () => void;
}

const DEFAULT_DRAFT: DraftRequestInput = {
  patientName: '',
  bloodGroup: 'B+',
  unitsRequired: 1,
  hospitalName: 'Apollo Hospitals, Jubilee Hills',
  hospitalAddress: 'Road No. 72, Film Nagar, Jubilee Hills',
  city: 'Hyderabad',
  lat: 17.4156,
  lng: 78.4092,
  reason: '',
  requiredDate: new Date().toISOString().slice(0, 10),
  requiredTime: '18:00',
  urgency: 'urgent',
  contactName: 'Arjun Reddy',
  contactNumber: '+91 98490 45120',
  additionalInstructions: '',
  sourceType: 'manual',
};

const BloodLinkContext = createContext<BloodLinkContextValue | null>(null);

export function BloodLinkProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreen] = useState<ScreenId>('landing');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<UserEntity>(SEED_CURRENT_USER);
  const [users, setUsers] = useState<UserEntity[]>(SEED_USERS);
  const [donors, setDonors] = useState<DonorProfileEntity[]>(SEED_DONORS);
  const [requests, setRequests] = useState<BloodRequestEntity[]>(SEED_REQUESTS);
  const [requestUnits, setRequestUnits] = useState<RequestUnitEntity[]>(SEED_REQUEST_UNITS);
  const [donations, setDonations] = useState<DonationEntity[]>(SEED_DONATIONS);
  const [statusHistory, setStatusHistory] = useState<DonationStatusHistoryEntity[]>(SEED_STATUS_HISTORY);
  const [locationSessions, setLocationSessions] = useState<LocationSessionEntity[]>(SEED_LOCATION_SESSIONS);
  const [notifications, setNotifications] = useState<NotificationEntity[]>(SEED_NOTIFICATIONS);
  const [certificates, setCertificates] = useState<CertificateEntity[]>(SEED_CERTIFICATES);
  const [verifications, setVerifications] = useState<VerificationRecordEntity[]>(SEED_VERIFICATIONS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntity[]>(SEED_AUDIT_LOGS);

  const [selectedRequestId, setSelectedRequestId] = useState<string>('req_01');
  const [selectedDonationId, setSelectedDonationId] = useState<string>('don_rec_01');
  const [selectedCertificateId, setSelectedCertificateId] = useState<string>('cert_01');
  const [draftRequest, setDraftRequest] = useState<DraftRequestInput>(DEFAULT_DRAFT);
  const [aiExtraction, setAiExtraction] = useState<AiExtractionResult | null>(null);
  const [uploadedScanPreview, setUploadedScanPreview] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (
    title: string,
    message: string,
    tone: 'success' | 'error' | 'info' = 'info'
  ) => {
    setToast({ title, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.title === title ? null : prev));
    }, 4500);
  };

  const pushNotification = (
    category: NotificationCategory,
    title: string,
    message: string,
    links?: { requestId?: string; donationId?: string }
  ) => {
    const newNotif: NotificationEntity = {
      id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      recipientUserId: currentUser.id,
      category,
      title,
      message,
      requestId: links?.requestId,
      donationId: links?.donationId,
      channel: 'in_app',
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const appendAudit = (action: string, targetEntity: string, details: string) => {
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        action,
        actorName: currentUser.fullName,
        actorRole: currentUser.activeRole,
        targetEntity,
        details,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const navigate = (
    nextScreen: ScreenId,
    opts?: { requestId?: string; donationId?: string; certId?: string }
  ) => {
    if (opts?.requestId) setSelectedRequestId(opts.requestId);
    if (opts?.donationId) setSelectedDonationId(opts.donationId);
    if (opts?.certId) setSelectedCertificateId(opts.certId);
    setScreen(nextScreen);
  };

  const loginDemo = (role?: UserRole) => {
    setIsAuthenticated(true);
    if (role) {
      setCurrentUser((prev) => ({ ...prev, activeRole: role }));
    }
    setScreen('home');
  };

  const logoutDemo = () => {
    setIsAuthenticated(false);
    setScreen('login');
  };

  const switchRole = (role: UserRole) => {
    setCurrentUser((prev) => ({ ...prev, activeRole: role }));
    if (role === 'admin') {
      setScreen('admin-dashboard');
    } else if (role === 'donor') {
      setScreen('donor-dashboard');
    } else {
      setScreen('home');
    }
    showToast('Role Switched', `Active view set to ${role.toUpperCase()}.`, 'info');
  };

  const updateCurrentUser = (patch: Partial<UserEntity>) => {
    setCurrentUser((prev) => {
      const updated = { ...prev, ...patch, updatedAt: new Date().toISOString() };
      setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)));
      setDonors((list) =>
        list.map((d) =>
          d.userId === updated.id
            ? {
                ...d,
                fullName: updated.fullName,
                bloodGroup: updated.bloodGroup,
                city: updated.city,
                serviceArea: updated.preferredServiceArea,
              }
            : d
        )
      );
      return updated;
    });
  };

  const toggleMyDonorAvailability = () => {
    setDonors((prev) =>
      prev.map((d) => {
        if (d.userId !== currentUser.id) return d;
        const nextAvail = !d.available;
        showToast(
          nextAvail ? 'Donor Alerts Enabled' : 'Donor Availability Paused',
          nextAvail
            ? `You can now receive compatible alerts for ${d.bloodGroup}.`
            : 'Emergency broadcast alerts paused.',
          'info'
        );
        return { ...d, available: nextAvail, updatedAt: new Date().toISOString() };
      })
    );
  };

  const detectUserLocation = async () => {
    try {
      const coords = await getBrowserLocation();
      updateCurrentUser({
        locationPermissionGranted: true,
        lat: coords.lat,
        lng: coords.lng,
      });
      setDonors((prev) =>
        prev.map((d) =>
          d.userId === currentUser.id
            ? { ...d, lat: coords.lat, lng: coords.lng }
            : d
        )
      );
      showToast(
        'Browser GPS Permission Granted',
        `Detected coordinates: ${coords.lat}, ${coords.lng}`,
        'success'
      );
    } catch (err) {
      showToast(
        'Location Not Accessed',
        err instanceof Error ? err.message : 'Using demo city zone coordinates.',
        'error'
      );
    }
  };

  const publishDraftRequest = (): BloodRequestEntity => {
    const reqId = `req_${Date.now()}`;
    const matchedDonors = donors.filter(
      (d) =>
        d.available &&
        isDonorCompatible(d.bloodGroup, draftRequest.bloodGroup)
    );
    const nowIso = new Date().toISOString();
    const newReq: BloodRequestEntity = {
      id: reqId,
      requesterId: currentUser.id,
      requesterName: currentUser.fullName,
      patientName: draftRequest.patientName || 'Patient',
      bloodGroup: draftRequest.bloodGroup,
      unitsRequired: draftRequest.unitsRequired,
      unitsArranged: 0,
      hospitalName: draftRequest.hospitalName,
      hospitalAddress: draftRequest.hospitalAddress,
      city: draftRequest.city,
      lat: draftRequest.lat,
      lng: draftRequest.lng,
      reason: draftRequest.reason || 'Urgent clinical requirement',
      requiredDate: draftRequest.requiredDate,
      requiredTime: draftRequest.requiredTime,
      urgency: draftRequest.urgency,
      contactName: draftRequest.contactName,
      contactNumber: draftRequest.contactNumber,
      additionalInstructions: draftRequest.additionalInstructions,
      sourceType: draftRequest.sourceType,
      uploadedImagePreview: draftRequest.uploadedImagePreview,
      status: 'broadcasting',
      notifiedDonorCount: Math.max(matchedDonors.length * 12, 8),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newUnits: RequestUnitEntity[] = Array.from(
      { length: draftRequest.unitsRequired },
      (_, idx) => ({
        id: `${reqId}_unit_${idx + 1}`,
        requestId: reqId,
        unitNumber: idx + 1,
        status: 'open',
        reservedByDonorId: null,
        donationId: null,
        updatedAt: nowIso,
      })
    );

    setRequests((prev) => [newReq, ...prev]);
    setRequestUnits((prev) => [...newUnits, ...prev]);
    setSelectedRequestId(reqId);
    pushNotification(
      'Emergency blood requests',
      `BLOOD NEEDED – ${newReq.urgency.toUpperCase()} (${newReq.bloodGroup})`,
      `${newReq.unitsRequired} unit(s) at ${newReq.hospitalName}, ${newReq.city}. Notified ${newReq.notifiedDonorCount} compatible donors (in-app demo).`,
      { requestId: reqId }
    );
    appendAudit(
      'REQUEST_PUBLISHED',
      `blood_requests/${reqId}`,
      `Published ${newReq.bloodGroup} (${newReq.unitsRequired}U) via ${newReq.sourceType}.`
    );
    return newReq;
  };

  const acceptRequestUnit = (requestId: string) => {
    const req = requests.find((r) => r.id === requestId);
    if (!req) return;

    const alreadyActive = donations.find(
      (d) =>
        d.requestId === requestId &&
        d.donorId === currentUser.id &&
        d.status !== 'Verified' &&
        d.cancelledAt === null
    );
    if (alreadyActive) {
      setSelectedDonationId(alreadyActive.id);
      setScreen('donor-tracking');
      return;
    }

    const openUnit = requestUnits.find(
      (u) => u.requestId === requestId && u.status === 'open'
    );
    if (!openUnit) {
      showToast(
        'All Units Already Reserved',
        'Donors have already reserved all required units for this request.',
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const donationId = `don_${Date.now()}`;
    const newDonation: DonationEntity = {
      id: donationId,
      requestId,
      unitId: openUnit.id,
      donorId: currentUser.id,
      donorName: currentUser.fullName,
      donorAvatarInitials: currentUser.avatarInitials,
      donorBloodGroup: currentUser.bloodGroup,
      donorPhoneMasked: `${currentUser.mobileNumber.slice(0, 9)} •••${currentUser.mobileNumber.slice(-2)}`,
      requesterId: req.requesterId,
      hospitalName: req.hospitalName,
      hospitalAddress: req.hospitalAddress,
      hospitalLat: req.lat,
      hospitalLng: req.lng,
      status: 'Donor Accepted',
      verificationState: 'Pending',
      acceptedAt: nowIso,
      completedAt: null,
      verifiedAt: null,
      cancelledAt: null,
      failureReason: null,
      updatedAt: nowIso,
    };

    const dist = haversineDistanceKm(
      currentUser.lat ?? 17.4486,
      currentUser.lng ?? 78.3908,
      req.lat,
      req.lng
    );

    const newLocSession: LocationSessionEntity = {
      id: `loc_${Date.now()}`,
      donationId,
      donorId: currentUser.id,
      consentGranted: false,
      isLiveBrowserGps: false,
      isActive: false,
      currentLat: null,
      currentLng: null,
      distanceRemainingKm: dist,
      etaMinutes: estimateEtaMinutes(dist),
      startedAt: nowIso,
      endedAt: null,
      updatedAt: nowIso,
    };

    const nextArranged = Math.min(req.unitsArranged + 1, req.unitsRequired);
    const allArranged = nextArranged >= req.unitsRequired;

    setRequestUnits((prev) =>
      prev.map((u) =>
        u.id === openUnit.id
          ? {
              ...u,
              status: 'reserved',
              reservedByDonorId: currentUser.id,
              donationId,
              updatedAt: nowIso,
            }
          : u
      )
    );
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              unitsArranged: nextArranged,
              status: allArranged ? 'fulfilled' : 'partially_fulfilled',
              updatedAt: nowIso,
            }
          : r
      )
    );
    setDonations((prev) => [newDonation, ...prev]);
    setStatusHistory((prev) => [
      {
        id: `hist_${Date.now()}`,
        donationId,
        status: 'Donor Accepted',
        note: `Reserved Unit ${openUnit.unitNumber} of ${req.unitsRequired}`,
        actorName: currentUser.fullName,
        timestamp: nowIso,
      },
      ...prev,
    ]);
    setLocationSessions((prev) => [newLocSession, ...prev]);

    pushNotification(
      'Donor acceptance',
      req.unitsRequired === 1 ? 'DONOR FOUND!' : 'Donor Accepted Your Request',
      req.unitsRequired === 1
        ? `A donor (${currentUser.fullName}) has accepted this request. Thank you to everyone who responded.`
        : `${currentUser.fullName} reserved 1 unit. Units Arranged: ${nextArranged}/${req.unitsRequired}.`,
      { requestId, donationId }
    );

    if (allArranged) {
      pushNotification(
        'Unit availability updates',
        'BloodLink Update: All Required Units Arranged',
        'Donors have been found for all required units. Thank you to everyone who responded.',
        { requestId }
      );
    }

    appendAudit(
      'ATOMIC_UNIT_RESERVED',
      `request_units/${openUnit.id}`,
      `${currentUser.fullName} reserved unit ${openUnit.unitNumber}/${req.unitsRequired}.`
    );

    setSelectedDonationId(donationId);
    setScreen('donor-tracking');
    showToast(
      'Unit Slot Reserved',
      `Unit ${openUnit.unitNumber} of ${req.unitsRequired} reserved. Tracking screen opened.`,
      'success'
    );
  };

  const cancelDonationAssignment = (
    donationId: string,
    reason = 'Donor cancelled availability'
  ) => {
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;
    const nowIso = new Date().toISOString();

    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? { ...d, cancelledAt: nowIso, failureReason: reason, updatedAt: nowIso }
          : d
      )
    );
    setRequestUnits((prev) =>
      prev.map((u) =>
        u.id === target.unitId
          ? { ...u, status: 'open', reservedByDonorId: null, donationId: null, updatedAt: nowIso }
          : u
      )
    );
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== target.requestId) return r;
        const nextArranged = Math.max(0, r.unitsArranged - 1);
        return {
          ...r,
          unitsArranged: nextArranged,
          status: nextArranged === 0 ? 'broadcasting' : 'partially_fulfilled',
          updatedAt: nowIso,
        };
      })
    );
    setLocationSessions((prev) =>
      prev.map((l) =>
        l.donationId === donationId
          ? { ...l, isActive: false, consentGranted: false, currentLat: null, currentLng: null, endedAt: nowIso }
          : l
      )
    );
    setStatusHistory((prev) => [
      {
        id: `hist_${Date.now()}`,
        donationId,
        status: 'Cancelled',
        note: reason,
        actorName: currentUser.fullName,
        timestamp: nowIso,
      },
      ...prev,
    ]);
    pushNotification(
      'Donor cancellation',
      'Donor Cancelled — Slot Re-Opened',
      `Reserved unit for ${target.hospitalName} was released and broadcasting resumed.`,
      { requestId: target.requestId, donationId }
    );
    appendAudit(
      'SLOT_RELEASED_ON_CANCELLATION',
      `donations/${donationId}`,
      `${reason}. Unit returned to open pool.`
    );
    showToast(
      'Reservation Cancelled',
      'Unit released and vacancy broadcast resumed.',
      'info'
    );
  };

  const advanceDonationStatus = (
    donationId: string,
    nextStatus: DonationJourneyStatus
  ) => {
    if (nextStatus === 'Verified') {
      showToast(
        'Verification Required',
        'Only an authorized requester, hospital, or admin can mark a donation as Verified.',
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;

    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? {
              ...d,
              status: nextStatus,
              completedAt:
                nextStatus === 'Donation Completed' ? nowIso : d.completedAt,
              updatedAt: nowIso,
            }
          : d
      )
    );

    setStatusHistory((prev) => [
      {
        id: `hist_${Date.now()}`,
        donationId,
        status: nextStatus,
        note:
          nextStatus === 'Donation Completed'
            ? 'Pending verification from requester / hospital representative'
            : `Donor updated status to ${nextStatus}`,
        actorName: currentUser.fullName,
        timestamp: nowIso,
      },
      ...prev,
    ]);

    if (nextStatus === 'Donation Completed') {
      setLocationSessions((prev) =>
        prev.map((l) =>
          l.donationId === donationId
            ? { ...l, isActive: false, consentGranted: false, currentLat: null, currentLng: null, endedAt: nowIso }
            : l
        )
      );
      setVerifications((prev) => {
        if (prev.some((v) => v.donationId === donationId)) return prev;
        return [
          {
            id: `ver_${Date.now()}`,
            donationId,
            requestId: target.requestId,
            donorName: target.donorName,
            bloodGroup: target.donorBloodGroup,
            hospitalName: target.hospitalName,
            donationReference: `BL-REF-${String(Date.now()).slice(-4)}`,
            donationDate: nowIso.slice(0, 10),
            authorizedVerifier: 'Pending Hospital / Requester Sign-off',
            status: 'Pending',
            notes: 'Awaiting hospital confirmation before issuing Digital Hero certificate.',
            updatedAt: nowIso,
          },
          ...prev,
        ];
      });
    }

    pushNotification(
      'Donor location/status updates',
      `Status Update: ${nextStatus}`,
      `${target.donorName} is now "${nextStatus}" for ${target.hospitalName}.`,
      { requestId: target.requestId, donationId }
    );
    showToast('Status Updated', `Journey updated to "${nextStatus}".`, 'success');
  };

  const reportDonationIssue = (donationId: string, reason: string) => {
    const nowIso = new Date().toISOString();
    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? { ...d, failureReason: reason, verificationState: 'Rejected', updatedAt: nowIso }
          : d
      )
    );
    setStatusHistory((prev) => [
      {
        id: `hist_${Date.now()}`,
        donationId,
        status: 'Incomplete / Deferred',
        note: reason,
        actorName: currentUser.fullName,
        timestamp: nowIso,
      },
      ...prev,
    ]);
    cancelDonationAssignment(donationId, `Deferred: ${reason}`);
  };

  const toggleLocationConsent = (donationId: string) => {
    const nowIso = new Date().toISOString();
    setLocationSessions((prev) =>
      prev.map((s) => {
        if (s.donationId !== donationId) return s;
        const nextConsent = !s.consentGranted;
        return {
          ...s,
          consentGranted: nextConsent,
          isActive: nextConsent,
          currentLat: nextConsent ? s.currentLat : null,
          currentLng: nextConsent ? s.currentLng : null,
          endedAt: nextConsent ? null : nowIso,
          updatedAt: nowIso,
        };
      })
    );
  };

  const syncDonationLiveGps = async (donationId: string) => {
    const targetDonation = donations.find((d) => d.id === donationId);
    if (!targetDonation) return;
    try {
      const coords = await getBrowserLocation();
      const dist = haversineDistanceKm(
        coords.lat,
        coords.lng,
        targetDonation.hospitalLat,
        targetDonation.hospitalLng
      );
      const eta = estimateEtaMinutes(dist);
      const nowIso = new Date().toISOString();

      setLocationSessions((prev) =>
        prev.map((s) =>
          s.donationId === donationId
            ? {
                ...s,
                consentGranted: true,
                isLiveBrowserGps: true,
                isActive: true,
                currentLat: coords.lat,
                currentLng: coords.lng,
                distanceRemainingKm: dist,
                etaMinutes: eta,
                updatedAt: nowIso,
              }
            : s
        )
      );
      showToast(
        'Live GPS Coordinates Updated',
        `${dist} km remaining · ETA ~${eta} mins`,
        'success'
      );
    } catch (err) {
      showToast(
        'Browser GPS Unavailable',
        err instanceof Error ? err.message : 'Enable browser location permission to share live GPS.',
        'error'
      );
    }
  };

  const verifyDonation = (
    donationId: string,
    decision: VerificationState,
    verifierName: string,
    referenceId: string,
    notes: string
  ) => {
    const nowIso = new Date().toISOString();
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;

    setVerifications((prev) => {
      const exists = prev.some((v) => v.donationId === donationId);
      const nextRec: VerificationRecordEntity = {
        id: exists ? prev.find((v) => v.donationId === donationId)!.id : `ver_${Date.now()}`,
        donationId,
        requestId: target.requestId,
        donorName: target.donorName,
        bloodGroup: target.donorBloodGroup,
        hospitalName: target.hospitalName,
        donationReference: referenceId,
        donationDate: nowIso.slice(0, 10),
        authorizedVerifier: verifierName,
        status: decision,
        notes,
        updatedAt: nowIso,
      };
      return exists
        ? prev.map((v) => (v.donationId === donationId ? nextRec : v))
        : [nextRec, ...prev];
    });

    if (decision === 'Approved') {
      setDonations((prev) =>
        prev.map((d) =>
          d.id === donationId
            ? {
                ...d,
                status: 'Verified',
                verificationState: 'Approved',
                verifiedAt: nowIso,
                updatedAt: nowIso,
              }
            : d
        )
      );
      setRequestUnits((prev) =>
        prev.map((u) =>
          u.id === target.unitId ? { ...u, status: 'verified', updatedAt: nowIso } : u
        )
      );
      setStatusHistory((prev) => [
        {
          id: `hist_${Date.now()}`,
          donationId,
          status: 'Verified',
          note: `Verified by ${verifierName} (Ref: ${referenceId})`,
          actorName: verifierName,
          timestamp: nowIso,
        },
        ...prev,
      ]);

      const certId = `cert_${Date.now()}`;
      const newCert: CertificateEntity = {
        id: certId,
        certificateNumber: `BL-HERO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
        donationId,
        donorId: target.donorId,
        donorName: target.donorName,
        bloodGroup: target.donorBloodGroup,
        hospitalName: target.hospitalName,
        donationDate: nowIso.slice(0, 10),
        verificationStatus: 'Verified',
        issuedAt: nowIso,
      };
      setCertificates((prev) => [newCert, ...prev]);
      setSelectedCertificateId(certId);

      pushNotification(
        'Certificate generated',
        'Verified! Digital Hero Certificate Issued',
        `${target.donorName}'s donation at ${target.hospitalName} is verified. Certificate ${newCert.certificateNumber} is ready.`,
        { donationId }
      );
      appendAudit(
        'DONATION_VERIFIED_CERT_ISSUED',
        `certificates/${certId}`,
        `Verified donation ${donationId} and issued ${newCert.certificateNumber}.`
      );
      showToast(
        'Donation Verified & Certificate Issued',
        `Certificate ${newCert.certificateNumber} generated.`,
        'success'
      );
    } else {
      setDonations((prev) =>
        prev.map((d) =>
          d.id === donationId
            ? { ...d, verificationState: decision, updatedAt: nowIso }
            : d
        )
      );
      pushNotification(
        'Donation verification',
        `Verification Status: ${decision}`,
        notes || `Verifier marked donation ${donationId} as ${decision}.`,
        { donationId }
      );
      showToast('Verification Updated', `Marked as ${decision}.`, 'info');
    }
  };

  const markNotificationRead = (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const flagFakeRequest = (requestId: string) => {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? { ...r, status: 'flagged', updatedAt: new Date().toISOString() }
          : r
      )
    );
    appendAudit('FAKE_REQUEST_FLAGGED', `blood_requests/${requestId}`, 'Flagged by Administrator.');
    showToast('Request Flagged', 'Request removed from active donor broadcast.', 'info');
  };

  const toggleUserSuspension = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextStatus = u.accountStatus === 'active' ? 'suspended' : 'active';
        appendAudit('USER_STATUS_CHANGED', `users/${userId}`, `Account set to ${nextStatus}.`);
        return { ...u, accountStatus: nextStatus };
      })
    );
  };

  const requestAccountDeletion = () => {
    updateCurrentUser({ accountStatus: 'pending_deletion' });
    appendAudit(
      'ACCOUNT_DELETION_REQUESTED',
      `users/${currentUser.id}`,
      'DPDP account erasure workflow initiated.'
    );
    showToast(
      'Account Deletion Scheduled',
      'Your personal data erasure request has been logged in Demo Mode.',
      'info'
    );
  };

  const value = useMemo<BloodLinkContextValue>(
    () => ({
      screen,
      navigate,
      isAuthenticated,
      currentUser,
      users,
      donors,
      requests,
      requestUnits,
      donations,
      statusHistory,
      locationSessions,
      notifications,
      certificates,
      verifications,
      auditLogs,
      selectedRequestId,
      selectedDonationId,
      selectedCertificateId,
      draftRequest,
      setDraftRequest,
      aiExtraction,
      setAiExtraction,
      uploadedScanPreview,
      setUploadedScanPreview,
      toast,
      dismissToast: () => setToast(null),
      showToast,
      loginDemo,
      logoutDemo,
      switchRole,
      updateCurrentUser,
      toggleMyDonorAvailability,
      detectUserLocation,
      publishDraftRequest,
      acceptRequestUnit,
      cancelDonationAssignment,
      advanceDonationStatus,
      reportDonationIssue,
      toggleLocationConsent,
      syncDonationLiveGps,
      verifyDonation,
      markNotificationRead,
      markAllNotificationsRead,
      flagFakeRequest,
      toggleUserSuspension,
      requestAccountDeletion,
    }),
    [
      screen,
      isAuthenticated,
      currentUser,
      users,
      donors,
      requests,
      requestUnits,
      donations,
      statusHistory,
      locationSessions,
      notifications,
      certificates,
      verifications,
      auditLogs,
      selectedRequestId,
      selectedDonationId,
      selectedCertificateId,
      draftRequest,
      aiExtraction,
      uploadedScanPreview,
      toast,
    ]
  );

  return (
    <BloodLinkContext.Provider value={value}>
      {children}
    </BloodLinkContext.Provider>
  );
}

export function useBloodLink() {
  const ctx = useContext(BloodLinkContext);
  if (!ctx) {
    throw new Error('useBloodLink must be used inside BloodLinkProvider');
  }
  return ctx;
}
