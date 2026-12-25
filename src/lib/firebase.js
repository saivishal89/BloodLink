import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const cleanEnv = (val) => String(val || '').trim().replace(/^['"]|['"]$/g, '');

const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
  measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) || undefined,
};

const hasRealValue = (val) =>
  Boolean(val && !String(val).trim().startsWith('YOUR_'));

export const isFirebaseConfigured = Boolean(
  hasRealValue(firebaseConfig.apiKey) &&
    hasRealValue(firebaseConfig.projectId) &&
    hasRealValue(firebaseConfig.appId)
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch(() => undefined);
  getRedirectResult(auth).catch(() => undefined);
  try {
    db = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    db = getFirestore(app);
  }
}

/**
 * Maps Firebase Auth error codes to safe, non-enumerating user messages.
 */
export function mapFirebaseAuthError(error) {
  const code = error?.code || '';
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email'
  ) {
    return 'Invalid email or password. If this email was originally created with Google Sign-In, use "Continue with Google" below (or tap Forgot password? to set a password).';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Unable to complete registration with this email. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Use at least 8 characters.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait before trying again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Google sign-in popup was blocked by the browser. Allow popups or use Email & Password.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in method is not enabled yet in Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Google Sign-In requires this domain to be added in Firebase Authorized Domains. On phone/LAN links, please use Email & Password above.';
  }
  if (
    String(error?.message || '').toLowerCase().includes('missing initial state') ||
    code === 'auth/web-storage-unsupported'
  ) {
    return 'Mobile browser blocked cross-site Google sessionStorage. Please use Email & Password above or open the hosted Firebase URL in Chrome.';
  }
  return error instanceof Error ? error.message : 'Authentication failed.';
}

function assertAuthReady() {
  if (!auth) {
    if (import.meta.env.DEV) {
      console.warn('[BloodLink Auth] Missing VITE_FIREBASE_* keys in environment.');
    }
    throw new Error(
      'Sign-in service is temporarily unavailable. Please try again shortly.'
    );
  }
  return auth;
}

export async function signUpUser(email, password, displayName) {
  const firebaseAuth = assertAuthReady();
  const userCredential = await createUserWithEmailAndPassword(
    firebaseAuth,
    email.trim(),
    password
  );
  if (displayName && userCredential.user) {
    await updateProfile(userCredential.user, {
      displayName: displayName.trim().slice(0, 120),
    });
  }
  return userCredential.user;
}

export async function signInUser(email, password) {
  const firebaseAuth = assertAuthReady();
  const userCredential = await signInWithEmailAndPassword(
    firebaseAuth,
    email.trim(),
    password
  );
  return userCredential.user;
}

export async function signInWithGoogle() {
  const firebaseAuth = assertAuthReady();
  const isNativeCapacitor =
    typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());

  if (isNativeCapacitor) {
    const nativePlugin =
      window.Capacitor?.Plugins?.GoogleSignIn || window.Capacitor?.Plugins?.GoogleAuth;
    if (!nativePlugin || typeof nativePlugin.signIn !== 'function') {
      throw new Error(
        'Native Google Sign-In plugin is not installed in this APK yet. Please use Email & Password above.'
      );
    }
    const nativeUser = await nativePlugin.signIn();
    const idToken = nativeUser?.authentication?.idToken || nativeUser?.idToken;
    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(firebaseAuth, credential);
    return result.user;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(firebaseAuth, provider);
  return result.user;
}

export async function resetUserPassword(email) {
  const firebaseAuth = assertAuthReady();
  await sendPasswordResetEmail(firebaseAuth, email.trim());
}

export async function signOutFirebase() {
  if (!auth) return;
  await signOut(auth);
}

export function subscribeToAuthState(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function requestBrowserAlertPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.requestPermission();
}

/**
 * Registers a real Firebase Cloud Messaging web push token under private fcm_tokens/{uid}.
 * Never claims success when VAPID key, Push API, or service worker is unavailable.
 */
