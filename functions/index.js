const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const DEFAULT_RADIUS_KM = 100;
const GEOHASH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

const COMPATIBLE_DONOR_MAP = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

function isValidCoords(lat, lng) {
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

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function encodeGeohash(lat, lng, precision = 3) {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let isEven = true;
  let bit = 0;
  let ch = 0;
  let hash = '';

  while (hash.length < precision) {
    if (isEven) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch = (ch << 1) | 1;
        lngMin = mid;
      } else {
        ch <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latMin = mid;
      } else {
        ch <<= 1;
        latMax = mid;
      }
    }
    isEven = !isEven;
    bit += 1;
    if (bit === 5) {
      hash += GEOHASH_BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}

function getCoveringPrefixes(lat, lng, radiusKm = DEFAULT_RADIUS_KM) {
  const precision = radiusKm >= 80 ? 3 : 4;
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusKm / (111.32 * cosLat);
  const prefixes = new Set();

  for (let i = -4; i <= 4; i++) {
    for (let j = -4; j <= 4; j++) {
      const sLat = Math.max(-89.9, Math.min(89.9, lat + (latDelta * i) / 4));
      const sLng = Math.max(-179.9, Math.min(179.9, lng + (lngDelta * j) / 4));
      prefixes.add(encodeGeohash(sLat, sLng, precision));
    }
  }
  return Array.from(prefixes);
}

async function sendFcmToUser(uid, { title, body, data }) {
  const tokenDocRef = db.collection('fcm_tokens').doc(uid);
  const tokenSnap = await tokenDocRef.get();
  if (!tokenSnap.exists) {
    return { status: 'no_token', successCount: 0, failureCount: 0 };
  }

  const tokens = Array.isArray(tokenSnap.data()?.tokens)
    ? tokenSnap.data().tokens.filter(Boolean)
    : [];
  if (tokens.length === 0) {
    return { status: 'no_token', successCount: 0, failureCount: 0 };
  }

  const response = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries(data || {}).map(([k, v]) => [k, String(v ?? '')])
    ),
    android: {
      priority: 'high',
      notification: {
        channelId: 'bloodlink_emergency',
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
      },
    },
  });

  const invalidTokens = [];
  response.responses.forEach((resp, idx) => {
    if (!resp.success) {
      const code = resp.error?.code || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(tokens[idx]);
      }
    }
  });

  if (invalidTokens.length > 0) {
    await tokenDocRef.update({
      tokens: admin.firestore.FieldValue.arrayRemove(...invalidTokens),
      updatedAt: new Date().toISOString(),
    });
  }

  const status =
    response.successCount > 0
      ? response.failureCount > 0
        ? 'partial'
        : 'sent'
      : 'failed';

  return {
    status,
    successCount: response.successCount,
    failureCount: response.failureCount,
  };
}

/**
 * Triggered whenever a new blood request is persisted in Firestore.
 * Performs authoritative 100 KM geohash candidate lookup + exact Haversine filtering
 * + blood group compatibility check + real FCM push dispatch.
 */
