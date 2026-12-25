import crypto from 'crypto';

const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SCOPES = [
  'https://www.googleapis.com/auth/datastore',
  'https://www.googleapis.com/auth/firebase.messaging',
].join(' ');

export interface ServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

type FirestorePrimitive =
  | string
  | number
  | boolean
  | null
  | FirestorePrimitive[]
  | { [key: string]: FirestorePrimitive };

interface FirestoreRawValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number | string;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreRawValue[] };
  mapValue?: { fields?: Record<string, FirestoreRawValue> };
}

interface FirestoreRawDoc {
  name?: string;
  fields?: Record<string, FirestoreRawValue>;
}

let cachedServiceAccount: ServiceAccountConfig | null = null;
let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;
let cachedCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function loadServiceAccount(): ServiceAccountConfig | null {
  if (cachedServiceAccount) return cachedServiceAccount;

  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;

  let jsonText = raw;
  if (!jsonText.startsWith('{')) {
    try {
      jsonText = Buffer.from(raw, 'base64').toString('utf8').trim();
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const projectId = typeof parsed.project_id === 'string' ? parsed.project_id.trim() : '';
    const clientEmail = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
    const privateKeyRaw = typeof parsed.private_key === 'string' ? parsed.private_key : '';
    const privateKey = privateKeyRaw.replace(/\\n/g, '\n').trim();

    if (!projectId || !clientEmail || !privateKey.includes('BEGIN PRIVATE KEY')) {
      return null;
    }

    cachedServiceAccount = { projectId, clientEmail, privateKey };
    return cachedServiceAccount;
  } catch {
    return null;
  }
}

export async function getGoogleAccessToken(sa: ServiceAccountConfig): Promise<string> {
  const nowMs = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAtMs - 60_000 > nowMs) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.clientEmail,
      scope: SCOPES,
      aud: OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(sa.privateKey));
  const assertion = `${signingInput}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const resp = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!resp.ok) {
    throw new Error(`OAuth token exchange failed (HTTP ${resp.status})`);
  }

  const json = (await resp.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error('OAuth token response missing access_token');
  }

  const ttlSec = typeof json.expires_in === 'number' && json.expires_in > 120 ? json.expires_in : 3600;
  cachedAccessToken = {
    token: json.access_token,
    expiresAtMs: nowMs + ttlSec * 1000,
  };
  return json.access_token;
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > nowMs) {
    return cachedCerts.certs;
  }

  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase auth certificates (HTTP ${resp.status})`);
  }

  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(300, Number(maxAgeMatch[1])) : 3600;

  cachedCerts = {
    certs,
    expiresAtMs: nowMs + maxAgeSec * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<{ uid: string } | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
    };

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const valid = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!valid) return null;

    return { uid: payload.sub };
  } catch {
    return null;
  }
}

function decodeFirestoreValue(raw: FirestoreRawValue | undefined): FirestorePrimitive {
  if (!raw) return null;
  if ('stringValue' in raw) return raw.stringValue ?? '';
  if ('integerValue' in raw) return Number(raw.integerValue ?? 0);
  if ('doubleValue' in raw) return Number(raw.doubleValue ?? 0);
  if ('booleanValue' in raw) return Boolean(raw.booleanValue);
  if ('timestampValue' in raw) return raw.timestampValue ?? '';
  if ('nullValue' in raw) return null;
  if ('arrayValue' in raw) {
    return (raw.arrayValue?.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in raw) {
    return decodeFirestoreFields(raw.mapValue?.fields);
  }
  return null;
}

function decodeFirestoreFields(
  fields: Record<string, FirestoreRawValue> | undefined
): Record<string, FirestorePrimitive> {
  const out: Record<string, FirestorePrimitive> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function encodeFirestoreValue(val: unknown): FirestoreRawValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreRawValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function extractDocId(name: string | undefined): string {
  if (!name) return '';
  const idx = name.lastIndexOf('/');
  return idx >= 0 ? name.slice(idx + 1) : name;
}

function firestoreDocUrl(projectId: string, docPath: string): string {
  const cleanPath = docPath.replace(/^\/+/, '');
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${cleanPath}`;
}

export async function getFirestoreDoc(
  projectId: string,
  accessToken: string,
  docPath: string
): Promise<Record<string, FirestorePrimitive> | null> {
  const resp = await fetch(firestoreDocUrl(projectId, docPath), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Firestore GET ${docPath} failed (HTTP ${resp.status})`);
  }
  const raw = (await resp.json()) as FirestoreRawDoc;
  return { id: extractDocId(raw.name), ...decodeFirestoreFields(raw.fields) };
}

