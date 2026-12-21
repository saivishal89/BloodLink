import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
} from '../data/masterSeed';
import { isDonorCompatible } from '../utils/compatibility';
import {
  estimateEtaMinutes,
  getBrowserLocation,
  haversineDistanceKm,
} from '../utils/geo';
import { logger } from '../utils/logger';
import { sanitizePhone, sanitizeText } from '../utils/sanitize';
import {
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  isFirebaseConfigured,
  mapFirebaseAuthError,
  onSnapshot,
  query,
  requestBrowserAlertPermission,
  resetUserPassword,
  runTransaction,
  setDoc,
  signInUser as firebaseSignInUser,
  signInWithGoogle,
  signOutFirebase,
  signUpUser as firebaseSignUpUser,
  subscribeToAuthState,
  triggerDeviceAlert,
  updateDoc,
  where,
  writeBatch,
} from '../lib/firebase';

const EMPTY_CURRENT_USER = {
  id: '',
  fullName: 'BloodLink User',
  avatarInitials: 'BL',
  photoUrl: '',
  bloodGroup: 'O+',
  mobileNumber: '',
  email: '',
  city: 'Set Location',
  preferredServiceArea: 'Nearby',
  emergencyContact: '',
  activeRole: 'donor',
  canActAsBoth: true,
  locationPermissionGranted: false,
  lat: null,
  lng: null,
  accountStatus: 'active',
  profileCompleted: false,
};