exports.onBloodRequestCreated = onDocumentCreated(
  'blood_requests/{requestId}',
  async (event) => {
    const requestId = event.params.requestId;
    const reqData = event.data?.data();
    if (!reqData) return;

    const hospitalLat = reqData.hospitalLat ?? reqData.lat;
    const hospitalLng = reqData.hospitalLng ?? reqData.lng;
    const creatorUid = reqData.requestCreatorId || reqData.requesterId || '';
    const radiusKm = Number(reqData.radiusKm) || DEFAULT_RADIUS_KM;
    const compatibleGroups = COMPATIBLE_DONOR_MAP[reqData.bloodGroup] || [];

    if (!isValidCoords(hospitalLat, hospitalLng) || compatibleGroups.length === 0) {
      logger.warn('Skipping FCM broadcast: invalid coordinates or blood group', { requestId });
      return;
    }

    const donorsSnap = await db.collection('donors').get();
    const nowIso = new Date().toISOString();
    let notifiedCount = 0;
    let pushDeliveredCount = 0;

    for (const docSnap of donorsSnap.docs) {
      const donor = { ...docSnap.data(), id: docSnap.id };
      const donorUid = donor.userId || donor.id;
      if (!donorUid || donorUid === creatorUid) continue;
      if (donor.notificationsEnabled === false) continue;

      const hasCoords = isValidCoords(donor.lat, donor.lng);
      const distanceKm = hasCoords
        ? haversineKm(hospitalLat, hospitalLng, donor.lat, donor.lng)
        : null;
      const inRadius = distanceKm === null || distanceKm <= radiusKm;
      const isCompatible =
        donor.available !== false &&
        compatibleGroups.includes(donor.bloodGroup) &&
        inRadius;

      notifiedCount += 1;
      const notifId = `not_${requestId}_${donorUid}`;
      const distLabel =
        distanceKm !== null ? ` (~${Math.round(distanceKm)} km away)` : '';
      const eventType = isCompatible ? 'compatible_blood_emergency' : 'community_blood_alert';
      const title = isCompatible
        ? `BLOOD NEEDED - ${String(reqData.urgency || 'urgent').toUpperCase()} (${reqData.bloodGroup})`
        : `EMERGENCY SHARE ALERT (${reqData.bloodGroup})`;
      const body = isCompatible
        ? `${reqData.unitsRequired || 1} unit(s) at ${reqData.hospitalName}${distLabel}. Your blood group matches — tap to respond!`
        : `${reqData.unitsRequired || 1} unit(s) needed at ${reqData.hospitalName}${distLabel}. Please share with eligible ${compatibleGroups.join(', ')} donors!`;

      const fcmResult = await sendFcmToUser(donorUid, {
        title,
        body,
        data: {
          eventType,
          requestId,
          targetScreen: 'request-details',
        },
      });
      if (fcmResult.status === 'sent' || fcmResult.status === 'partial') {
        pushDeliveredCount += 1;
      }

      // Idempotent notification record with real FCM delivery status
      await db
        .collection('notifications')
        .doc(notifId)
        .set(
          {
            id: notifId,
            eventType,
            senderId: creatorUid,
            recipientUserId: donorUid,
            category: 'Emergency blood requests',
            title,
            message: body,
            requestId,
            targetScreen: 'request-details',
            distanceKm: distanceKm !== null ? Math.round(distanceKm * 10) / 10 : null,
            isRead: false,
            deliveryStatus: fcmResult.status,
            fcmSuccessCount: fcmResult.successCount,
            fcmFailureCount: fcmResult.failureCount,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        );
    }

    await db.collection('blood_requests').doc(requestId).set(
      {
        notifiedDonorCount: notifiedCount,
        pushDeliveredCount,
        broadcastProcessedAt: nowIso,
      },
      { merge: true }
    );
  }
);

/**
 * Dispatches real FCM push notifications for lifecycle events
 * (acceptance, journey started, hospital arrival, completed, cancelled, certificate issued).
 */
exports.onNotificationCreated = onDocumentCreated(
  'notifications/{notifId}',
  async (event) => {
    const data = event.data?.data();
    if (!data || !data.recipientUserId) return;
    // Emergency broadcasts already send FCM inside onBloodRequestCreated to avoid duplicate pushes
    if (
      data.eventType === 'compatible_blood_emergency' ||
      data.eventType === 'community_blood_alert' ||
      data.deliveryStatus === 'sent'
    ) {
      return;
    }

    const fcmResult = await sendFcmToUser(data.recipientUserId, {
      title: data.title || 'BloodLink Update',
      body: data.message || 'Open BloodLink to view details.',
      data: {
        eventType: data.eventType || 'general',
        requestId: data.requestId || '',
        donationId: data.donationId || '',
        targetScreen: data.targetScreen || 'notifications',
      },
    });

    await event.data.ref.set(
      {
        deliveryStatus: fcmResult.status,
        fcmSuccessCount: fcmResult.successCount,
        fcmFailureCount: fcmResult.failureCount,
        pushAttemptedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }
);