export async function registerFcmDeviceToken(uid) {
  if (!uid || !app || !db || typeof window === 'undefined') {
    return { ok: false, status: 'uninitialized' };
  }
  const vapidKey = cleanEnv(import.meta.env.VITE_FIREBASE_VAPID_KEY);
  if (!vapidKey) {
    return { ok: false, status: 'missing_vapid_key' };
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, status: 'unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, status: `permission_${Notification.permission}` };
  }

  try {
    const { getMessaging, getToken, isSupported, onMessage } = await import('firebase/messaging');
    const supported = await isSupported();
    if (!supported) {
      return { ok: false, status: 'messaging_unsupported' };
    }
    const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg,
    });
    if (!token) {
      return { ok: false, status: 'no_token_returned' };
    }

    await setDoc(
      doc(db, 'fcm_tokens', uid),
      {
        tokens: arrayUnion(token),
        updatedAt: new Date().toISOString(),
        platform: /Android/i.test(navigator.userAgent) ? 'android_web' : 'web',
      },
      { merge: true }
    );

    return { ok: true, status: 'registered', token, messaging, onMessage };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      error: err instanceof Error ? err.message : 'Unable to register FCM token.',
    };
  }
}

export async function removeFcmDeviceToken(uid, token) {
  if (!uid || !db || !token) return;
  try {
    await updateDoc(doc(db, 'fcm_tokens', uid), {
      tokens: arrayRemove(token),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal cleanup error on sign-out / expired token
  }
}

/**
 * Uploads a verified donation PDF certificate to Firebase Storage.
 * Returns { ok: true, downloadUrl, storagePath } or { ok: false, error }.
 */
export async function uploadCertificatePdfToStorage(donorId, certId, pdfBlob) {
  if (!app || !donorId || !certId || !pdfBlob) {
    return { ok: false, error: 'Missing Firebase app or certificate data.' };
  }
  try {
    const { getDownloadURL, getStorage, ref, uploadBytes } = await import('firebase/storage');
    const storage = getStorage(app);
    const storagePath = `certificates/${donorId}/${certId}.pdf`;
    const fileRef = ref(storage, storagePath);
    await uploadBytes(fileRef, pdfBlob, {
      contentType: 'application/pdf',
      cacheControl: 'private, max-age=3600',
    });
    const downloadUrl = await getDownloadURL(fileRef);
    return { ok: true, downloadUrl, storagePath };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase Storage upload failed.',
    };
  }
}

export async function dispatchPushNotification(payload) {
  if (!auth?.currentUser || typeof window === 'undefined') {
    return { ok: false, status: 'signed_out' };
  }
  const endpoint =
    cleanEnv(import.meta.env.VITE_PUSH_DISPATCH_ENDPOINT) || '/api/notifications/dispatch';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const idToken = await auth.currentUser.getIdToken();
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, status: 'non_json_response', httpStatus: resp.status };
    }
    const data = await resp.json();
    return { ok: resp.ok && Boolean(data?.ok), httpStatus: resp.status, ...data };
  } catch (err) {
    return {
      ok: false,
      status: 'network_error',
      error: err instanceof Error ? err.message : 'Push dispatch request failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function triggerDeviceAlert(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  const options = {
    body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    vibrate: [220, 90, 220, 90, 320],
    tag: `bloodlink-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
  };
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, options);
          }
          return navigator.serviceWorker.ready.then((readyReg) =>
            readyReg.showNotification(title, options)
          );
        })
        .catch(() => {
          try {
            new Notification(title, { body, icon: '/icon.svg' });
          } catch {
            // Android Chrome blocks new Notification(); ignore gracefully
          }
        });
    } else {
      new Notification(title, { body, icon: '/icon.svg' });
    }
  } catch {
    // Ignore notification display restrictions in foreground tabs
  }
}

export {
  app,
  auth,
  db,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
};
