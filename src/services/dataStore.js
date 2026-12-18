import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  DEFAULT_MY_PROFILE,
  INITIAL_AUDIT_LOGS,
  INITIAL_SEED_ASSIGNMENTS,
  INITIAL_SEED_DONORS,
  INITIAL_SEED_REQUESTS,
} from '../data/presets';

const LOCAL_KEYS = {
  requests: 'bloodlink_v2_requests',
  donors: 'bloodlink_v2_donors',
  assignments: 'bloodlink_v2_assignments',
  auditLogs: 'bloodlink_v2_audit_logs',
  myProfile: 'bloodlink_v2_my_profile',
};

const LOCAL_DEMO_UID = 'local_donor_01';

/**
 * Resolves Firebase configuration from either Canvas globals or Vite env vars.
 * Returns null if no Firebase configuration is available.
 */
function resolveFirebaseConfig() {
  try {
    if (typeof globalThis.__firebase_config !== 'undefined' && globalThis.__firebase_config) {
      return typeof globalThis.__firebase_config === 'string'
        ? JSON.parse(globalThis.__firebase_config)
        : globalThis.__firebase_config;
    }
  } catch (err) {
    console.warn('Invalid __firebase_config JSON:', err);
  }

  const envConfig = import.meta.env?.VITE_FIREBASE_CONFIG;
  if (envConfig) {
    try {
      return JSON.parse(envConfig);
    } catch (err) {
      console.warn('Invalid VITE_FIREBASE_CONFIG JSON:', err);
    }
  }

  if (import.meta.env?.VITE_FIREBASE_API_KEY && import.meta.env?.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };
  }

  return null;
}

function readLocalCollection(key, seedData) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw);
    }
    window.localStorage.setItem(key, JSON.stringify(seedData));
    return seedData;
  } catch {
    return seedData;
  }
}

function writeLocalCollection(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write skipped:', err);
  }
}

/**
 * Initializes either a live Firebase session or a reactive localStorage demo store.
 * Preserves identical collection semantics and user-facing actions across both modes.
 */