export async function listFirestoreCollection(
  projectId: string,
  accessToken: string,
  collectionId: string,
  maxPages = 10
): Promise<Array<Record<string, FirestorePrimitive>>> {
  const docs: Array<Record<string, FirestorePrimitive>> = [];
  let pageToken = '';

  for (let page = 0; page < maxPages; page += 1) {
    const qs = new URLSearchParams({ pageSize: '300' });
    if (pageToken) qs.set('pageToken', pageToken);
    const resp = await fetch(
      `${firestoreDocUrl(projectId, collectionId)}?${qs.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!resp.ok) {
      throw new Error(`Firestore LIST ${collectionId} failed (HTTP ${resp.status})`);
    }
    const json = (await resp.json()) as {
      documents?: FirestoreRawDoc[];
      nextPageToken?: string;
    };
    for (const raw of json.documents || []) {
      docs.push({ id: extractDocId(raw.name), ...decodeFirestoreFields(raw.fields) });
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return docs;
}

export async function patchFirestoreDoc(
  projectId: string,
  accessToken: string,
  docPath: string,
  updates: Record<string, unknown>
): Promise<boolean> {
  const entries = Object.entries(updates).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return true;

  const qs = new URLSearchParams();
  const fields: Record<string, FirestoreRawValue> = {};
  for (const [k, v] of entries) {
    qs.append('updateMask.fieldPaths', k);
    fields[k] = encodeFirestoreValue(v);
  }

  const resp = await fetch(`${firestoreDocUrl(projectId, docPath)}?${qs.toString()}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  return resp.ok;
}

export interface FcmDispatchResult {
  status: 'sent' | 'partial' | 'failed' | 'no_token';
  successCount: number;
  failureCount: number;
  prunedTokens: number;
}

interface FcmErrorBody {
  error?: {
    message?: string;
    status?: string;
    details?: Array<{ errorCode?: string }>;
  };
}

function isUnregisteredTokenError(status: number, body: FcmErrorBody): boolean {
  if (status === 404) return true;
  const details = body.error?.details || [];
  if (details.some((d) => d.errorCode === 'UNREGISTERED')) return true;
  const msg = (body.error?.message || '').toLowerCase();
  return (
    msg.includes('not a valid fcm registration token') ||
    msg.includes('registration token is not registered') ||
    msg.includes('requested entity was not found')
  );
}

export async function sendFcmToUser(
  projectId: string,
  accessToken: string,
  uid: string,
  message: {
    title: string;
    body: string;
    data: Record<string, string>;
  }
): Promise<FcmDispatchResult> {
  const tokenDoc = await getFirestoreDoc(projectId, accessToken, `fcm_tokens/${uid}`);
  const rawTokens = tokenDoc && Array.isArray(tokenDoc.tokens) ? tokenDoc.tokens : [];
  const tokens = Array.from(
    new Set(
      rawTokens.filter((t): t is string => typeof t === 'string' && t.trim().length > 10)
    )
  );

  if (tokens.length === 0) {
    return { status: 'no_token', successCount: 0, failureCount: 0, prunedTokens: 0 };
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`;
  const invalidTokens: string[] = [];
  let successCount = 0;
  let failureCount = 0;

  const stringData: Record<string, string> = {};
  for (const [k, v] of Object.entries(message.data)) {
    stringData[k] = String(v ?? '');
  }
  stringData.title = message.title;
  stringData.body = message.body;

  for (let i = 0; i < tokens.length; i += 5) {
    const batch = tokens.slice(i, i + 5);
    await Promise.all(
      batch.map(async (token) => {
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: {
                token,
                notification: {
                  title: message.title,
                  body: message.body,
                },
                data: stringData,
                android: {
                  priority: 'HIGH',
                  notification: {
                    channel_id: 'bloodlink_emergency',
                    sound: 'bloodlink_alert',
                  },
                },
                webpush: {
                  headers: {
                    Urgency: 'high',
                  },
                  notification: {
                    icon: '/icon.svg',
                    badge: '/icon.svg',
                    vibrate: [220, 90, 220, 90, 320],
                    requireInteraction: true,
                    tag: stringData.requestId
                      ? `bloodlink-req-${stringData.requestId}`
                      : 'bloodlink-alert',
                    renotify: true,
                  },
                },
              },
            }),
          });

          if (resp.ok) {
            successCount += 1;
            return;
          }

          failureCount += 1;
          let errBody: FcmErrorBody = {};
          try {
            errBody = (await resp.json()) as FcmErrorBody;
          } catch {
            errBody = {};
          }
          if (isUnregisteredTokenError(resp.status, errBody)) {
            invalidTokens.push(token);
          }
        } catch {
          failureCount += 1;
        }
      })
    );
  }

  if (invalidTokens.length > 0) {
    const remaining = tokens.filter((t) => !invalidTokens.includes(t));
    await patchFirestoreDoc(projectId, accessToken, `fcm_tokens/${uid}`, {
      tokens: remaining,
      updatedAt: new Date().toISOString(),
    }).catch(() => false);
  }

  const status: FcmDispatchResult['status'] =
    successCount > 0 ? (failureCount > 0 ? 'partial' : 'sent') : 'failed';

  return {
    status,
    successCount,
    failureCount,
    prunedTokens: invalidTokens.length,
  };
}
