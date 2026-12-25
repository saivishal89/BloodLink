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
import { installAlertSoundUnlock, playBloodLinkAlertSound } from '../utils/alertSound';
import { getCompatibleDonorGroups, isDonorCompatible } from '../utils/compatibility';
import {
  DEFAULT_EMERGENCY_RADIUS_KM,
  encodeGeohash,
  estimateEtaMinutes,
  getBrowserLocation,
  haversineDistanceKm,
  isBareHospitalQuery,
  isValidCoordinates,
  isWithinIndia,
} from '../utils/geo';
import { logger } from '../utils/logger';
import { buildCertificatePdfBlob } from '../utils/pdfCertificate';
import { sanitizePhone, sanitizeText } from '../utils/sanitize';
import {
  collection,
  db,
  dispatchPushNotification,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  isFirebaseConfigured,
  mapFirebaseAuthError,
  onSnapshot,
  query,
  registerFcmDeviceToken,
  removeFcmDeviceToken,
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
  uploadCertificatePdfToStorage,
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
  notificationsEnabled: true,
  lat: null,
  lng: null,
  geohash: '',
  geohash3: '',
  accountStatus: 'active',
  profileCompleted: false,
};

function makeDefaultDraft(user) {
  return {
    patientName: '',
    bloodGroup: 'B+',
    unitsRequired: 1,
    hospitalPlaceId: '',
    hospitalName: '',
    hospitalAddress: '',
    city: user?.city && user.city !== 'Set Location' ? user.city : '',
    lat: null,
    lng: null,
    reason: '',
    requiredDate: new Date().toISOString().slice(0, 10),
    requiredTime: '',
    urgency: 'urgent',
    contactName: user?.fullName && user.fullName !== 'BloodLink User' ? user.fullName : '',
    contactNumber: user?.mobileNumber || '',
    additionalInstructions: '',
    radiusKm: DEFAULT_EMERGENCY_RADIUS_KM,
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

const IS_DEV_SERVER = Boolean(import.meta.env.DEV);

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
  const fcmTokenRef = useRef('');
  const gpsWatchRef = useRef(null);
  const lastGpsWriteRef = useRef({ ts: 0, lat: null, lng: null });
  const refreshingRef = useRef(false);
  const [fcmStatus, setFcmStatus] = useState('unregistered');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    installAlertSoundUnlock();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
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
                  playBloodLinkAlertSound({ urgent: true });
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
          const code = err?.code || 'unknown';
          if (code === 'permission-denied') {
            setFirestoreError(
              'Firestore permission-denied. Publish firestore.rules in Firebase Console -> Firestore Database -> Rules.'
            );
          } else {
            setFirestoreError(
              `Cloud Firestore sync issue (${code}): ${
                err instanceof Error ? err.message : 'Unable to reach database'
              }`
            );
          }
        }
      })();

      const handleSnapError = (label) => (err) => {
        logger.error(`firestore_listener_${label}`, err);
        const code = err?.code || 'unknown';
        setFirestoreError(
          `Firestore listener error on ${label} (${code}): ${
            err instanceof Error ? err.message : 'Check Firestore Database & Rules'
          }`
        );
      };

      // 1. Live Blood Requests (visible to ALL signed-in users across phones)
      unsubscribers.push(
        onSnapshot(
          collection(db, 'blood_requests'),
          (snap) => {
            if (!snap.metadata?.fromCache) {
              setFirestoreError('');
            }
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
                    playBloodLinkAlertSound({ urgent: true });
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
      let requesterLocs = [];
      const mergeLocs = () => {
        const list = [...myLocs, ...requesterLocs];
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
          query(collection(db, 'location_sessions'), where('requesterId', '==', user.uid)),
          (snap) => {
            requesterLocs = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeLocs();
          },
          handleSnapError('location_requester')
        )
      );

      let donorVerifications = [];
      let requesterVerifications = [];
      const mergeVerifications = () => {
        const list = [...donorVerifications, ...requesterVerifications];
        if (list.length > 0) {
          setVerifications((prev) => sortByIsoDesc(mergeById(prev, list), 'updatedAt'));
        }
      };

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'verifications'), where('donorId', '==', user.uid)),
          (snap) => {
            donorVerifications = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeVerifications();
          },
          handleSnapError('verifications_donor')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'verifications'), where('requesterId', '==', user.uid)),
          (snap) => {
            requesterVerifications = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
            mergeVerifications();
          },
          handleSnapError('verifications_requester')
        )
      );

      // Register real FCM token if browser permission is already granted
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        registerFcmDeviceToken(user.uid).then((res) => {
          setFcmStatus(res.status);
          if (res.ok && res.token) {
            fcmTokenRef.current = res.token;
          }
          if (res.ok && res.messaging && res.onMessage) {
            const unsubMsg = res.onMessage(res.messaging, (payload) => {
              const title = payload?.notification?.title || 'BloodLink Emergency';
              const body = payload?.notification?.body || 'Open BloodLink to view details.';
              showToast(title, body, 'info');
            });
            unsubscribers.push(unsubMsg);
          }
        });
      }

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
      senderId: currentUser.id || '',
      recipientUserId: recipientUserId || 'local',
      category,
      title,
      message,
      requestId: links.requestId || null,
      donationId: links.donationId || null,
      targetScreen: links.targetScreen || (links.requestId ? 'request-details' : 'notifications'),
      deliveryStatus: 'pending_push',
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    if (liveMode && db && recipientUserId) {
      try {
        await setDoc(doc(db, 'notifications', notifId), newNotif);
        if (recipientUserId !== currentUser.id) {
          dispatchPushNotification({
            type: 'notification',
            notificationId: notifId,
          }).catch(() => null);
        }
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
      const hasCoords = isValidCoordinates(nextSnapshot?.lat, nextSnapshot?.lng);
      const geohash = hasCoords ? encodeGeohash(nextSnapshot.lat, nextSnapshot.lng, 9) : '';
      const geohash3 = geohash ? geohash.slice(0, 3) : '';
      const donorPatch = {
        id: uid,
        userId: uid,
        fullName: nextSnapshot?.fullName || currentUser.fullName,
        bloodGroup: nextSnapshot?.bloodGroup || currentUser.bloodGroup,
        city: nextSnapshot?.city || currentUser.city,
        serviceArea: nextSnapshot?.preferredServiceArea || currentUser.preferredServiceArea,
        notificationsEnabled: nextSnapshot?.notificationsEnabled !== false,
        ...(typeof nextSnapshot?.photoUrl === 'string' && nextSnapshot.photoUrl.length <= 60_000
          ? { photoUrl: nextSnapshot.photoUrl }
          : {}),
        ...(hasCoords ? { lat: nextSnapshot.lat, lng: nextSnapshot.lng, geohash, geohash3 } : {}),
        updatedAt: nowIso,
      };
      postRelayStore({ donors: [donorPatch] });
      if (db) {
        Promise.allSettled([
          withTimeout(
            setDoc(
              doc(db, 'users', uid),
              {
                ...safePatch,
                ...(hasCoords ? { geohash, geohash3 } : {}),
                updatedAt: nowIso,
              },
              { merge: true }
            ),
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
      if (liveMode && firebaseUser?.uid) {
        const fcmRes = await registerFcmDeviceToken(firebaseUser.uid);
        setFcmStatus(fcmRes.status);
        if (fcmRes.ok && fcmRes.token) {
          fcmTokenRef.current = fcmRes.token;
          showToast(
            'Push Notifications Enabled',
            'FCM device token registered for 100 KM emergency alerts.',
            'success'
          );
          return;
        }
        showToast(
          'In-App Alerts Enabled',
          fcmRes.status === 'missing_vapid_key'
            ? 'Browser alerts enabled. Add VITE_FIREBASE_VAPID_KEY for background FCM push.'
            : `Browser alerts enabled (FCM status: ${fcmRes.status}).`,
          'info'
        );
        return;
      }
      showToast(
        'Emergency Alerts Enabled',
        'You will receive live in-app alerts whenever a compatible request is posted.',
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

  const sendTestPhonePush = async () => {
    if (!liveMode || !firebaseUser?.uid || !db) {
      return { ok: false, step: 'auth', message: 'Sign in with Firebase first to test phone push.' };
    }
    const perm = await requestBrowserAlertPermission();
    setNotificationPermission(perm);
    if (perm !== 'granted') {
      return {
        ok: false,
        step: 'permission',
        message:
          perm === 'denied'
            ? 'Notification permission is BLOCKED in phone/browser settings. Allow it and retry.'
            : perm === 'unsupported'
              ? 'This app wrapper (e.g. Median.co APK) does not support Web Push notifications. Use Chrome or our Capacitor APK.'
              : 'Notification permission was not granted.',
      };
    }

    const fcmRes = await registerFcmDeviceToken(firebaseUser.uid);
    setFcmStatus(fcmRes.status);
    if (!fcmRes.ok) {
      return {
        ok: false,
        step: 'token',
        status: fcmRes.status,
        message:
          fcmRes.status === 'missing_vapid_key'
            ? 'VITE_FIREBASE_VAPID_KEY is missing in this build.'
            : `FCM token registration failed (${fcmRes.status}): ${fcmRes.error || 'Unknown error'}`,
      };
    }
    if (fcmRes.token) fcmTokenRef.current = fcmRes.token;

    const notifId = `not_test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        eventType: 'test_push',
        senderId: firebaseUser.uid,
        recipientUserId: firebaseUser.uid,
        category: 'General announcements',
        title: 'BloodLink Test Push',
        message: 'If you see this in your phone notification bar, real push is working!',
        requestId: null,
        donationId: null,
        targetScreen: 'settings',
        deliveryStatus: 'pending_push',
        isRead: true,
        createdAt: nowIso,
      });
    } catch (err) {
      return {
        ok: false,
        step: 'firestore',
        message: `Firestore write failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }

    const dispatchRes = await dispatchPushNotification({
      type: 'notification',
      notificationId: notifId,
    });
    if (dispatchRes?.ok && dispatchRes.status === 'sent') {
      playBloodLinkAlertSound({ urgent: true, force: true });
      return {
        ok: true,
        step: 'done',
        status: dispatchRes.status,
        message: `FCM push delivered! (${dispatchRes.successCount ?? 1} device(s)). Check your notification bar.`,
      };
    }

    return {
      ok: false,
      step: 'dispatch',
      status: dispatchRes?.status || 'failed',
      httpStatus: dispatchRes?.httpStatus,
      message:
        dispatchRes?.status === 'missing_service_account'
          ? 'Vercel is missing FIREBASE_SERVICE_ACCOUNT_JSON secret. Add the new Service Account key in Vercel & redeploy.'
          : dispatchRes?.status === 'non_json_response'
            ? `Backend API returned HTML instead of JSON (HTTP ${dispatchRes?.httpStatus || '?'}). Latest Vercel deploy may have failed.`
            : dispatchRes?.error
              ? `Push API error (${dispatchRes.status || dispatchRes.httpStatus || 'err'}): ${dispatchRes.error}`
              : `Push dispatch status: ${dispatchRes?.status || 'failed'} (sent: ${dispatchRes?.successCount ?? 0}, failed: ${dispatchRes?.failureCount ?? 0}).`,
    };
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
    if (isBareHospitalQuery(draftRequest.hospitalName)) {
      showToast(
        'Specific Hospital Required',
        'Enter the exact Indian hospital name (not just "hospital").',
        'error'
      );
      return null;
    }
    if (!isWithinIndia(draftRequest.lat, draftRequest.lng)) {
      showToast(
        'Indian Hospital Location Required',
        'Select a verified hospital on the India map (or tap directly on the hospital building). World/default locations are not accepted.',
        'error'
      );
      return null;
    }
    if (!String(draftRequest.hospitalAddress || '').trim() || !String(draftRequest.city || '').trim()) {
      showToast(
        'Full Hospital Address Required',
        'Provide the complete hospital address and city before broadcasting.',
        'error'
      );
      return null;
    }

    publishingRef.current = true;
    try {
      const safeUnits = Math.min(10, Math.max(1, Math.round(Number(draftRequest.unitsRequired) || 1)));
      const reqId = draftRequest.clientRequestId || `req_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const radiusKm = Number(draftRequest.radiusKm) || DEFAULT_EMERGENCY_RADIUS_KM;
      const hospitalLat = Number(draftRequest.lat);
      const hospitalLng = Number(draftRequest.lng);
      const geohash = encodeGeohash(hospitalLat, hospitalLng, 9);
      const geohash3 = geohash ? geohash.slice(0, 3) : '';

      const newReq = {
        id: reqId,
        requestCreatorId: currentUser.id,
        requesterId: currentUser.id,
        requesterName: currentUser.fullName,
        patientName: sanitizeText(draftRequest.patientName, 120) || 'Patient',
        bloodGroup: draftRequest.bloodGroup,
        unitsRequired: safeUnits,
        unitsArranged: 0,
        hospitalPlaceId: sanitizeText(draftRequest.hospitalPlaceId, 120),
        hospitalName: sanitizeText(draftRequest.hospitalName, 180) || 'Hospital',
        hospitalAddress: sanitizeText(draftRequest.hospitalAddress, 240),
        city: sanitizeText(draftRequest.city, 80),
        hospitalLat,
        hospitalLng,
        lat: hospitalLat,
        lng: hospitalLng,
        geohash,
        geohash3,
        radiusKm,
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
        broadcastStatus: 'queued',
        notifiedDonorCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const newUnits = Array.from({ length: safeUnits }, (_, idx) => ({
        id: `${reqId}_unit_${idx + 1}`,
        requestId: reqId,
        requestCreatorId: currentUser.id,
        unitNumber: idx + 1,
        status: 'open',
        reservedByDonorId: null,
        donationId: null,
        updatedAt: nowIso,
      }));

      if (liveMode && db) {
        // STEP 1-3: Persist request + unit slots FIRST (fast, idempotent — no waiting on donor fan-out!)
        let persisted = false;
        try {
          const requestBatch = writeBatch(db);
          requestBatch.set(doc(db, 'blood_requests', reqId), newReq);
          for (const unit of newUnits) {
            requestBatch.set(doc(db, 'request_units', unit.id), unit);
          }
          await withTimeout(requestBatch.commit(), 10000, 'Saving blood request');
          persisted = true;
        } catch (err) {
          logger.error('firestore_publish_request_error', err);
          try {
            const existingSnap = await withTimeout(
              getDocFromServer(doc(db, 'blood_requests', reqId)),
              5000,
              'Verify request write'
            );
            if (existingSnap.exists()) persisted = true;
          } catch {
            persisted = false;
          }

          if (!persisted) {
            const reason =
              err?.code === 'permission-denied'
                ? 'Firestore permission denied. Publish firestore.rules in Firebase Console.'
                : err instanceof Error
                  ? `${err.message}. Check your internet connection and tap Retry.`
                  : 'Network error while saving request. Tap Retry.';
            showToast('Save Failed', reason, 'error');
            return null;
          }
        }

        // STEP 4: Confirm immediately & navigate without blocking on notification delivery
        const savedSendingReq = { ...newReq, broadcastStatus: 'sending' };
        setRequests((prev) => sortByIsoDesc(mergeById(prev, [savedSendingReq]), 'createdAt'));
        setRequestUnits((prev) => mergeById(prev, newUnits));
        setSelectedRequestId(reqId);
        setDraftRequest(makeDefaultDraft(currentUser));
        showToast(
          'Request Published',
          'Saved to BloodLink. Sending nearby notifications in the background...',
          'success'
        );

        // STEP 5: Async non-blocking background fan-out (never blocks UI confirmation!)
        (async () => {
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
            const compatibleList = getCompatibleDonorGroups(newReq.bloodGroup).join(', ');
            const uniqueRecipients = new Map();
            for (const d of merged) {
              const rid = d?.userId || d?.id;
              if (!rid || rid === currentUser.id || uniqueRecipients.has(rid)) continue;
              if (d.notificationsEnabled === false) continue;

              const hasDonorCoords = isValidCoordinates(d.lat, d.lng);
              const distKm = hasDonorCoords
                ? haversineDistanceKm(hospitalLat, hospitalLng, d.lat, d.lng)
                : null;
              const inRadius = distKm === null || distKm <= radiusKm;
              const isCompatible =
                d.available !== false &&
                isDonorCompatible(d.bloodGroup || '', newReq.bloodGroup) &&
                inRadius;

              uniqueRecipients.set(rid, {
                ...d,
                distanceKm: distKm,
                isCompatible,
              });
            }
            const recipientList = Array.from(uniqueRecipients.values());

            const generatedNotifs = recipientList.map((recipient) => {
              const recipientId = recipient.userId || recipient.id;
              const notifId = `not_${reqId}_${recipientId}`;
              const distLabel =
                typeof recipient.distanceKm === 'number'
                  ? ` (~${Math.round(recipient.distanceKm)} km away)`
                  : '';
              const isCompat = Boolean(recipient.isCompatible);
              return {
                id: notifId,
                eventType: isCompat ? 'compatible_blood_emergency' : 'community_blood_alert',
                senderId: currentUser.id,
                recipientUserId: recipientId,
                category: 'Emergency blood requests',
                title: isCompat
                  ? `BLOOD NEEDED - ${newReq.urgency.toUpperCase()} (${newReq.bloodGroup})`
                  : `EMERGENCY SHARE ALERT (${newReq.bloodGroup})`,
                message: isCompat
                  ? `${newReq.unitsRequired} unit(s) at ${newReq.hospitalName}${distLabel}. Your blood group matches — tap to respond!`
                  : `${newReq.unitsRequired} unit(s) needed at ${newReq.hospitalName}${distLabel}. Please share with eligible ${compatibleList || newReq.bloodGroup} donors!`,
                requestId: reqId,
                targetScreen: 'request-details',
                distanceKm: recipient.distanceKm,
                deliveryStatus: 'pending_push',
                isRead: false,
                createdAt: nowIso,
              };
            });

            if (generatedNotifs.length > 0) {
              // Chunk into batches of 400 (Firestore hard limit is 500 writes/batch)
              for (let i = 0; i < generatedNotifs.length; i += 400) {
                const chunk = generatedNotifs.slice(i, i + 400);
                const notifBatch = writeBatch(db);
                for (const n of chunk) {
                  notifBatch.set(doc(db, 'notifications', n.id), n);
                }
                await withTimeout(notifBatch.commit(), 12000, 'Queue notifications');
              }

              // Trigger FREE Vercel FCM HTTP v1 push dispatcher (no Blaze / Cloud Functions required)
              dispatchPushNotification({
                type: 'blood_request',
                requestId: reqId,
              })
                .then((pushRes) => {
                  if (pushRes?.ok && typeof pushRes.pushDeliveredCount === 'number') {
                    setRequests((prev) =>
                      prev.map((r) =>
                        r.id === reqId
                          ? {
                              ...r,
                              pushDeliveredCount: pushRes.pushDeliveredCount,
                              fcmDispatchStatus: pushRes.status,
                            }
                          : r
                      )
                    );
                  }
                })
                .catch(() => null);
            }

            const finalBroadcastStatus =
              recipientList.length > 0 ? 'sent' : 'no_eligible_donors';
            await updateDoc(doc(db, 'blood_requests', reqId), {
              broadcastStatus: finalBroadcastStatus,
              notifiedDonorCount: recipientList.length,
              updatedAt: new Date().toISOString(),
            }).catch(() => null);

            setRequests((prev) =>
              prev.map((r) =>
                r.id === reqId
                  ? {
                      ...r,
                      broadcastStatus: finalBroadcastStatus,
                      notifiedDonorCount: recipientList.length,
                    }
                  : r
              )
            );
            postRelayStore({
              requests: [{ ...newReq, broadcastStatus: finalBroadcastStatus, notifiedDonorCount: recipientList.length }],
              requestUnits: newUnits,
              notifications: generatedNotifs,
            });
            appendAudit(
              'REQUEST_PUBLISHED',
              `blood_requests/${reqId}`,
              `Saved ${newReq.bloodGroup} (${safeUnits}U); queued ${recipientList.length} alert(s).`
            );
          } catch (bgErr) {
            logger.error('async_notification_fanout_error', bgErr);
            await updateDoc(doc(db, 'blood_requests', reqId), {
              broadcastStatus: 'failed',
              updatedAt: new Date().toISOString(),
            }).catch(() => null);
            setRequests((prev) =>
              prev.map((r) => (r.id === reqId ? { ...r, broadcastStatus: 'failed' } : r))
            );
          }
        })();

        return savedSendingReq;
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
    if (req.requesterId === currentUser.id || req.requestCreatorId === currentUser.id) {
      showToast(
        'Self-Acceptance Blocked',
        'You cannot accept your own blood request.',
        'error'
      );
      return;
    }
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
      donorUserId: currentUser.id,
      donorName: currentUser.fullName,
      donorAvatarInitials: currentUser.avatarInitials,
      donorBloodGroup: currentUser.bloodGroup,
      donorPhoneMasked: maskedPhone,
      requesterId: req.requesterId,
      requestCreatorId: req.requestCreatorId || req.requesterId,
      hospitalPlaceId: req.hospitalPlaceId || '',
      hospitalName: req.hospitalName,
      hospitalAddress: req.hospitalAddress,
      hospitalLat: req.hospitalLat ?? req.lat,
      hospitalLng: req.hospitalLng ?? req.lng,
      status: 'Donor Accepted',
      verificationState: 'Pending',
      acceptedAt: nowIso,
      completedAt: null,
      verifiedAt: null,
      cancelledAt: null,
      failureReason: null,
    };

    const dist =
      isValidCoordinates(currentUser.lat, currentUser.lng) &&
      isValidCoordinates(req.hospitalLat ?? req.lat, req.hospitalLng ?? req.lng)
        ? haversineDistanceKm(
            currentUser.lat,
            currentUser.lng,
            req.hospitalLat ?? req.lat,
            req.hospitalLng ?? req.lng
          )
        : null;

    const newLocSession = {
      id: `loc_${donationId}`,
      donationId,
      requestId,
      donorId: currentUser.id,
      requesterId: req.requesterId,
      consentGranted: false,
      isLiveBrowserGps: false,
      isActive: false,
      trackingStatus: 'stopped',
      currentLat: null,
      currentLng: null,
      distanceRemainingKm: dist,
      etaMinutes: dist !== null ? estimateEtaMinutes(dist) : null,
      lastUpdatedAt: null,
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
        logger.error('firestore_accept_unit_error', err);
        const msg =
          err?.code === 'permission-denied'
            ? 'Acceptance blocked by security rules (you cannot accept your own request).'
            : err instanceof Error
              ? err.message
              : 'Unable to reserve unit right now. Please retry.';
        showToast('Reservation Failed', msg, 'error');
        return;
      }

      const notifObj = {
        id: `not_accept_${requestId}_${currentUser.id}`,
        eventType: 'donor_accepted',
        senderId: currentUser.id,
        recipientUserId: req.requesterId,
        category: 'Donor acceptance',
        title: req.unitsRequired === 1 ? 'DONOR FOUND!' : 'Donor Accepted Your Request',
        message: `${currentUser.fullName} (${currentUser.bloodGroup}) reserved Unit ${targetUnit.unitNumber}/${req.unitsRequired} for ${req.hospitalName}.`,
        requestId,
        donationId,
        targetScreen: 'requester-tracking',
        deliveryStatus: 'pending_push',
        isRead: false,
        createdAt: nowIso,
      };

      setRequestUnits((prev) => prev.map((u) => (u.id === targetUnit.id ? updatedUnit : u)));
      setRequests((prev) => prev.map((r) => (r.id === requestId ? updatedReq : r)));
      setDonations((prev) => sortByIsoDesc(mergeById(prev, [newDonation]), 'acceptedAt'));
      setStatusHistory((prev) => sortByIsoDesc(mergeById(prev, [histEntry]), 'timestamp'));
      setLocationSessions((prev) => mergeById(prev, [newLocSession]));

      await Promise.allSettled([
        postRelayStore({
          requests: [updatedReq],
          requestUnits: [updatedUnit],
          donations: [newDonation],
          statusHistory: [histEntry],
          locationSessions: [newLocSession],
          notifications: [notifObj],
        }),
        setDoc(doc(db, 'notifications', notifObj.id), notifObj, { merge: true }),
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
              donorId: target.donorId,
              requesterId: target.requesterId,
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
        if (nextStatus === 'Donation Completed' && gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.clearWatch(gpsWatchRef.current);
          gpsWatchRef.current = null;
        }
        await withTimeout(batch.commit(), 12000, 'Advance donation status');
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

  const stopLiveJourneyTracking = async (donationId, reasonStatus = 'stopped') => {
    if (
      gpsWatchRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
    }
    const targetLoc = locationSessions.find((s) => s.donationId === donationId);
    const nowIso = new Date().toISOString();
    const patch = {
      isActive: false,
      consentGranted: false,
      trackingStatus: reasonStatus,
      currentLat: null,
      currentLng: null,
      endedAt: nowIso,
      lastUpdatedAt: nowIso,
    };
    setLocationSessions((prev) =>
      prev.map((s) => (s.donationId === donationId ? { ...s, ...patch } : s))
    );
    if (liveMode && db && targetLoc) {
      try {
        await updateDoc(doc(db, 'location_sessions', targetLoc.id), patch);
      } catch (err) {
        logger.error('firestore_stop_tracking_error', err);
      }
    }
  };

  const pushLiveCoords = async (donationId, coords, force = false) => {
    const targetDonation = donations.find((d) => d.id === donationId);
    const targetLoc = locationSessions.find((s) => s.donationId === donationId);
    if (!targetDonation) return;

    const nowMs = Date.now();
    const prevWrite = lastGpsWriteRef.current;
    const movedKm =
      prevWrite.lat !== null && prevWrite.lng !== null
        ? haversineDistanceKm(prevWrite.lat, prevWrite.lng, coords.lat, coords.lng) ?? 0
        : 999;

    // Throttle GPS writes: at most once every 8 seconds unless donor moved >= 30m
    if (!force && nowMs - prevWrite.ts < 8000 && movedKm < 0.03) {
      return;
    }
    lastGpsWriteRef.current = { ts: nowMs, lat: coords.lat, lng: coords.lng };

    const hLat = targetDonation.hospitalLat;
    const hLng = targetDonation.hospitalLng;
    const dist = isValidCoordinates(hLat, hLng)
      ? haversineDistanceKm(coords.lat, coords.lng, hLat, hLng)
      : null;
    const eta = dist !== null ? estimateEtaMinutes(dist) : null;
    const nowIso = new Date().toISOString();

    const patch = {
      consentGranted: true,
      isLiveBrowserGps: true,
      isActive: true,
      trackingStatus: 'live',
      currentLat: Number(coords.lat.toFixed(5)),
      currentLng: Number(coords.lng.toFixed(5)),
      distanceRemainingKm: dist,
      etaMinutes: eta,
      lastUpdatedAt: nowIso,
      endedAt: null,
    };

    setLocationSessions((prev) =>
      prev.map((s) => (s.donationId === donationId ? { ...s, ...patch } : s))
    );

    if (liveMode && db && targetLoc) {
      try {
        await updateDoc(doc(db, 'location_sessions', targetLoc.id), patch);
      } catch (err) {
        logger.error('firestore_live_gps_update_error', err);
      }
    }
  };

  const startLiveJourneyTracking = async (donationId) => {
    const targetDonation = donations.find((d) => d.id === donationId);
    if (!targetDonation) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('GPS Unsupported', 'This browser/device does not support live GPS tracking.', 'error');
      return;
    }

    if (gpsWatchRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
    }

    try {
      const firstCoords = await getBrowserLocation();
      await pushLiveCoords(donationId, firstCoords, true);
      showToast('Live Tracking Started', 'Sharing your real-time GPS with the requester.', 'success');
    } catch (err) {
      const targetLoc = locationSessions.find((s) => s.donationId === donationId);
      if (liveMode && db && targetLoc) {
        await updateDoc(doc(db, 'location_sessions', targetLoc.id), {
          trackingStatus: 'denied',
          isActive: false,
          consentGranted: false,
          lastUpdatedAt: new Date().toISOString(),
        }).catch(() => null);
      }
      showToast(
        'Location Permission Denied',
        err instanceof Error ? err.message : 'Enable GPS permission to start live journey tracking.',
        'error'
      );
      return;
    }

    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        pushLiveCoords(donationId, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (err) => {
        if (err.code === 1) {
          stopLiveJourneyTracking(donationId, 'denied');
          showToast('GPS Permission Revoked', 'Live location sharing stopped.', 'info');
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const syncDonationLiveGps = async (donationId) => {
    const targetDonation = donations.find((d) => d.id === donationId);
    if (!targetDonation) return;

    try {
      const coords = await getBrowserLocation();
      await pushLiveCoords(donationId, coords, true);
      const dist = isValidCoordinates(targetDonation.hospitalLat, targetDonation.hospitalLng)
        ? haversineDistanceKm(
            coords.lat,
            coords.lng,
            targetDonation.hospitalLat,
            targetDonation.hospitalLng
          )
        : null;
      const eta = dist !== null ? estimateEtaMinutes(dist) : null;
      showToast(
        'Live GPS Updated',
        dist !== null ? `${dist} km remaining · ETA ~${eta} mins` : 'Live GPS coordinates synced.',
        'success'
      );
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
      target.requesterId !== currentUser.id
    ) {
      showToast(
        'Verification Restricted',
        'Only the request creator or an authorized administrator can verify donation completion.',
        'error'
      );
      return;
    }
    if (target.donorId === currentUser.id && currentUser.activeRole !== 'admin') {
      showToast(
        'Self-Verification Blocked',
        'Donors cannot verify their own donation.',
        'error'
      );
      return;
    }
    if (
      decision === 'Approved' &&
      target.status !== 'Donation Completed' &&
      target.status !== 'Verified'
    ) {
      showToast(
        'Donation Not Completed',
        'Mark the donation as Donation Completed before verifying and issuing a certificate.',
        'error'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const safeVerifier = sanitizeText(verifierName, 120) || currentUser.fullName;
    const safeRef = sanitizeText(referenceId, 60) || `BL-REF-${String(Date.now()).slice(-4)}`;
    const safeNotes = sanitizeText(notes, 300);
    const verId = `ver_${donationId}`;

    const nextVer = {
      id: verId,
      donationId,
      requestId: target.requestId,
      donorId: target.donorId,
      requesterId: target.requesterId,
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
          const existingCertSnap = await getDoc(doc(db, 'certificates', certId)).catch(() => null);
          const certNum = existingCertSnap?.exists()
            ? existingCertSnap.data().certificateNumber
            : `BL-HERO-${new Date().getFullYear()}-${String(donationId).replace(/\D/g, '').slice(-4) || String(Date.now()).slice(-4)}`;

          const newCert = {
            id: certId,
            certificateNumber: certNum,
            donationId,
            requestId: target.requestId,
            donorId: target.donorId,
            donorName: target.donorName,
            bloodGroup: target.donorBloodGroup,
            hospitalName: target.hospitalName,
            donationDate: nowIso.slice(0, 10),
            verificationStatus: 'Verified',
            verifiedBy: safeVerifier,
            referenceId: safeRef,
            storagePath: existingCertSnap?.data()?.storagePath || '',
            downloadUrl: existingCertSnap?.data()?.downloadUrl || '',
            issuedAt: existingCertSnap?.data()?.issuedAt || nowIso,
          };

          if (!newCert.downloadUrl) {
            try {
              const pdfBlob = buildCertificatePdfBlob(newCert);
              const uploadRes = await uploadCertificatePdfToStorage(target.donorId, certId, pdfBlob);
              if (uploadRes.ok) {
                newCert.storagePath = uploadRes.storagePath;
                newCert.downloadUrl = uploadRes.downloadUrl;
              }
            } catch (uploadErr) {
              logger.error('certificate_storage_upload_warning', uploadErr);
            }
          }

          batch.update(doc(db, 'donations', donationId), {
            status: 'Verified',
            verificationState: 'Approved',
            verifiedAt: nowIso,
          });
          batch.update(doc(db, 'request_units', target.unitId), { status: 'verified' });
          batch.set(doc(db, 'certificates', certId), newCert, { merge: true });
          const histId = `hist_verified_${donationId}`;
          batch.set(doc(db, 'status_history', histId), {
            id: histId,
            donationId,
            status: 'Verified',
            note: `Verified by ${safeVerifier} (Ref: ${safeRef})`,
            actorName: safeVerifier,
            timestamp: nowIso,
          });

          await withTimeout(batch.commit(), 15000, 'Verify donation');

          setVerifications((prev) => sortByIsoDesc(mergeById(prev, [nextVer]), 'updatedAt'));
          setDonations((prev) =>
            prev.map((d) =>
              d.id === donationId
                ? { ...d, status: 'Verified', verificationState: 'Approved', verifiedAt: nowIso }
                : d
            )
          );
          setCertificates((prev) => sortByIsoDesc(mergeById(prev, [newCert]), 'issuedAt'));
          setSelectedCertificateId(certId);

          postRelayStore({
            verifications: [nextVer],
            donations: [
              { ...target, status: 'Verified', verificationState: 'Approved', verifiedAt: nowIso },
            ],
            certificates: [newCert],
          });

          const certNotif = {
            id: `not_cert_${donationId}`,
            eventType: 'certificate_generated',
            senderId: currentUser.id,
            recipientUserId: target.donorId,
            category: 'Certificate generated',
            title: 'Verified! Digital Hero Certificate Ready',
            message: `${target.donorName}'s donation at ${target.hospitalName} is verified. Open Profile -> My Certificates to download.`,
            requestId: target.requestId,
            donationId,
            targetScreen: 'certificate-preview',
            deliveryStatus: 'pending_push',
            isRead: false,
            createdAt: nowIso,
          };
          await setDoc(doc(db, 'notifications', certNotif.id), certNotif, { merge: true }).catch(
            () => null
          );

          showToast(
            'Donation Verified & Certificate Issued',
            `Certificate ${newCert.certificateNumber} saved to donor's account.`,
            'success'
          );
        } else {
          batch.update(doc(db, 'donations', donationId), { verificationState: decision });
          await withTimeout(batch.commit(), 12000, 'Update verification');
          setVerifications((prev) => sortByIsoDesc(mergeById(prev, [nextVer]), 'updatedAt'));
          setDonations((prev) =>
            prev.map((d) => (d.id === donationId ? { ...d, verificationState: decision } : d))
          );
          postRelayStore({
            verifications: [nextVer],
            donations: [{ ...target, verificationState: decision }],
          });
          showToast('Verification Updated', `Marked as ${decision}.`, 'info');
        }
      } catch (err) {
        logger.error('firestore_verify_error', err);
        showToast(
          'Verification Failed',
          err instanceof Error ? err.message : 'Unable to persist verification and certificate.',
          'error'
        );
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
      setCertificates((prev) => sortByIsoDesc(mergeById(prev, [newCert]), 'issuedAt'));
      setSelectedCertificateId(certId);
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
      if (gpsWatchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
        gpsWatchRef.current = null;
      }
      if (firebaseUser?.uid && fcmTokenRef.current) {
        await removeFcmDeviceToken(firebaseUser.uid, fcmTokenRef.current);
        fcmTokenRef.current = '';
      }
      await signOutFirebase();
      resetLiveState();
      setFirebaseUser(null);
      setFcmStatus('unregistered');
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

  const refreshAllData = async ({ silent = false } = {}) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);

    try {
      if (!liveMode || !db || !firebaseUser?.uid) {
        if (IS_DEV_SERVER) {
          const store = await fetchRelayStore();
          if (store) {
            if (Array.isArray(store.donors)) {
              setDonors((prev) => sortByIsoDesc(mergeById(prev, store.donors), 'updatedAt'));
            }
            if (Array.isArray(store.requests)) {
              setRequests((prev) => sortByIsoDesc(mergeById(prev, store.requests), 'createdAt'));
            }
          }
        }
        if (!silent) showToast('Refreshed', 'Latest data loaded.', 'success');
        return;
      }

      const uid = firebaseUser.uid;
      const fetchColServer = (colRef) =>
        withTimeout(getDocsFromServer(colRef), 8000, 'Server sync');

      const [
        userRes,
        donorsRes,
        reqRes,
        unitsRes,
        notifRes,
        donDonorRes,
        donReqRes,
        histRes,
        locSelfRes,
        locReqRes,
        verDonorRes,
        verReqRes,
        certRes,
      ] = await Promise.allSettled([
        withTimeout(getDocFromServer(doc(db, 'users', uid)), 8000, 'User sync'),
        fetchColServer(collection(db, 'donors')),
        fetchColServer(collection(db, 'blood_requests')),
        fetchColServer(collection(db, 'request_units')),
        fetchColServer(query(collection(db, 'notifications'), where('recipientUserId', '==', uid))),
        fetchColServer(query(collection(db, 'donations'), where('donorId', '==', uid))),
        fetchColServer(query(collection(db, 'donations'), where('requesterId', '==', uid))),
        fetchColServer(collection(db, 'status_history')),
        fetchColServer(query(collection(db, 'location_sessions'), where('donorId', '==', uid))),
        fetchColServer(query(collection(db, 'location_sessions'), where('requesterId', '==', uid))),
        fetchColServer(query(collection(db, 'verifications'), where('donorId', '==', uid))),
        fetchColServer(query(collection(db, 'verifications'), where('requesterId', '==', uid))),
        fetchColServer(query(collection(db, 'certificates'), where('donorId', '==', uid))),
      ]);

      const coreSuccess =
        reqRes.status === 'fulfilled' || donorsRes.status === 'fulfilled';

      if (!coreSuccess) {
        const firstErr =
          reqRes.status === 'rejected'
            ? reqRes.reason
            : donorsRes.status === 'rejected'
              ? donorsRes.reason
              : null;
        const code = firstErr?.code || 'network';
        const msg =
          code === 'permission-denied'
            ? 'Firestore permission-denied. Publish firestore.rules in Firebase Console.'
            : firstErr instanceof Error
              ? firstErr.message
              : 'Unable to reach Cloud Firestore. Check your internet connection.';
        setFirestoreError(`Refresh failed (${code}): ${msg}`);
        if (!silent) showToast('Refresh Failed', msg, 'error');
        return;
      }

      setFirestoreError('');

      let activeUser = currentUser;
      if (userRes.status === 'fulfilled' && userRes.value.exists()) {
        activeUser = { ...currentUser, ...userRes.value.data(), id: uid };
        setCurrentUser(activeUser);
      }

      if (donorsRes.status === 'fulfilled') {
        const list = donorsRes.value.docs.map((d) => ({ ...d.data(), id: d.id }));
        const hasSelf = list.some((d) => d.id === uid || d.userId === uid);
        if (!hasSelf) {
          const selfDonor = {
            id: uid,
            userId: uid,
            fullName: activeUser.fullName || firebaseUser.displayName || 'BloodLink User',
            bloodGroup: activeUser.bloodGroup || 'O+',
            city: activeUser.city || 'Set Location',
            serviceArea: activeUser.preferredServiceArea || 'Nearby',
            available: true,
            accountVerified: true,
            notificationsEnabled: activeUser.notificationsEnabled !== false,
            lat: activeUser.lat ?? null,
            lng: activeUser.lng ?? null,
            updatedAt: new Date().toISOString(),
          };
          await setDoc(doc(db, 'donors', uid), selfDonor, { merge: true }).catch(() => null);
          list.unshift(selfDonor);
        }
        setDonors(sortByIsoDesc(list, 'updatedAt'));
      }

      if (reqRes.status === 'fulfilled') {
        const list = reqRes.value.docs.map((d) => ({ ...d.data(), id: d.id }));
        setRequests(sortByIsoDesc(list, 'createdAt'));
      }

      if (unitsRes.status === 'fulfilled') {
        const list = unitsRes.value.docs.map((d) => ({ ...d.data(), id: d.id }));
        setRequestUnits(list);
      }

      if (notifRes.status === 'fulfilled') {
        const list = sortByIsoDesc(
          notifRes.value.docs.map((d) => ({ ...d.data(), id: d.id })),
          'createdAt'
        );
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));
        notifBootstrappedRef.current = true;
        setNotifications(list);
      }

      if (donDonorRes.status === 'fulfilled' || donReqRes.status === 'fulfilled') {
        const a =
          donDonorRes.status === 'fulfilled'
            ? donDonorRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        const b =
          donReqRes.status === 'fulfilled'
            ? donReqRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        setDonations(sortByIsoDesc(mergeById(a, b), 'acceptedAt'));
      }

      if (histRes.status === 'fulfilled') {
        const list = histRes.value.docs.map((d) => ({ ...d.data(), id: d.id }));
        setStatusHistory(sortByIsoDesc(list, 'timestamp'));
      }

      if (locSelfRes.status === 'fulfilled' || locReqRes.status === 'fulfilled') {
        const a =
          locSelfRes.status === 'fulfilled'
            ? locSelfRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        const b =
          locReqRes.status === 'fulfilled'
            ? locReqRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        setLocationSessions(mergeById(a, b));
      }

      if (verDonorRes.status === 'fulfilled' || verReqRes.status === 'fulfilled') {
        const a =
          verDonorRes.status === 'fulfilled'
            ? verDonorRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        const b =
          verReqRes.status === 'fulfilled'
            ? verReqRes.value.docs.map((d) => ({ ...d.data(), id: d.id }))
            : [];
        setVerifications(sortByIsoDesc(mergeById(a, b), 'updatedAt'));
      }

      if (certRes.status === 'fulfilled') {
        const list = certRes.value.docs.map((d) => ({ ...d.data(), id: d.id }));
        setCertificates(sortByIsoDesc(list, 'issuedAt'));
      }

      if (!silent) {
        const reqCount = reqRes.status === 'fulfilled' ? reqRes.value.docs.length : 0;
        const notifCount =
          notifRes.status === 'fulfilled'
            ? notifRes.value.docs.filter((d) => !d.data()?.isRead).length
            : 0;
        showToast(
          'Synced Live Data',
          `${reqCount} request(s) · ${notifCount} unread alert(s).`,
          'success'
        );
      }
    } catch (err) {
      logger.error('manual_refresh_error', err);
      if (!silent) {
        showToast(
          'Refresh Failed',
          err instanceof Error ? err.message : 'Check your internet connection.',
          'error'
        );
      }
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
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
      fcmStatus,
      isRefreshing,
      refreshAllData,
      enablePhoneAlerts,
      sendTestPhonePush,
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
      startLiveJourneyTracking,
      stopLiveJourneyTracking,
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
      fcmStatus,
      isRefreshing,
    ]
  );

  return <BloodLinkContext.Provider value={value}>{children}</BloodLinkContext.Provider>;
}

export function useBloodLink() {
  const ctx = useContext(BloodLinkContext);
  if (!ctx) throw new Error('useBloodLink must be used inside BloodLinkProvider');
  return ctx;
}