export function createBloodLinkSession({
  onUser,
  onRequests,
  onDonors,
  onAssignments,
  onAuditLogs,
  onMyProfile,
  onReady,
}) {
  const firebaseConfig = resolveFirebaseConfig();

  // ==========================================
  // MODE A: LIVE FIREBASE AUTH + FIRESTORE
  // ==========================================
  if (firebaseConfig) {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);
    const appId =
      typeof globalThis.__app_id !== 'undefined' && globalThis.__app_id
        ? globalThis.__app_id
        : 'default-app-id';

    let currentUid = null;
    let unsubData = [];

    const initAuth = async () => {
      try {
        if (
          typeof globalThis.__initial_auth_token !== 'undefined' &&
          globalThis.__initial_auth_token
        ) {
          await signInWithCustomToken(auth, globalThis.__initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Firebase Auth initialization error:', err);
      }
    };
    initAuth();

    const getRefs = (uid) => ({
      reqCol: collection(db, 'artifacts', appId, 'public', 'data', 'blood_requests'),
      donorCol: collection(db, 'artifacts', appId, 'public', 'data', 'donor_profiles'),
      assignCol: collection(db, 'artifacts', appId, 'public', 'data', 'assignments'),
      auditCol: collection(db, 'artifacts', appId, 'public', 'data', 'audit_logs'),
      myProfileDoc: doc(db, 'artifacts', appId, 'users', uid, 'profile', 'main'),
    });

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      currentUid = firebaseUser?.uid || null;
      onUser(firebaseUser);
      unsubData.forEach((fn) => fn());
      unsubData = [];

      if (!firebaseUser) return;

      const { reqCol, donorCol, assignCol, auditCol, myProfileDoc } = getRefs(
        firebaseUser.uid
      );

      unsubData.push(
        onSnapshot(
          reqCol,
          async (snap) => {
            if (snap.empty) {
              for (const item of INITIAL_SEED_REQUESTS) {
                await setDoc(doc(reqCol, item.id), item);
              }
            } else {
              const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
              onRequests(list);
            }
            onReady();
          },
          (err) => console.error('Requests listener error:', err)
        )
      );

      unsubData.push(
        onSnapshot(
          donorCol,
          async (snap) => {
            if (snap.empty) {
              for (const d of INITIAL_SEED_DONORS) {
                await setDoc(doc(donorCol, d.id), d);
              }
            } else {
              onDonors(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            }
          },
          (err) => console.error('Donors listener error:', err)
        )
      );

      unsubData.push(
        onSnapshot(
          assignCol,
          async (snap) => {
            if (snap.empty) {
              for (const a of INITIAL_SEED_ASSIGNMENTS) {
                await setDoc(doc(assignCol, a.id), a);
              }
            } else {
              const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              list.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
              onAssignments(list);
            }
          },
          (err) => console.error('Assignments listener error:', err)
        )
      );

      unsubData.push(
        onSnapshot(
          auditCol,
          async (snap) => {
            if (snap.empty) {
              await addDoc(auditCol, {
                action: INITIAL_AUDIT_LOGS[0].action,
                actor: INITIAL_AUDIT_LOGS[0].actor,
                detail: INITIAL_AUDIT_LOGS[0].detail,
                timestampMs: Date.now() - 1000 * 60 * 30,
              });
            } else {
              const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
              onAuditLogs(list);
            }
          },
          (err) => console.error('Audit listener error:', err)
        )
      );

      unsubData.push(
        onSnapshot(
          myProfileDoc,
          (docSnap) => {
            if (docSnap.exists()) {
              onMyProfile((prev) => ({ ...prev, ...docSnap.data() }));
            }
          },
          (err) => console.error('Profile listener error:', err)
        )
      );
    });

    return {
      mode: 'firebase',
      saveMyProfile: async (updatedProfile) => {
        if (!currentUid) return;
        const { myProfileDoc, donorCol } = getRefs(currentUid);
        await setDoc(myProfileDoc, updatedProfile, { merge: true });
        await setDoc(
          doc(donorCol, `user_${currentUid.slice(0, 8)}`),
          {
            id: `user_${currentUid.slice(0, 8)}`,
            fullName: updatedProfile.fullName,
            bloodGroup: updatedProfile.bloodGroup,
            city: 'Hyderabad',
            area: updatedProfile.city,
            preferredRadiusKm: updatedProfile.preferredRadiusKm,
            available: updatedProfile.available,
            verificationStatus: updatedProfile.verificationStatus,
            lastDonationDaysAgo: updatedProfile.lastDonationDaysAgo,
            organization: updatedProfile.organization,
            phone: updatedProfile.phone,
          },
          { merge: true }
        );
      },
      addAuditLog: async (action, actor, detail) => {
        if (!currentUid) return;
        const { auditCol } = getRefs(currentUid);
        await addDoc(auditCol, {
          action,
          actor,
          detail,
          timestampMs: Date.now(),
        });
      },
      upsertRequest: async (reqId, payload) => {
        if (!currentUid) return;
        const { reqCol } = getRefs(currentUid);
        await setDoc(doc(reqCol, reqId), payload);
      },
      patchRequest: async (reqId, patch) => {
        if (!currentUid) return;
        const { reqCol } = getRefs(currentUid);
        await updateDoc(doc(reqCol, reqId), patch);
      },
      upsertAssignment: async (assignId, payload) => {
        if (!currentUid) return;
        const { assignCol } = getRefs(currentUid);
        await setDoc(doc(assignCol, assignId), payload);
      },
      patchAssignment: async (assignId, patch) => {
        if (!currentUid) return;
        const { assignCol } = getRefs(currentUid);
        await updateDoc(doc(assignCol, assignId), patch);
      },
      patchDonor: async (donorId, patch) => {
        if (!currentUid) return;
        const { donorCol } = getRefs(currentUid);
        await updateDoc(doc(donorCol, donorId), patch);
      },
      resetDemoData: null,
      dispose: () => {
        unsubAuth();
        unsubData.forEach((fn) => fn());
      },
    };
  }

  // ==========================================
  // MODE B: LOCAL DEMO STORE (ZERO-CONFIG RUN)
  // ==========================================
  let requestsState = readLocalCollection(LOCAL_KEYS.requests, INITIAL_SEED_REQUESTS);
  let donorsState = readLocalCollection(LOCAL_KEYS.donors, INITIAL_SEED_DONORS);
  let assignmentsState = readLocalCollection(LOCAL_KEYS.assignments, INITIAL_SEED_ASSIGNMENTS);
  let auditLogsState = readLocalCollection(LOCAL_KEYS.auditLogs, INITIAL_AUDIT_LOGS);
  let myProfileState = readLocalCollection(LOCAL_KEYS.myProfile, DEFAULT_MY_PROFILE);

  const emitAll = () => {
    onRequests([...requestsState].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)));
    onDonors([...donorsState]);
    onAssignments(
      [...assignmentsState].sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
    );
    onAuditLogs([...auditLogsState].sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0)));
    onMyProfile({ ...myProfileState });
  };

  onUser({ uid: LOCAL_DEMO_UID, isAnonymous: true, isLocalDemo: true });
  emitAll();
  onReady();

  return {
    mode: 'local',
    saveMyProfile: async (updatedProfile) => {
      myProfileState = { ...updatedProfile };
      writeLocalCollection(LOCAL_KEYS.myProfile, myProfileState);

      const publicId = `user_${LOCAL_DEMO_UID.slice(0, 8)}`;
      const syncedDonor = {
        id: publicId,
        fullName: updatedProfile.fullName,
        bloodGroup: updatedProfile.bloodGroup,
        city: 'Hyderabad',
        area: updatedProfile.city,
        preferredRadiusKm: updatedProfile.preferredRadiusKm,
        available: updatedProfile.available,
        verificationStatus: updatedProfile.verificationStatus,
        lastDonationDaysAgo: updatedProfile.lastDonationDaysAgo,
        organization: updatedProfile.organization,
        phone: updatedProfile.phone,
      };
      const exists = donorsState.some((d) => d.id === publicId);
      donorsState = exists
        ? donorsState.map((d) => (d.id === publicId ? { ...d, ...syncedDonor } : d))
        : [syncedDonor, ...donorsState];
      writeLocalCollection(LOCAL_KEYS.donors, donorsState);
      emitAll();
    },
    addAuditLog: async (action, actor, detail) => {
      auditLogsState = [
        {
          id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          action,
          actor,
          detail,
          timestampMs: Date.now(),
        },
        ...auditLogsState,
      ];
      writeLocalCollection(LOCAL_KEYS.auditLogs, auditLogsState);
      emitAll();
    },
    upsertRequest: async (reqId, payload) => {
      const exists = requestsState.some((r) => r.id === reqId);
      requestsState = exists
        ? requestsState.map((r) => (r.id === reqId ? payload : r))
        : [payload, ...requestsState];
      writeLocalCollection(LOCAL_KEYS.requests, requestsState);
      emitAll();
    },
    patchRequest: async (reqId, patch) => {
      requestsState = requestsState.map((r) => (r.id === reqId ? { ...r, ...patch } : r));
      writeLocalCollection(LOCAL_KEYS.requests, requestsState);
      emitAll();
    },
    upsertAssignment: async (assignId, payload) => {
      const exists = assignmentsState.some((a) => a.id === assignId);
      assignmentsState = exists
        ? assignmentsState.map((a) => (a.id === assignId ? payload : a))
        : [payload, ...assignmentsState];
      writeLocalCollection(LOCAL_KEYS.assignments, assignmentsState);
      emitAll();
    },
    patchAssignment: async (assignId, patch) => {
      assignmentsState = assignmentsState.map((a) =>
        a.id === assignId ? { ...a, ...patch } : a
      );
      writeLocalCollection(LOCAL_KEYS.assignments, assignmentsState);
      emitAll();
    },
    patchDonor: async (donorId, patch) => {
      donorsState = donorsState.map((d) => (d.id === donorId ? { ...d, ...patch } : d));
      writeLocalCollection(LOCAL_KEYS.donors, donorsState);
      emitAll();
    },
    resetDemoData: async () => {
      requestsState = [...INITIAL_SEED_REQUESTS];
      donorsState = [...INITIAL_SEED_DONORS];
      assignmentsState = [...INITIAL_SEED_ASSIGNMENTS];
      auditLogsState = [...INITIAL_AUDIT_LOGS];
      myProfileState = { ...DEFAULT_MY_PROFILE };
      writeLocalCollection(LOCAL_KEYS.requests, requestsState);
      writeLocalCollection(LOCAL_KEYS.donors, donorsState);
      writeLocalCollection(LOCAL_KEYS.assignments, assignmentsState);
      writeLocalCollection(LOCAL_KEYS.auditLogs, auditLogsState);
      writeLocalCollection(LOCAL_KEYS.myProfile, myProfileState);
      emitAll();
    },
    dispose: () => {},
  };
}