function makeDefaultDraft(user) {
  return {
    patientName: '',
    bloodGroup: 'B+',
    unitsRequired: 1,
    hospitalName: '',
    hospitalAddress: '',
    city: user?.city && user.city !== 'Set Location' ? user.city : '',
    lat: user?.lat ?? 17.4156,
    lng: user?.lng ?? 78.4092,
    reason: '',
    requiredDate: new Date().toISOString().slice(0, 10),
    requiredTime: '18:00',
    urgency: 'urgent',
    contactName: user?.fullName && user.fullName !== 'BloodLink User' ? user.fullName : '',
    contactNumber: user?.mobileNumber || '',
    additionalInstructions: '',
    sourceType: 'manual',
    uploadedImagePreview: null,
    clientRequestId: `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  };
}

const PUBLIC_AUTH_SCREENS = new Set(['splash', 'landing', 'login', 'signup']);

function computeInitials(name, email) {
  const safe = sanitizeText(name || email?.split('@')[0] || 'BL', 120);
  const parts = safe.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return safe.slice(0, 2).toUpperCase() || 'BL';
}

function sortByIsoDesc(list, field = 'createdAt') {
  return [...list].sort((a, b) =>
    String(b?.[field] || '').localeCompare(String(a?.[field] || ''))
  );
}

function mergeById(existing, incoming) {
  const map = new Map((existing || []).map((item) => [item.id, item]));
  for (const item of incoming || []) {
    if (item && item.id) {
      map.set(item.id, { ...(map.get(item.id) || {}), ...item });
    }
  }
  return Array.from(map.values());
}

function withTimeout(promise, ms = 5000, label = 'Network request') {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), ms)
    ),
  ]);
}

const IS_DEV_SERVER = Boolean(import.meta.env?.DEV);

async function fetchRelayStore() {
  if (!IS_DEV_SERVER) return null;
  try {
    const res = await fetch('/api/sync', { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function postRelayStore(payload) {
  if (!IS_DEV_SERVER) return null;
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const BloodLinkContext = createContext(null);

export function BloodLinkProvider({ children }) {
  const liveMode = isFirebaseConfigured;

  const [screen, setScreen] = useState(liveMode ? 'login' : 'home');
  const [currentUser, setCurrentUser] = useState(
    liveMode ? EMPTY_CURRENT_USER : SEED_CURRENT_USER
  );
  const [users, setUsers] = useState(liveMode ? [] : SEED_USERS);
  const [donors, setDonors] = useState(liveMode ? [] : SEED_DONORS);
  const [requests, setRequests] = useState(liveMode ? [] : SEED_REQUESTS);
  const [requestUnits, setRequestUnits] = useState(liveMode ? [] : SEED_REQUEST_UNITS);
  const [donations, setDonations] = useState(liveMode ? [] : SEED_DONATIONS);
  const [statusHistory, setStatusHistory] = useState(liveMode ? [] : SEED_STATUS_HISTORY);
  const [locationSessions, setLocationSessions] = useState(
    liveMode ? [] : SEED_LOCATION_SESSIONS
  );
  const [notifications, setNotifications] = useState(liveMode ? [] : SEED_NOTIFICATIONS);
  const [certificates, setCertificates] = useState(liveMode ? [] : SEED_CERTIFICATES);
  const [verifications, setVerifications] = useState(liveMode ? [] : SEED_VERIFICATIONS);
  const [auditLogs, setAuditLogs] = useState(liveMode ? [] : SEED_AUDIT_LOGS);

  const [selectedRequestId, setSelectedRequestId] = useState(liveMode ? '' : 'req_01');
  const [selectedDonationId, setSelectedDonationId] = useState(liveMode ? '' : 'don_rec_01');
  const [selectedCertificateId, setSelectedCertificateId] = useState(liveMode ? '' : 'cert_01');
  const [draftRequest, setDraftRequest] = useState(() =>
    makeDefaultDraft(liveMode ? EMPTY_CURRENT_USER : SEED_CURRENT_USER)
  );
  const [aiExtraction, setAiExtraction] = useState(null);
  const [aiSourceSample, setAiSourceSample] = useState(null);
  const [uploadedScanPreview, setUploadedScanPreview] = useState(null);
  const [toast, setToast] = useState(null);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(liveMode);
  const [firestoreError, setFirestoreError] = useState('');
  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const toastTimerRef = useRef(null);
  const seenNotifIdsRef = useRef(new Set());
  const notifBootstrappedRef = useRef(false);
  const publishingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (title, message, tone = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ title, message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  // Clear all user/demo state whenever a user signs out in Firebase mode
  const resetLiveState = () => {
    setUsers([]);
    setDonors([]);
    setRequests([]);
    setRequestUnits([]);
    setDonations([]);
    setStatusHistory([]);
    setLocationSessions([]);
    setNotifications([]);
    setCertificates([]);
    setVerifications([]);
    setAuditLogs([]);
    setSelectedRequestId('');
    setSelectedDonationId('');
    setSelectedCertificateId('');
    setCurrentUser(EMPTY_CURRENT_USER);
    setDraftRequest(makeDefaultDraft(EMPTY_CURRENT_USER));
    seenNotifIdsRef.current = new Set();
    notifBootstrappedRef.current = false;
  };

  // Subscribe to Firebase Auth & sync Firestore user/donor profile + live collections
  useEffect(() => {
    if (!liveMode || !db) return undefined;

    let unsubscribers = [];
    const clearListeners = () => {
      unsubscribers.forEach((u) => {
        try {
          u();
        } catch {
          // ignore unsubscribe cleanup error
        }
      });
      unsubscribers = [];
    };

    const unsubAuth = subscribeToAuthState(async (user) => {
      clearListeners();
      setFirebaseUser(user);

      if (!user) {
        resetLiveState();
        setFirestoreError('');
        setAuthLoading(false);
        setScreen((prev) => (PUBLIC_AUTH_SCREENS.has(prev) ? prev : 'login'));
        return;
      }

      setFirestoreError('');
      const fallbackName = sanitizeText(
        user.displayName || user.email?.split('@')[0] || 'BloodLink User',
        120
      );
      const nowIso = new Date().toISOString();
      const baseUser = {
        ...EMPTY_CURRENT_USER,
        id: user.uid,
        fullName: fallbackName,
        avatarInitials: computeInitials(fallbackName, user.email),
        email: user.email || '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const baseDonor = {
        id: user.uid,
        userId: user.uid,
        fullName: baseUser.fullName,
        bloodGroup: baseUser.bloodGroup || 'O+',
        city: baseUser.city || 'Set Location',
        serviceArea: baseUser.preferredServiceArea || 'Nearby',
        available: true,
        accountVerified: true,
        lat: null,
        lng: null,
        updatedAt: nowIso,
      };

      // Never block UI loading screen behind slow/blocked network calls
      setCurrentUser(baseUser);
      setDraftRequest((prev) => ({
        ...prev,
        contactName: baseUser.fullName,
      }));
      setScreen((prev) => (PUBLIC_AUTH_SCREENS.has(prev) ? 'home' : prev));
      setAuthLoading(false);

      const applyRelaySnapshot = (store) => {
        if (!store) return;
        if (Array.isArray(store.donors)) {
          setDonors((prev) => sortByIsoDesc(mergeById(prev, store.donors), 'updatedAt'));
        }
        if (Array.isArray(store.requests)) {
          setRequests((prev) => sortByIsoDesc(mergeById(prev, store.requests), 'createdAt'));
        }
        if (Array.isArray(store.requestUnits)) {
          setRequestUnits((prev) => mergeById(prev, store.requestUnits));
        }
        if (Array.isArray(store.donations)) {
          const mine = store.donations.filter(
            (d) => d.donorId === user.uid || d.requesterId === user.uid
          );
          setDonations((prev) => sortByIsoDesc(mergeById(prev, mine), 'acceptedAt'));
        }
        if (Array.isArray(store.statusHistory)) {
          setStatusHistory((prev) =>
            sortByIsoDesc(mergeById(prev, store.statusHistory), 'timestamp')
          );
        }
        if (Array.isArray(store.locationSessions)) {
          const visible = store.locationSessions.filter(
            (l) => l.donorId === user.uid || (l.consentGranted && l.isActive)
          );
          setLocationSessions((prev) => mergeById(prev, visible));
        }
        if (Array.isArray(store.verifications)) {
          setVerifications((prev) =>
            sortByIsoDesc(mergeById(prev, store.verifications), 'updatedAt')
          );
        }
        if (Array.isArray(store.certificates)) {
          const ownCerts = store.certificates.filter((c) => c.donorId === user.uid);
          setCertificates((prev) => sortByIsoDesc(mergeById(prev, ownCerts), 'issuedAt'));
        }
        if (Array.isArray(store.notifications)) {
          const myNotifs = sortByIsoDesc(
            store.notifications.filter((n) => n.recipientUserId === user.uid),
            'createdAt'
          );
          if (!notifBootstrappedRef.current) {
            myNotifs.forEach((n) => seenNotifIdsRef.current.add(n.id));
            notifBootstrappedRef.current = true;
          } else {
            for (const n of myNotifs) {
              if (!seenNotifIdsRef.current.has(n.id)) {
                seenNotifIdsRef.current.add(n.id);
                if (!n.isRead) {
                  showToast(n.title, n.message, 'info');
                  triggerDeviceAlert(n.title, n.message);
                  try {
                    navigator.vibrate?.([180, 90, 180]);
                  } catch {
                    // ignore vibration unsupported
                  }
                }
              }
            }
          }
          setNotifications((prev) => sortByIsoDesc(mergeById(prev, myNotifs), 'createdAt'));
        }
      };

      // Sync signed-in user to LAN relay and start fast multi-account polling in Vite dev only
      if (IS_DEV_SERVER) {
        postRelayStore({ donors: [baseDonor] }).then((store) => applyRelaySnapshot(store));
        const pollTimer = setInterval(() => {
          fetchRelayStore().then((store) => applyRelaySnapshot(store));
        }, 2500);
        unsubscribers.push(() => clearInterval(pollTimer));
      }

      // Background Firestore profile sync (never hangs boot)
      (async () => {
        try {
          const userRef = doc(db, 'users', user.uid);
          const donorRef = doc(db, 'donors', user.uid);
          const userSnap = await withTimeout(getDoc(userRef), 5000, 'Profile fetch');
          let resolvedUser = baseUser;
          let needsSetup = false;

          if (userSnap.exists()) {
            resolvedUser = { ...baseUser, ...userSnap.data(), id: user.uid };
            needsSetup = resolvedUser.profileCompleted === false;
          } else {
            needsSetup = true;
            await withTimeout(setDoc(userRef, resolvedUser, { merge: true }), 5000, 'Profile save');
          }

          const donorSnap = await withTimeout(getDoc(donorRef), 5000, 'Donor fetch');
          const resolvedDonor = donorSnap.exists()
            ? { ...baseDonor, ...donorSnap.data(), id: user.uid }
            : {
                ...baseDonor,
                fullName: resolvedUser.fullName,
                bloodGroup: resolvedUser.bloodGroup || 'O+',
                city: resolvedUser.city || 'Set Location',
                serviceArea: resolvedUser.preferredServiceArea || 'Nearby',
                lat: resolvedUser.lat ?? null,
                lng: resolvedUser.lng ?? null,
              };
          if (!donorSnap.exists()) {
            await withTimeout(setDoc(donorRef, resolvedDonor), 5000, 'Donor save');
          }

          setCurrentUser(resolvedUser);
          postRelayStore({ donors: [resolvedDonor] });
          setDraftRequest((prev) => ({
            ...prev,
            city:
              resolvedUser.city && resolvedUser.city !== 'Set Location'
                ? resolvedUser.city
                : prev.city,
            contactName: resolvedUser.fullName,
            contactNumber: resolvedUser.mobileNumber || prev.contactNumber,
          }));
          if (needsSetup) {
            setScreen((prev) => (prev === 'home' ? 'profile-setup' : prev));
          }
        } catch (err) {
          logger.error('firestore_profile_sync_error', err);
          const code = err?.code || '';
          if (code === 'permission-denied') {
            setFirestoreError(
              'Firestore permission denied. Paste firestore.rules in Firebase Console -> Firestore Database -> Rules.'
            );
          } else if (code === 'failed-precondition' || code === 'unavailable') {
            setFirestoreError(
              'Cloud Firestore is not reachable yet (using local server live sync in the meantime). Create Firestore Database in Firebase Console.'
            );
          }
        }
      })();

      const handleSnapError = (label) => (err) => {
        logger.error(`firestore_listener_${label}`, err);
        if (
          err?.code === 'permission-denied' ||
          err?.code === 'failed-precondition' ||
          err?.code === 'unavailable'
        ) {
          setFirestoreError(
            'Cloud Firestore not ready (using local live sync). Create Firestore Database in Firebase Console and publish firestore.rules.'
          );
        }
      };

      // 1. Live Blood Requests (visible to ALL signed-in users across phones)
      unsubscribers.push(
        onSnapshot(
          collection(db, 'blood_requests'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setRequests((prev) => sortByIsoDesc(mergeById(prev, list), 'createdAt'));
            }
          },
          handleSnapError('blood_requests')
        )
      );

      // 2. Live Request Units (atomic slot dots)
      unsubscribers.push(
        onSnapshot(
          collection(db, 'request_units'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setRequestUnits((prev) => mergeById(prev, list));
            }
          },
          handleSnapError('request_units')
        )
      );

      // 3. Live Registered Donors (real logged-in users, no fake seed names)
      unsubscribers.push(
        onSnapshot(
          collection(db, 'donors'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setDonors((prev) => sortByIsoDesc(mergeById(prev, list), 'updatedAt'));
            }
          },
          handleSnapError('donors')
        )
      );

      // 4. Live Real-Time Notifications for THIS signed-in user
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'notifications'), where('recipientUserId', '==', user.uid)),
          (snap) => {
            const list = sortByIsoDesc(
              snap.docs.map((d) => ({ ...d.data(), id: d.id })),
              'createdAt'
            );
            if (!notifBootstrappedRef.current) {
              list.forEach((n) => seenNotifIdsRef.current.add(n.id));
              notifBootstrappedRef.current = true;
            } else {
              for (const n of list) {
                if (!seenNotifIdsRef.current.has(n.id)) {
                  seenNotifIdsRef.current.add(n.id);
                  if (!n.isRead) {
                    showToast(n.title, n.message, 'info');
                    triggerDeviceAlert(n.title, n.message);
                    try {
                      navigator.vibrate?.([180, 90, 180]);
                    } catch {
                      // ignore vibration unsupported
                    }
                  }
                }
              }
            }
            if (list.length > 0) {
              setNotifications((prev) => sortByIsoDesc(mergeById(prev, list), 'createdAt'));
            }
          },
          handleSnapError('notifications')
        )
      );

      // 5. Donations scoped to user (as donor OR requester)
      let donorDonations = [];
      let requesterDonations = [];
      const mergeDonations = () => {
        const list = [...donorDonations, ...requesterDonations];
        if (list.length > 0) {
          setDonations((prev) => sortByIsoDesc(mergeById(prev, list), 'acceptedAt'));
        }
      };

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'donations'), where('donorId', '==', user.uid)),
          (snap) => {
            donorDonations = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeDonations();
          },
          handleSnapError('donations_donor')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'donations'), where('requesterId', '==', user.uid)),
          (snap) => {
            requesterDonations = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeDonations();
          },
          handleSnapError('donations_requester')
        )
      );

      // 6. Status history, active location sessions, verifications, and owner certificates
      unsubscribers.push(
        onSnapshot(
          collection(db, 'status_history'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setStatusHistory((prev) => sortByIsoDesc(mergeById(prev, list), 'timestamp'));
            }
          },
          handleSnapError('status_history')
        )
      );

      let myLocs = [];
      let activeLocs = [];
      const mergeLocs = () => {
        const list = [...myLocs, ...activeLocs];
        if (list.length > 0) {
          setLocationSessions((prev) => mergeById(prev, list));
        }
      };

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'location_sessions'), where('donorId', '==', user.uid)),
          (snap) => {
            myLocs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeLocs();
          },
          handleSnapError('location_self')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'location_sessions'), where('isActive', '==', true)),
          (snap) => {
            activeLocs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeLocs();
          },
          handleSnapError('location_active')
        )
      );

      unsubscribers.push(
        onSnapshot(
          collection(db, 'verifications'),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setVerifications((prev) => sortByIsoDesc(mergeById(prev, list), 'updatedAt'));
            }
          },
          handleSnapError('verifications')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'certificates'), where('donorId', '==', user.uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            if (list.length > 0) {
              setCertificates((prev) => sortByIsoDesc(mergeById(prev, list), 'issuedAt'));
            }
          },
          handleSnapError('certificates')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, [liveMode]);

  const pushNotification = async (
    category,
    title,
    message,
    links = {},
    recipientUserId = currentUser.id
  ) => {
    const notifId = `not_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newNotif = {
      id: notifId,
      recipientUserId: recipientUserId || 'local',
      category,
      title,
      message,
      requestId: links.requestId || null,
      donationId: links.donationId || null,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    if (liveMode && db && recipientUserId) {
      try {
        await setDoc(doc(db, 'notifications', notifId), newNotif);
      } catch (err) {
        logger.error('firestore_notification_write_error', err);
      }
      return;
    }

    setNotifications((prev) => [newNotif, ...prev]);
  };

  const appendAudit = async (action, targetEntity, details) => {
    const logEntry = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      action,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
      actorRole: currentUser.activeRole,
      targetEntity,
      details,
      timestamp: new Date().toISOString(),
    };

    setAuditLogs((prev) => [logEntry, ...prev]);
    if (liveMode && db && currentUser.id) {
      try {
        await setDoc(doc(db, 'audit_logs', logEntry.id), logEntry);
      } catch {
        // Non-fatal if audit write is admin-restricted
      }
    }
  };

  const navigate = (nextScreen, opts = {}) => {
    if (liveMode && !firebaseUser && !PUBLIC_AUTH_SCREENS.has(nextScreen)) {
      setScreen('login');
      showToast('Sign In Required', 'Please sign in to access BloodLink.', 'info');
      return;
    }
    if (opts.requestId) setSelectedRequestId(opts.requestId);
    if (opts.donationId) setSelectedDonationId(opts.donationId);
    if (opts.certId) setSelectedCertificateId(opts.certId);
    setScreen(nextScreen);
  };

  const loginDemo = (role) => {
    if (liveMode) return;
    const allowedDemoRoles = import.meta.env.DEV
      ? ['donor', 'requester', 'admin']
      : ['donor', 'requester'];
    const safeRole = allowedDemoRoles.includes(role) ? role : 'donor';
    setCurrentUser((prev) => ({ ...prev, activeRole: safeRole }));
    setScreen(safeRole === 'admin' ? 'admin-dashboard' : 'home');
  };

  const switchRole = async (role) => {
    if (role !== 'donor' && role !== 'requester') {
      showToast('Access Denied', 'Elevated roles require server verification.', 'error');
      return;
    }
    setCurrentUser((prev) => ({ ...prev, activeRole: role }));
    if (liveMode && db && currentUser.id) {
      try {
        await updateDoc(doc(db, 'users', currentUser.id), {
          activeRole: role,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        logger.error('firestore_switch_role_error', err);
      }
    }
    if (role === 'donor') setScreen('donor-dashboard');
    else setScreen('home');
    showToast('Role Switched', `Active role set to ${role.toUpperCase()}.`, 'info');
  };

  const updateCurrentUser = async (patch) => {
    const safePatch = { ...patch };
    delete safePatch.activeRole;
    if (typeof safePatch.fullName === 'string') {
      safePatch.fullName = sanitizeText(safePatch.fullName, 120);
      safePatch.avatarInitials = computeInitials(safePatch.fullName, currentUser.email);
    }
    if (typeof safePatch.city === 'string') safePatch.city = sanitizeText(safePatch.city, 80);
    if (typeof safePatch.preferredServiceArea === 'string') {
      safePatch.preferredServiceArea = sanitizeText(safePatch.preferredServiceArea, 120);
    }
    if (typeof safePatch.mobileNumber === 'string') {
      safePatch.mobileNumber = sanitizePhone(safePatch.mobileNumber);
    }
    if (typeof safePatch.email === 'string') safePatch.email = sanitizeText(safePatch.email, 160);

    const nowIso = new Date().toISOString();
    let nextSnapshot = null;

    setCurrentUser((prev) => {
      const updated = { ...prev, ...safePatch, updatedAt: nowIso };
      nextSnapshot = updated;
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
                lat: updated.lat ?? d.lat,
                lng: updated.lng ?? d.lng,
                updatedAt: nowIso,
              }
            : d
        )
      );
      return updated;
    });

    if (liveMode && (nextSnapshot?.id || firebaseUser?.uid)) {
      const uid = nextSnapshot?.id || firebaseUser.uid;
      const donorPatch = {
        id: uid,
        userId: uid,
        fullName: nextSnapshot?.fullName || currentUser.fullName,
        bloodGroup: nextSnapshot?.bloodGroup || currentUser.bloodGroup,
        city: nextSnapshot?.city || currentUser.city,
        serviceArea: nextSnapshot?.preferredServiceArea || currentUser.preferredServiceArea,
        ...(typeof nextSnapshot?.photoUrl === 'string' && nextSnapshot.photoUrl.length <= 60_000
          ? { photoUrl: nextSnapshot.photoUrl }
          : {}),
        ...(typeof nextSnapshot?.lat === 'number' ? { lat: nextSnapshot.lat } : {}),
        ...(typeof nextSnapshot?.lng === 'number' ? { lng: nextSnapshot.lng } : {}),
        updatedAt: nowIso,
      };
      postRelayStore({ donors: [donorPatch] });
      if (db) {
        Promise.allSettled([
          withTimeout(
            setDoc(doc(db, 'users', uid), { ...safePatch, updatedAt: nowIso }, { merge: true }),
            5000,
            'User update'
          ),
          withTimeout(setDoc(doc(db, 'donors', uid), donorPatch, { merge: true }), 5000, 'Donor update'),
        ]).catch((err) => logger.error('firestore_update_user_error', err));
      }
    }
  };

  const toggleMyDonorAvailability = async () => {
    const existing = donors.find((d) => d.userId === currentUser.id);
    const nextAvail = existing ? !existing.available : false;
    const nowIso = new Date().toISOString();
    const donorRecord = {
      id: currentUser.id,
      userId: currentUser.id,
      fullName: currentUser.fullName,
      bloodGroup: currentUser.bloodGroup,
      city: currentUser.city,
      serviceArea: currentUser.preferredServiceArea,
      available: nextAvail,
      accountVerified: true,
      updatedAt: nowIso,
    };

    setDonors((prev) =>
      prev.map((d) => (d.userId === currentUser.id ? { ...d, available: nextAvail } : d))
    );

    if (liveMode && currentUser.id) {
      postRelayStore({ donors: [donorRecord] });
      if (db) {
        try {
          await withTimeout(
            setDoc(doc(db, 'donors', currentUser.id), donorRecord, { merge: true }),
            5000,
            'Donor toggle'
          );
        } catch (err) {
          logger.error('firestore_toggle_donor_error', err);
        }
      }
    }

    showToast(
      nextAvail ? 'Donor Alerts Enabled' : 'Donor Availability Paused',
      nextAvail
        ? `Receiving compatible requests for ${currentUser.bloodGroup}.`
        : 'Emergency alerts paused.',
      'info'
    );
  };

  const detectUserLocation = async () => {
    try {
      const coords = await getBrowserLocation();
      await updateCurrentUser({
        locationPermissionGranted: true,
        lat: coords.lat,
        lng: coords.lng,
      });
      showToast(
        'Browser GPS Permitted',
        `Detected coordinates: ${coords.lat}, ${coords.lng}`,
        'success'
      );
    } catch (err) {
      showToast(
        'Location Not Accessed',
        err instanceof Error ? err.message : 'Enable location access in browser/phone settings.',
        'error'
      );
    }
  };

  const enablePhoneAlerts = async () => {
    const res = await requestBrowserAlertPermission();
    setNotificationPermission(res);
    if (res === 'granted') {
      showToast(
        'Emergency Alerts Enabled',
        'You will receive live alerts whenever someone posts a blood request.',
        'success'
      );
    } else if (res === 'denied') {
      showToast(
        'Notification Blocked',
        'Allow notifications in browser/app settings to get instant emergency alerts.',
        'error'
      );
    }
  };

  const publishDraftRequest = async () => {
    if (publishingRef.current) {
      return null;
    }
    if (currentUser.accountStatus !== 'active') {
      showToast('Account Restricted', 'Suspended or closing accounts cannot publish requests.', 'error');
      return null;
    }
    if (liveMode && !firebaseUser?.uid) {
      showToast('Session Expired', 'Please sign in again before broadcasting a request.', 'error');
      return null;
    }

    publishingRef.current = true;
    try {
      const safeUnits = Math.min(10, Math.max(1, Math.round(Number(draftRequest.unitsRequired) || 1)));
      // Reuse stable clientRequestId so retrying after a slow ACK is idempotent
      const reqId = draftRequest.clientRequestId || `req_${Date.now()}`;
      const nowIso = new Date().toISOString();

      const newReq = {
        id: reqId,
        requesterId: currentUser.id,
        requesterName: currentUser.fullName,
        patientName: sanitizeText(draftRequest.patientName, 120) || 'Patient',
        bloodGroup: draftRequest.bloodGroup,
        unitsRequired: safeUnits,
        unitsArranged: 0,
        hospitalName: sanitizeText(draftRequest.hospitalName, 180) || 'Hospital',
        hospitalAddress: sanitizeText(draftRequest.hospitalAddress, 240),
        city: sanitizeText(draftRequest.city, 80) || currentUser.city,
        lat: typeof draftRequest.lat === 'number' ? draftRequest.lat : 17.4156,
        lng: typeof draftRequest.lng === 'number' ? draftRequest.lng : 78.4092,
        reason: sanitizeText(draftRequest.reason, 240) || 'Urgent clinical requirement',
        requiredDate: sanitizeText(draftRequest.requiredDate, 20),
        requiredTime: sanitizeText(draftRequest.requiredTime, 20),
        urgency: ['critical', 'urgent', 'normal'].includes(draftRequest.urgency)
          ? draftRequest.urgency
          : 'urgent',
        contactName: sanitizeText(draftRequest.contactName, 120) || currentUser.fullName,
        contactNumber: sanitizePhone(draftRequest.contactNumber) || currentUser.mobileNumber,
        additionalInstructions: sanitizeText(draftRequest.additionalInstructions, 300),
        sourceType: draftRequest.sourceType || 'manual',
        uploadedImagePreview:
          typeof draftRequest.uploadedImagePreview === 'string' &&
          draftRequest.uploadedImagePreview.length <= 45_000
            ? draftRequest.uploadedImagePreview
            : null,
        status: 'broadcasting',
        notifiedDonorCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const newUnits = Array.from({ length: safeUnits }, (_, idx) => ({
        id: `${reqId}_unit_${idx + 1}`,
        requestId: reqId,
        unitNumber: idx + 1,
        status: 'open',
        reservedByDonorId: null,
        donationId: null,
        updatedAt: nowIso,
      }));

      if (liveMode && db) {
        let recipientList = donors.filter((d) => (d.userId || d.id) && (d.userId || d.id) !== currentUser.id);
        try {
          const [donorsSnap, relayStore] = await Promise.all([
            withTimeout(getDocs(collection(db, 'donors')), 10000, 'Fetch donors').catch(() => null),
            fetchRelayStore(),
          ]);
          const fsDonors = donorsSnap
            ? donorsSnap.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
          const relayDonors = Array.isArray(relayStore?.donors) ? relayStore.donors : [];
          const merged = mergeById(mergeById(donors, fsDonors), relayDonors);
          const uniqueRecipients = new Map();
          for (const d of merged) {
            const rid = d?.userId || d?.id;
            if (rid && rid !== currentUser.id && !uniqueRecipients.has(rid)) {
              uniqueRecipients.set(rid, d);
            }
          }
          recipientList = Array.from(uniqueRecipients.values());
        } catch {
          // use local donors fallback
        }

        newReq.notifiedDonorCount = recipientList.length;

        const generatedNotifs = recipientList.map((recipient, idx) => {
          const recipientId = recipient.userId || recipient.id;
          const compat = isDonorCompatible(recipient.bloodGroup || 'O+', newReq.bloodGroup);
          const notifId = `not_${reqId}_${idx}`;
          return {
            id: notifId,
            recipientUserId: recipientId,
            category: 'Emergency blood requests',
            title: `BLOOD NEEDED - ${newReq.urgency.toUpperCase()} (${newReq.bloodGroup})`,
            message: `${newReq.unitsRequired} unit(s) at ${newReq.hospitalName}${
              newReq.city ? `, ${newReq.city}` : ''
            }. ${compat ? 'Your blood group is compatible!' : 'Please help share with a compatible donor.'}`,
            requestId: reqId,
            isRead: false,
            createdAt: nowIso,
          };
        });

        let persisted = false;
        try {
          const requestBatch = writeBatch(db);
          requestBatch.set(doc(db, 'blood_requests', reqId), newReq);
          for (const unit of newUnits) {
            requestBatch.set(doc(db, 'request_units', unit.id), unit);
          }
          await withTimeout(requestBatch.commit(), 15000, 'Firestore request broadcast');
          persisted = true;
        } catch (err) {
          logger.error('firestore_publish_request_error', err);
          // Verify whether Firestore actually committed despite slow ACK / timeout
          try {
            const existingSnap = await withTimeout(
              getDoc(doc(db, 'blood_requests', reqId)),
              6000,
              'Verify request write'
            );
            if (existingSnap.exists()) {
              persisted = true;
            }
          } catch {
            persisted = false;
          }

          if (!persisted) {
            const reason =
              err?.code === 'permission-denied'
                ? 'Firestore permission denied. Publish firestore.rules in Firebase Console.'
                : err instanceof Error
                  ? `${err.message}. Check your internet connection and tap Retry.`
                  : 'Network error while broadcasting request. Tap Retry.';
            showToast('Broadcast Failed', reason, 'error');
            return null;
          }
        }

        // Send notifications in a separate idempotent batch so request remains live
        if (generatedNotifs.length > 0) {
          try {
            const notifBatch = writeBatch(db);
            for (const n of generatedNotifs) {
              notifBatch.set(doc(db, 'notifications', n.id), n);
            }
            await withTimeout(notifBatch.commit(), 12000, 'Firestore notifications');
          } catch (err) {
            logger.error('firestore_notifications_batch_error', err);
          }
        }

        setRequests((prev) => sortByIsoDesc(mergeById(prev, [newReq]), 'createdAt'));
        setRequestUnits((prev) => mergeById(prev, newUnits));
        setSelectedRequestId(reqId);
        // Reset draft idempotency key for the next brand-new request
        setDraftRequest(makeDefaultDraft(currentUser));

        postRelayStore({
          requests: [newReq],
          requestUnits: newUnits,
          notifications: generatedNotifs,
        });

        appendAudit(
          'REQUEST_PUBLISHED',
          `blood_requests/${reqId}`,
          `Broadcast ${newReq.bloodGroup} (${safeUnits}U) to ${recipientList.length} user(s).`
        );
        showToast(
          'Blood Request Broadcast',
          recipientList.length > 0
            ? `Sent live to ${recipientList.length} registered member(s).`
            : 'Request is live! No other registered donors found yet.',
          'success'
        );
        return newReq;
      }

      const matchedDonors = donors.filter(
        (d) => d.available && isDonorCompatible(d.bloodGroup, draftRequest.bloodGroup)
      );
      newReq.notifiedDonorCount = Math.max(matchedDonors.length * 12, 8);
      setRequests((prev) => [newReq, ...prev]);
      setRequestUnits((prev) => [...newUnits, ...prev]);
      setSelectedRequestId(reqId);
      setDraftRequest(makeDefaultDraft(currentUser));
      pushNotification(
        'Emergency blood requests',
        `BLOOD NEEDED - ${newReq.urgency.toUpperCase()} (${newReq.bloodGroup})`,
        `${newReq.unitsRequired} unit(s) at ${newReq.hospitalName}, ${newReq.city}.`,
        { requestId: reqId }
      );
      appendAudit(
        'REQUEST_PUBLISHED',
        `blood_requests/${reqId}`,
        `Published ${newReq.bloodGroup} (${newReq.unitsRequired}U) via ${newReq.sourceType}.`
      );
      return newReq;
    } finally {
      publishingRef.current = false;
    }
  };

  const acceptRequestUnit = async (requestId) => {
    if (currentUser.accountStatus !== 'active') {
      showToast('Account Restricted', 'Suspended accounts cannot accept donation slots.', 'error');
      return;
    }
    const req = requests.find((r) => r.id === requestId);
    if (!req) return;
    if (!isDonorCompatible(currentUser.bloodGroup, req.bloodGroup)) {
      showToast(
        'Incompatible Blood Group',
        `${currentUser.bloodGroup} is not compatible for ${req.bloodGroup} recipient.`,
        'error'
      );
      return;
    }

    const alreadyActive = donations.find(
      (d) =>
        d.requestId === requestId &&
        d.donorId === currentUser.id &&
        d.status !== 'Verified' &&
        !d.cancelledAt
    );
    if (alreadyActive) {
      setSelectedDonationId(alreadyActive.id);
      setScreen('donor-tracking');
      return;
    }

    const openUnitsForReq = requestUnits
      .filter((u) => u.requestId === requestId && u.status === 'open')
      .sort((a, b) => a.unitNumber - b.unitNumber);

    if (openUnitsForReq.length === 0) {
      showToast(
        'All Units Already Reserved',
        'All required units for this request are currently reserved.',
        'error'
      );
      return;
    }

    const targetUnit = openUnitsForReq[0];
    const nowIso = new Date().toISOString();
    const donationId = `don_${Date.now()}`;
    const maskedPhone = currentUser.mobileNumber
      ? `${currentUser.mobileNumber.slice(0, 6)} ****${currentUser.mobileNumber.slice(-2)}`
      : 'Verified Donor';

    const newDonation = {
      id: donationId,
      requestId,
      unitId: targetUnit.id,
      donorId: currentUser.id,
      donorName: currentUser.fullName,
      donorAvatarInitials: currentUser.avatarInitials,
      donorBloodGroup: currentUser.bloodGroup,
      donorPhoneMasked: maskedPhone,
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
    };

    const dist =
      haversineDistanceKm(
        currentUser.lat ?? req.lat,
        currentUser.lng ?? req.lng,
        req.lat,
        req.lng
      ) ?? 3.4;

    const newLocSession = {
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
    };

    const histEntry = {
      id: `hist_${Date.now()}`,
      donationId,
      status: 'Donor Accepted',
      note: `Reserved Unit ${targetUnit.unitNumber} of ${req.unitsRequired}`,
      actorName: currentUser.fullName,
      timestamp: nowIso,
    };

    if (liveMode && db) {
      const nextArranged = Math.min(req.unitsArranged + 1, req.unitsRequired);
      const allArranged = nextArranged >= req.unitsRequired;
      const updatedUnit = {
        ...targetUnit,
        status: 'reserved',
        reservedByDonorId: currentUser.id,
        donationId,
        updatedAt: nowIso,
      };
      const updatedReq = {
        ...req,
        unitsArranged: nextArranged,
        status: allArranged ? 'fulfilled' : 'partially_fulfilled',
        updatedAt: nowIso,
      };

      try {
        await withTimeout(
          runTransaction(db, async (tx) => {
            const reqSnap = await tx.get(doc(db, 'blood_requests', requestId));
            const unitSnap = await tx.get(doc(db, 'request_units', targetUnit.id));
            if (!reqSnap.exists() || !unitSnap.exists()) {
              throw new Error('Blood request or unit no longer exists.');
            }
            if (unitSnap.data().status !== 'open') {
              throw new Error('Another donor just reserved this unit.');
            }

            const latestReq = reqSnap.data();
            const txArranged = Math.min(
              (latestReq.unitsArranged || 0) + 1,
              latestReq.unitsRequired
            );
            const txAllArranged = txArranged >= latestReq.unitsRequired;

            tx.update(doc(db, 'request_units', targetUnit.id), {
              status: 'reserved',
              reservedByDonorId: currentUser.id,
              donationId,
              updatedAt: nowIso,
            });
            tx.update(doc(db, 'blood_requests', requestId), {
              unitsArranged: txArranged,
              status: txAllArranged ? 'fulfilled' : 'partially_fulfilled',
              updatedAt: nowIso,
            });
            tx.set(doc(db, 'donations', donationId), newDonation);
            tx.set(doc(db, 'location_sessions', newLocSession.id), newLocSession);
            tx.set(doc(db, 'status_history', histEntry.id), histEntry);
          }),
          5000,
          'Unit reservation'
        );
      } catch (err) {
        if (err instanceof Error && err.message.includes('Another donor')) {
          showToast('Reservation Failed', err.message, 'error');
          return;
        }
        logger.error('firestore_accept_unit_fallback', err);
      }

      const notifObj = {
        id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recipientUserId: req.requesterId,
        category: 'Donor acceptance',
        title: req.unitsRequired === 1 ? 'DONOR FOUND!' : 'Donor Accepted Your Request',
        message: `${currentUser.fullName} (${currentUser.bloodGroup}) reserved Unit ${targetUnit.unitNumber}/${req.unitsRequired} for ${req.hospitalName}.`,
        requestId,
        donationId,
        isRead: false,
        createdAt: nowIso,
      };

      setRequestUnits((prev) => prev.map((u) => (u.id === targetUnit.id ? updatedUnit : u)));
      setRequests((prev) => prev.map((r) => (r.id === requestId ? updatedReq : r)));
      setDonations((prev) => [newDonation, ...prev]);
      setStatusHistory((prev) => [histEntry, ...prev]);
      setLocationSessions((prev) => [newLocSession, ...prev]);

      await Promise.allSettled([
        postRelayStore({
          requests: [updatedReq],
          requestUnits: [updatedUnit],
          donations: [newDonation],
          statusHistory: [histEntry],
          locationSessions: [newLocSession],
          notifications: [notifObj],
        }),
        pushNotification(
          notifObj.category,
          notifObj.title,
          notifObj.message,
          { requestId, donationId },
          req.requesterId
        ),
      ]);

      setSelectedDonationId(donationId);
      setScreen('donor-tracking');
      showToast(
        'Unit Slot Reserved',
        `Unit ${targetUnit.unitNumber} of ${req.unitsRequired} reserved.`,
        'success'
      );
      return;
    }

    const nextArranged = Math.min(req.unitsArranged + 1, req.unitsRequired);
    const allArranged = nextArranged >= req.unitsRequired;

    setRequestUnits((prev) =>
      prev.map((u) =>
        u.id === targetUnit.id
          ? { ...u, status: 'reserved', reservedByDonorId: currentUser.id, donationId }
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
    setStatusHistory((prev) => [histEntry, ...prev]);
    setLocationSessions((prev) => [newLocSession, ...prev]);

    pushNotification(
      'Donor acceptance',
      req.unitsRequired === 1 ? 'DONOR FOUND!' : 'Donor Accepted Your Request',
      `${currentUser.fullName} reserved 1 unit. Units Arranged: ${nextArranged}/${req.unitsRequired}.`,
      { requestId, donationId }
    );
    setSelectedDonationId(donationId);
    setScreen('donor-tracking');
    showToast(
      'Unit Slot Reserved',
      `Unit ${targetUnit.unitNumber} of ${req.unitsRequired} reserved.`,
      'success'
    );
  };

  const cancelDonationAssignment = async (
    donationId,
    reason = 'Donor cancelled availability'
  ) => {
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const loc = locationSessions.find((l) => l.donationId === donationId);
    const histId = `hist_${Date.now()}`;

    if (liveMode && db) {
      try {
        await runTransaction(db, async (tx) => {
          const reqSnap = await tx.get(doc(db, 'blood_requests', target.requestId));
          const latestArranged = reqSnap.exists() ? reqSnap.data().unitsArranged || 1 : 1;
          const nextArranged = Math.max(0, latestArranged - 1);

          tx.update(doc(db, 'donations', donationId), {
            cancelledAt: nowIso,
            failureReason: reason,
          });
          tx.update(doc(db, 'request_units', target.unitId), {
            status: 'open',
            reservedByDonorId: null,
            donationId: null,
            updatedAt: nowIso,
          });
          if (reqSnap.exists()) {
            tx.update(doc(db, 'blood_requests', target.requestId), {
              unitsArranged: nextArranged,
              status: nextArranged === 0 ? 'broadcasting' : 'partially_fulfilled',
              updatedAt: nowIso,
            });
          }
          if (loc) {
            tx.update(doc(db, 'location_sessions', loc.id), {
              isActive: false,
              consentGranted: false,
              currentLat: null,
              currentLng: null,
              endedAt: nowIso,
            });
          }
          tx.set(doc(db, 'status_history', histId), {
            id: histId,
            donationId,
            status: 'Cancelled',
            note: reason,
            actorName: currentUser.fullName,
            timestamp: nowIso,
          });
        });

        await pushNotification(
          'Donor cancellation',
          'Donor Cancelled - Slot Re-Opened',
          `Reserved unit for ${target.hospitalName} was released and broadcasting resumed.`,
          { requestId: target.requestId, donationId },
          target.requesterId
        );
        showToast('Reservation Cancelled', 'Unit released and broadcast resumed.', 'info');
      } catch (err) {
        logger.error('firestore_cancel_error', err);
        showToast('Cancel Failed', 'Could not cancel reservation.', 'error');
      }
      return;
    }

    setDonations((prev) =>
      prev.map((d) => (d.id === donationId ? { ...d, cancelledAt: nowIso, failureReason: reason } : d))
    );
    setRequestUnits((prev) =>
      prev.map((u) =>
        u.id === target.unitId
          ? { ...u, status: 'open', reservedByDonorId: null, donationId: null }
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
        id: histId,
        donationId,
        status: 'Cancelled',
        note: reason,
        actorName: currentUser.fullName,
        timestamp: nowIso,
      },
      ...prev,
    ]);
    showToast('Reservation Cancelled', 'Unit released and broadcast resumed.', 'info');
  };

  const advanceDonationStatus = async (donationId, nextStatus) => {
    if (nextStatus === 'Verified') {
      showToast(
        'Verification Required',
        'Only an authorized requester, hospital, or admin can verify completion.',
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;
    const loc = locationSessions.find((l) => l.donationId === donationId);
    const histEntry = {
      id: `hist_${Date.now()}`,
      donationId,
      status: nextStatus,
      note:
        nextStatus === 'Donation Completed'
          ? 'Pending verification from requester / hospital representative'
          : `Updated status to ${nextStatus}`,
      actorName: currentUser.fullName,
      timestamp: nowIso,
    };

    if (liveMode && db) {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'donations', donationId), {
          status: nextStatus,
          ...(nextStatus === 'Donation Completed' ? { completedAt: nowIso } : {}),
        });
        batch.set(doc(db, 'status_history', histEntry.id), histEntry);
        if (nextStatus === 'Donation Completed') {
          if (loc) {
            batch.update(doc(db, 'location_sessions', loc.id), {
              isActive: false,
              consentGranted: false,
              currentLat: null,
              currentLng: null,
              endedAt: nowIso,
            });
          }
          const verId = `ver_${donationId}`;
          batch.set(
            doc(db, 'verifications', verId),
            {
              id: verId,
              donationId,
              requestId: target.requestId,
              donorName: target.donorName,
              bloodGroup: target.donorBloodGroup,
              hospitalName: target.hospitalName,
              donationReference: `BL-REF-${String(Date.now()).slice(-4)}`,
              donationDate: nowIso.slice(0, 10),
              authorizedVerifier: 'Pending Hospital / Requester Sign-off',
              status: 'Pending',
              notes: 'Awaiting confirmation before issuing Digital Hero certificate.',
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }
        await withTimeout(batch.commit(), 5000, 'Advance donation status').catch(() => null);
        postRelayStore({
          donations: [
            {
              ...target,
              status: nextStatus,
              ...(nextStatus === 'Donation Completed' ? { completedAt: nowIso } : {}),
            },
          ],
          statusHistory: [histEntry],
        });
        setDonations((prev) =>
          prev.map((d) =>
            d.id === donationId
              ? {
                  ...d,
                  status: nextStatus,
                  completedAt: nextStatus === 'Donation Completed' ? nowIso : d.completedAt,
                }
              : d
          )
        );
        setStatusHistory((prev) => [histEntry, ...prev]);
        await withTimeout(
          pushNotification(
            'Donor location/status updates',
            `Status Update: ${nextStatus}`,
            `${target.donorName} is now "${nextStatus}" for ${target.hospitalName}.`,
            { requestId: target.requestId, donationId },
            target.requesterId
          ),
          4000,
          'Status notification'
        ).catch(() => null);
        showToast('Status Updated', `Journey updated to "${nextStatus}".`, 'success');
      } catch (err) {
        logger.error('firestore_advance_status_error', err);
        showToast('Update Failed', 'Unable to update status.', 'error');
      }
      return;
    }

    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? { ...d, status: nextStatus, completedAt: nextStatus === 'Donation Completed' ? nowIso : d.completedAt }
          : d
      )
    );
    setStatusHistory((prev) => [histEntry, ...prev]);
    showToast('Status Updated', `Journey updated to "${nextStatus}".`, 'success');
  };

  const reportDonationIssue = async (donationId, reason) => {
    await cancelDonationAssignment(donationId, `Deferred: ${sanitizeText(reason, 200)}`);
  };

  const toggleLocationConsent = async (donationId) => {
    const nowIso = new Date().toISOString();
    const target = locationSessions.find((s) => s.donationId === donationId);
    if (!target) return;
    const nextConsent = !target.consentGranted;

    setLocationSessions((prev) =>
      prev.map((s) =>
        s.donationId === donationId
          ? {
              ...s,
              consentGranted: nextConsent,
              isActive: nextConsent,
              currentLat: nextConsent ? s.currentLat : null,
              currentLng: nextConsent ? s.currentLng : null,
              endedAt: nextConsent ? null : nowIso,
            }
          : s
      )
    );

    if (liveMode && db) {
      try {
        await updateDoc(doc(db, 'location_sessions', target.id), {
          consentGranted: nextConsent,
          isActive: nextConsent,
          currentLat: nextConsent ? target.currentLat : null,
          currentLng: nextConsent ? target.currentLng : null,
          endedAt: nextConsent ? null : nowIso,
        });
      } catch (err) {
        logger.error('firestore_location_consent_error', err);
      }
    }
  };

  const syncDonationLiveGps = async (donationId) => {
    const targetDonation = donations.find((d) => d.id === donationId);
    const targetLoc = locationSessions.find((s) => s.donationId === donationId);
    if (!targetDonation) return;

    try {
      const coords = await getBrowserLocation();
      const dist =
        haversineDistanceKm(
          coords.lat,
          coords.lng,
          targetDonation.hospitalLat,
          targetDonation.hospitalLng
        ) ?? 2.5;
      const eta = estimateEtaMinutes(dist);

      const patch = {
        consentGranted: true,
        isLiveBrowserGps: true,
        isActive: true,
        currentLat: coords.lat,
        currentLng: coords.lng,
        distanceRemainingKm: dist,
        etaMinutes: eta,
      };

      setLocationSessions((prev) =>
        prev.map((s) => (s.donationId === donationId ? { ...s, ...patch } : s))
      );

      if (liveMode && db && targetLoc) {
        await updateDoc(doc(db, 'location_sessions', targetLoc.id), patch);
      }

      showToast('Live GPS Updated', `${dist} km remaining · ETA ~${eta} mins`, 'success');
    } catch (err) {
      showToast(
        'Browser GPS Unavailable',
        err instanceof Error ? err.message : 'Enable location permission to share live GPS.',
        'error'
      );
    }
  };

  const verifyDonation = async (donationId, decision, verifierName, referenceId, notes) => {
    const target = donations.find((d) => d.id === donationId);
    if (!target) return;
    if (
      currentUser.activeRole !== 'admin' &&
      currentUser.activeRole !== 'requester' &&
      target.requesterId !== currentUser.id
    ) {
      showToast(
        'Verification Restricted',
        'Donors cannot self-verify donations. Switch to Requester or authorized Verifier.',
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const safeVerifier = sanitizeText(verifierName, 120) || 'Authorized Verifier';
    const safeRef = sanitizeText(referenceId, 60) || `BL-REF-${String(Date.now()).slice(-4)}`;
    const safeNotes = sanitizeText(notes, 300);
    const verId = `ver_${donationId}`;

    const nextVer = {
      id: verId,
      donationId,
      requestId: target.requestId,
      donorName: target.donorName,
      bloodGroup: target.donorBloodGroup,
      hospitalName: target.hospitalName,
      donationReference: safeRef,
      donationDate: nowIso.slice(0, 10),
      authorizedVerifier: safeVerifier,
      status: decision,
      notes: safeNotes,
      updatedAt: nowIso,
    };

    if (liveMode && db) {
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'verifications', verId), nextVer, { merge: true });

        if (decision === 'Approved') {
          const certId = `cert_${donationId}`;
          const newCert = {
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
          batch.update(doc(db, 'donations', donationId), {
            status: 'Verified',
            verificationState: 'Approved',
            verifiedAt: nowIso,
          });
          batch.update(doc(db, 'request_units', target.unitId), { status: 'verified' });
          batch.set(doc(db, 'certificates', certId), newCert);
          batch.set(doc(db, 'status_history', `hist_${Date.now()}`), {
            id: `hist_${Date.now()}`,
            donationId,
            status: 'Verified',
            note: `Verified by ${safeVerifier} (Ref: ${safeRef})`,
            actorName: safeVerifier,
            timestamp: nowIso,
          });
          await withTimeout(batch.commit(), 5000, 'Verify donation').catch(() => null);
          postRelayStore({
            verifications: [nextVer],
            donations: [
              { ...target, status: 'Verified', verificationState: 'Approved', verifiedAt: nowIso },
            ],
            certificates: [newCert],
          });
          setSelectedCertificateId(certId);
          await withTimeout(
            pushNotification(
              'Certificate generated',
              'Verified! Digital Hero Certificate Issued',
              `${target.donorName}'s donation at ${target.hospitalName} is verified.`,
              { donationId },
              target.donorId
            ),
            4000,
            'Certificate notification'
          ).catch(() => null);
          showToast(
            'Donation Verified & Certificate Issued',
            `Certificate ${newCert.certificateNumber} generated.`,
            'success'
          );
        } else {
          batch.update(doc(db, 'donations', donationId), { verificationState: decision });
          await withTimeout(batch.commit(), 5000, 'Update verification').catch(() => null);
          postRelayStore({
            verifications: [nextVer],
            donations: [{ ...target, verificationState: decision }],
          });
          showToast('Verification Updated', `Marked as ${decision}.`, 'info');
        }
      } catch (err) {
        logger.error('firestore_verify_error', err);
        showToast('Verification Failed', 'Unable to update verification record.', 'error');
      }
      return;
    }

    setVerifications((prev) => {
      const exists = prev.some((v) => v.donationId === donationId);
      return exists
        ? prev.map((v) => (v.donationId === donationId ? nextVer : v))
        : [nextVer, ...prev];
    });
    if (decision === 'Approved') {
      setDonations((prev) =>
        prev.map((d) =>
          d.id === donationId
            ? { ...d, status: 'Verified', verificationState: 'Approved', verifiedAt: nowIso }
            : d
        )
      );
      showToast('Donation Verified', 'Digital Hero certificate generated.', 'success');
    }
  };

  const markNotificationRead = async (notificationId) => {
    const target = notifications.find((n) => n.id === notificationId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    if (liveMode) {
      if (target) postRelayStore({ notifications: [{ ...target, isRead: true }] });
      if (db) {
        try {
          await withTimeout(
            updateDoc(doc(db, 'notifications', notificationId), { isRead: true }),
            4000,
            'Notification update'
          );
        } catch (err) {
          logger.error('firestore_mark_read_error', err);
        }
      }
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (liveMode && unread.length > 0) {
      postRelayStore({ notifications: unread.map((n) => ({ ...n, isRead: true })) });
      if (db) {
        try {
          const batch = writeBatch(db);
          unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { isRead: true }));
          await withTimeout(batch.commit(), 4000, 'Mark all read');
        } catch (err) {
          logger.error('firestore_mark_all_read_error', err);
        }
      }
    }
  };

  const flagFakeRequest = async (requestId) => {
    if (currentUser.activeRole !== 'admin') {
      showToast('Access Denied', 'Only Administrators can flag requests.', 'error');
      return;
    }
    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'flagged' } : r))
    );
    if (liveMode && db) {
      await updateDoc(doc(db, 'blood_requests', requestId), { status: 'flagged' });
    }
    appendAudit('FAKE_REQUEST_FLAGGED', `blood_requests/${requestId}`, 'Flagged by Administrator.');
    showToast('Request Flagged', 'Removed from active broadcast.', 'info');
  };

  const toggleUserSuspension = (userId) => {
    if (currentUser.activeRole !== 'admin') {
      showToast('Access Denied', 'Only Administrators can change account status.', 'error');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextStatus = u.accountStatus === 'active' ? 'suspended' : 'active';
        appendAudit('USER_STATUS_CHANGED', `users/${userId}`, `Account set to ${nextStatus}.`);
        return { ...u, accountStatus: nextStatus };
      })
    );
  };

  const signUpWithFirebase = async ({ email, password, fullName, mobileNumber, photoUrl }) => {
    const user = await firebaseSignUpUser(email, password, fullName);
    const profilePatch = {
      fullName: sanitizeText(fullName, 120),
      mobileNumber: sanitizePhone(mobileNumber),
      email: sanitizeText(email, 160),
      ...(typeof photoUrl === 'string' && photoUrl.length <= 60_000 ? { photoUrl } : {}),
    };
    await updateCurrentUser(profilePatch);
    if (liveMode && db && user?.uid) {
      await Promise.allSettled([
        setDoc(
          doc(db, 'users', user.uid),
          {
            ...EMPTY_CURRENT_USER,
            id: user.uid,
            ...profilePatch,
            avatarInitials: computeInitials(profilePatch.fullName, email),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ),
        setDoc(
          doc(db, 'donors', user.uid),
          {
            id: user.uid,
            userId: user.uid,
            fullName: profilePatch.fullName,
            bloodGroup: 'O+',
            available: true,
            accountVerified: true,
            ...(profilePatch.photoUrl ? { photoUrl: profilePatch.photoUrl } : {}),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ),
      ]);
    }
    logger.info('firebase_signup_success', { uid: user.uid });
    showToast('Account Created', 'Welcome to BloodLink. Complete your donor profile.', 'success');
    setScreen('profile-setup');
    return user;
  };

  const signInWithFirebase = async (email, password) => {
    const user = await firebaseSignInUser(email, password);
    logger.info('firebase_signin_success', { uid: user.uid });
    showToast('Signed In', 'Welcome back to BloodLink.', 'success');
    return user;
  };

  const signInGoogleWithFirebase = async () => {
    const user = await signInWithGoogle();
    logger.info('firebase_google_signin_success', { uid: user.uid });
    showToast('Google Sign-In Complete', 'Signed in to BloodLink.', 'success');
    return user;
  };

  const resetPasswordWithFirebase = async (email) => {
    await resetUserPassword(email);
    showToast(
      'Reset Email Requested',
      'If an account matches this email, a password reset link has been sent.',
      'info'
    );
  };

  const signOutUser = async () => {
    try {
      await signOutFirebase();
      resetLiveState();
      setFirebaseUser(null);
      setScreen('login');
      showToast('Signed Out', 'You have been signed out cleanly.', 'info');
    } catch (err) {
      logger.error('firebase_signout_error', err);
      showToast('Sign-Out Error', mapFirebaseAuthError(err), 'error');
    }
  };

  const requestAccountDeletion = () => {
    updateCurrentUser({ accountStatus: 'pending_deletion' });
    appendAudit(
      'ACCOUNT_DELETION_REQUESTED',
      `users/${currentUser.id}`,
      'DPDP account erasure workflow initiated.'
    );
    showToast('Account Deletion Scheduled', 'DPDP erasure request logged.', 'info');
  };

  const value = useMemo(
    () => ({
      screen,
      navigate,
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
      aiSourceSample,
      setAiSourceSample,
      uploadedScanPreview,
      setUploadedScanPreview,
      toast,
      dismissToast: () => setToast(null),
      showToast,
      firebaseUser,
      authLoading,
      firestoreError,
      isFirebaseConfigured,
      notificationPermission,
      enablePhoneAlerts,
      signUpWithFirebase,
      signInWithFirebase,
      signInGoogleWithFirebase,
      resetPasswordWithFirebase,
      signOutUser,
      loginDemo,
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
      aiSourceSample,
      uploadedScanPreview,
      toast,
      firebaseUser,
      authLoading,
      firestoreError,
      notificationPermission,
    ]
  );

  return <BloodLinkContext.Provider value={value}>{children}</BloodLinkContext.Provider>;
}

export function useBloodLink() {
  const ctx = useContext(BloodLinkContext);
  if (!ctx) throw new Error('useBloodLink must be used inside BloodLinkProvider');
  return ctx;
}
