import { NextRequest, NextResponse } from 'next/server';
import { getCompatibleDonorGroups, isValidBloodGroup } from '@/lib/compatibility';
import {
  getFirestoreDoc,
  getGoogleAccessToken,
  listFirestoreCollection,
  loadServiceAccount,
  patchFirestoreDoc,
  sendFcmToUser,
  verifyFirebaseIdToken,
} from '@/lib/firebaseServer';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const JSON_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Content-Type': 'application/json; charset=utf-8',
};

const DEFAULT_RADIUS_KM = 100;
const ID_PATTERN = /^[A-Za-z0-9_-]{4,160}$/;

function isValidCoords(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function extractBearerToken(req: NextRequest): string {
  const header = req.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  return NextResponse.json(
    { ok: false, error: 'Method not allowed. Use POST.' },
    { status: 405, headers: JSON_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rate = checkRateLimit(`push:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many push requests. Please wait a minute.' },
      { status: 429, headers: JSON_HEADERS }
    );
  }

  const sa = loadServiceAccount();
  if (!sa) {
    return NextResponse.json(
      {
        ok: false,
        status: 'missing_service_account',
        error:
          'Push dispatcher is not configured yet (add FIREBASE_SERVICE_ACCOUNT_JSON secret in Vercel).',
      },
      { status: 503, headers: JSON_HEADERS }
    );
  }

  const idToken = extractBearerToken(req);
  if (!idToken) {
    return NextResponse.json(
      { ok: false, error: 'Missing Authorization Bearer token.' },
      { status: 401, headers: JSON_HEADERS }
    );
  }

  const verified = await verifyFirebaseIdToken(idToken, sa.projectId);
  if (!verified) {
    return NextResponse.json(
      { ok: false, error: 'Invalid or expired Firebase ID token.' },
      { status: 401, headers: JSON_HEADERS }
    );
  }

  let body: { type?: string; requestId?: string; notificationId?: string } = {};
  try {
    body = (await req.json()) as {
      type?: string;
      requestId?: string;
      notificationId?: string;
    };
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON request body.' },
      { status: 400, headers: JSON_HEADERS }
    );
  }

  let accessToken = '';
  try {
    accessToken = await getGoogleAccessToken(sa);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        status: 'oauth_error',
        error: err instanceof Error ? err.message : 'Unable to authenticate push dispatcher.',
      },
      { status: 502, headers: JSON_HEADERS }
    );
  }

  const nowIso = new Date().toISOString();

  // Mode 1: Dispatch FCM push alerts to all registered users for a blood request
  if (body.type === 'blood_request') {
    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
    if (!ID_PATTERN.test(requestId)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid requestId.' },
        { status: 400, headers: JSON_HEADERS }
      );
    }

    const reqDoc = await getFirestoreDoc(
      sa.projectId,
      accessToken,
      `blood_requests/${requestId}`
    );
    if (!reqDoc) {
      return NextResponse.json(
        { ok: false, error: 'Blood request not found.' },
        { status: 404, headers: JSON_HEADERS }
      );
    }

    const creatorUid = String(reqDoc.requestCreatorId || reqDoc.requesterId || '');
    if (!creatorUid || creatorUid !== verified.uid) {
      return NextResponse.json(
        { ok: false, error: 'Only the request creator can trigger push dispatch.' },
        { status: 403, headers: JSON_HEADERS }
      );
    }

    // Idempotency guard: avoid duplicate push blasts within 2 minutes
    const processedAt =
      typeof reqDoc.broadcastProcessedAt === 'string'
        ? Date.parse(reqDoc.broadcastProcessedAt)
        : NaN;
    if (Number.isFinite(processedAt) && Date.now() - processedAt < 120_000) {
      return NextResponse.json(
        {
          ok: true,
          status: 'already_dispatched',
          pushDeliveredCount: Number(reqDoc.pushDeliveredCount || 0),
        },
        { status: 200, headers: JSON_HEADERS }
      );
    }

    const bloodGroupRaw = String(reqDoc.bloodGroup || '');
    if (!isValidBloodGroup(bloodGroupRaw)) {
      return NextResponse.json(
        { ok: false, error: 'Request has invalid blood group.' },
        { status: 400, headers: JSON_HEADERS }
      );
    }

    const hospitalLatRaw = reqDoc.hospitalLat ?? reqDoc.lat;
    const hospitalLngRaw = reqDoc.hospitalLng ?? reqDoc.lng;
    const hospitalLat = typeof hospitalLatRaw === 'number' ? hospitalLatRaw : null;
    const hospitalLng = typeof hospitalLngRaw === 'number' ? hospitalLngRaw : null;
    const hasHospitalCoords =
      hospitalLat !== null && hospitalLng !== null && isValidCoords(hospitalLat, hospitalLng);
    const radiusKm = Number(reqDoc.radiusKm) || DEFAULT_RADIUS_KM;
    const compatibleGroups = getCompatibleDonorGroups(bloodGroupRaw);
    const compatibleLabel = compatibleGroups.join(', ');
    const urgencyLabel = String(reqDoc.urgency || 'urgent').toUpperCase();
    const unitsRequired = Number(reqDoc.unitsRequired) || 1;
    const hospitalName = String(reqDoc.hospitalName || 'Hospital');

    const donors = await listFirestoreCollection(sa.projectId, accessToken, 'donors', 10);
    const recipients: Array<{
      uid: string;
      isCompatible: boolean;
      distanceKm: number | null;
    }> = [];
    const seenUids = new Set<string>();

    for (const donor of donors) {
      const uid = String(donor.userId || donor.id || '');
      if (!uid || uid === creatorUid || seenUids.has(uid)) continue;
      if (donor.notificationsEnabled === false) continue;
      seenUids.add(uid);

      const dLat = typeof donor.lat === 'number' ? donor.lat : null;
      const dLng = typeof donor.lng === 'number' ? donor.lng : null;
      const distanceKm =
        hasHospitalCoords &&
        hospitalLat !== null &&
        hospitalLng !== null &&
        dLat !== null &&
        dLng !== null &&
        isValidCoords(dLat, dLng)
          ? haversineKm(hospitalLat, hospitalLng, dLat, dLng)
          : null;
      const inRadius = distanceKm === null || distanceKm <= radiusKm;
      const isCompatible =
        donor.available !== false &&
        compatibleGroups.includes(String(donor.bloodGroup || '') as typeof compatibleGroups[number]) &&
        inRadius;

      recipients.push({ uid, isCompatible, distanceKm });
    }

    let pushDeliveredCount = 0;
    let noTokenCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipients.length; i += 10) {
      const chunk = recipients.slice(i, i + 10);
      await Promise.all(
        chunk.map(async (recipient) => {
          const distLabel =
            recipient.distanceKm !== null ? ` (~${Math.round(recipient.distanceKm)} km away)` : '';
          const eventType = recipient.isCompatible
            ? 'compatible_blood_emergency'
            : 'community_blood_alert';
          const title = recipient.isCompatible
            ? `BLOOD NEEDED - ${urgencyLabel} (${bloodGroupRaw})`
            : `EMERGENCY SHARE ALERT (${bloodGroupRaw})`;
          const msgBody = recipient.isCompatible
            ? `${unitsRequired} unit(s) at ${hospitalName}${distLabel}. Your blood group matches — tap to respond!`
            : `${unitsRequired} unit(s) needed at ${hospitalName}${distLabel}. Please share with eligible ${compatibleLabel} donors!`;

          const fcmRes = await sendFcmToUser(sa.projectId, accessToken, recipient.uid, {
            title,
            body: msgBody,
            data: {
              eventType,
              requestId,
              targetScreen: 'request-details',
            },
          });

          if (fcmRes.status === 'sent' || fcmRes.status === 'partial') {
            pushDeliveredCount += 1;
          } else if (fcmRes.status === 'no_token') {
            noTokenCount += 1;
          } else {
            failedCount += 1;
          }

          const notifId = `not_${requestId}_${recipient.uid}`;
          await patchFirestoreDoc(sa.projectId, accessToken, `notifications/${notifId}`, {
            deliveryStatus: fcmRes.status,
            fcmSuccessCount: fcmRes.successCount,
            fcmFailureCount: fcmRes.failureCount,
            pushAttemptedAt: nowIso,
          }).catch(() => false);
        })
      );
    }

    const fcmDispatchStatus =
      pushDeliveredCount > 0
        ? failedCount > 0
          ? 'partial'
          : 'sent'
        : recipients.length === 0 || noTokenCount === recipients.length
          ? 'no_tokens'
          : 'failed';

    await patchFirestoreDoc(sa.projectId, accessToken, `blood_requests/${requestId}`, {
      pushDeliveredCount,
      fcmDispatchStatus,
      broadcastProcessedAt: nowIso,
    }).catch(() => false);

    return NextResponse.json(
      {
        ok: true,
        status: fcmDispatchStatus,
        recipientCount: recipients.length,
        pushDeliveredCount,
        noTokenCount,
        failedCount,
      },
      { status: 200, headers: JSON_HEADERS }
    );
  }

  // Mode 2: Dispatch a single lifecycle notification (acceptance, journey, arrived, completed, certificate)
  if (body.type === 'notification') {
    const notificationId =
      typeof body.notificationId === 'string' ? body.notificationId.trim() : '';
    if (!ID_PATTERN.test(notificationId)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid notificationId.' },
        { status: 400, headers: JSON_HEADERS }
      );
    }

    const notif = await getFirestoreDoc(
      sa.projectId,
      accessToken,
      `notifications/${notificationId}`
    );
    if (!notif) {
      return NextResponse.json(
        { ok: false, error: 'Notification not found.' },
        { status: 404, headers: JSON_HEADERS }
      );
    }

    const senderId = String(notif.senderId || '');
    const recipientUserId = String(notif.recipientUserId || '');
    if (!recipientUserId) {
      return NextResponse.json(
        { ok: false, error: 'Notification missing recipientUserId.' },
        { status: 400, headers: JSON_HEADERS }
      );
    }

    let authorized = senderId === verified.uid;
    if (!authorized && typeof notif.donationId === 'string' && ID_PATTERN.test(notif.donationId)) {
      const donationDoc = await getFirestoreDoc(
        sa.projectId,
        accessToken,
        `donations/${notif.donationId}`
      );
      if (donationDoc) {
        authorized =
          String(donationDoc.donorId || '') === verified.uid ||
          String(donationDoc.requesterId || '') === verified.uid;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { ok: false, error: 'Not authorized to dispatch this notification.' },
        { status: 403, headers: JSON_HEADERS }
      );
    }

    if (notif.deliveryStatus === 'sent') {
      return NextResponse.json(
        { ok: true, status: 'already_sent' },
        { status: 200, headers: JSON_HEADERS }
      );
    }

    const fcmRes = await sendFcmToUser(sa.projectId, accessToken, recipientUserId, {
      title: String(notif.title || 'BloodLink Update'),
      body: String(notif.message || 'Open BloodLink to view details.'),
      data: {
        eventType: String(notif.eventType || 'general'),
        requestId: String(notif.requestId || ''),
        donationId: String(notif.donationId || ''),
        targetScreen: String(notif.targetScreen || 'notifications'),
      },
    });

    await patchFirestoreDoc(sa.projectId, accessToken, `notifications/${notificationId}`, {
      deliveryStatus: fcmRes.status,
      fcmSuccessCount: fcmRes.successCount,
      fcmFailureCount: fcmRes.failureCount,
      pushAttemptedAt: nowIso,
    }).catch(() => false);

    return NextResponse.json(
      { ok: true, status: fcmRes.status, ...fcmRes },
      { status: 200, headers: JSON_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: false, error: 'Unsupported dispatch type. Use "blood_request" or "notification".' },
    { status: 400, headers: JSON_HEADERS }
  );
}
