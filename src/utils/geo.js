/**
 * Geographic distance, ETA, browser GPS, geohashing, and map embed helpers.
 */

export const DEFAULT_EMERGENCY_RADIUS_KM = 100;

const GEOHASH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function isValidCoordinates(lat, lng) {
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

/**
 * Standard base32 Geohash encoder (zero external dependencies).
 */
export function encodeGeohash(lat, lng, precision = 9) {
  if (!isValidCoordinates(lat, lng)) return '';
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
        ch = ch << 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latMin = mid;
      } else {
        ch = ch << 1;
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

/**
 * Generates covering geohash prefixes for a radius search (default 100 km).
 * Always follow with exact Haversine filtering on candidate documents.
 */
export function getGeohashPrefixesForRadius(lat, lng, radiusKm = DEFAULT_EMERGENCY_RADIUS_KM) {
  if (!isValidCoordinates(lat, lng)) return [];
  const precision = radiusKm >= 80 ? 3 : 4;
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusKm / (111.32 * cosLat);
  const prefixes = new Set();
  const steps = 4;

  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      const sampleLat = Math.max(-89.9, Math.min(89.9, lat + (latDelta * i) / steps));
      const sampleLng = Math.max(-179.9, Math.min(179.9, lng + (lngDelta * j) / steps));
      const prefix = encodeGeohash(sampleLat, sampleLng, precision);
      if (prefix) prefixes.add(prefix);
    }
  }
  return Array.from(prefixes);
}

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateEtaMinutes(distanceKm) {
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm)) return 10;
  return Math.max(Math.round(distanceKm * 3.5), 4);
}

export function getBrowserLocation(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(new Error('Location permission denied. Allow GPS in browser settings or select a zone preset.'));
        } else if (err.code === 2) {
          reject(new Error('GPS position unavailable right now. Try selecting a zone preset.'));
        } else {
          reject(new Error('Location request timed out. Try again or pick a zone preset.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
        ...options,
      }
    );
  });
}

export function resolveNearestZone(lat, lng, presets) {
  if (!Array.isArray(presets) || presets.length === 0) {
    return { label: `GPS (${lat.toFixed(3)}, ${lng.toFixed(3)})`, city: 'Live GPS Zone' };
  }

  let closest = presets[0];
  let minDistance = Infinity;
  for (const p of presets) {
    const d = haversineDistanceKm(lat, lng, p.lat, p.lng);
    if (d !== null && d < minDistance) {
      minDistance = d;
      closest = p;
    }
  }

  if (minDistance <= 12) {
    return {
      label: `Near ${closest.label}`,
      city: `${closest.label}, Hyderabad`,
      nearestKm: minDistance,
    };
  }

  return {
    label: `GPS · ${lat.toFixed(3)}, ${lng.toFixed(3)}`,
    city: `Live GPS (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
    nearestKm: minDistance,
  };
}

export function buildOsmEmbedUrl(lat, lng, delta = 0.015) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  const minLng = (lng - delta).toFixed(5);
  const minLat = (lat - delta).toFixed(5);
  const maxLng = (lng + delta).toFixed(5);
  const maxLat = (lat + delta).toFixed(5);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
}

export function buildGoogleMapsSearchUrl(queryOrLat, maybeLng) {
  if (typeof queryOrLat === 'number' && typeof maybeLng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${queryOrLat},${maybeLng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    String(queryOrLat || '')
  )}`;
}

export function buildGoogleMapsDirectionsUrl(destLat, destLng, originLat, originLng) {
  const originParam =
    typeof originLat === 'number' && typeof originLng === 'number'
      ? `&origin=${originLat},${originLng}`
      : '';
  return `https://www.google.com/maps/dir/?api=1${originParam}&destination=${destLat},${destLng}`;
}

export function hasGoogleMapsKey() {
  return Boolean(import.meta.env?.VITE_GOOGLE_MAPS_API_KEY);
}

function normalizeSegment(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeHospitalAddress(name, displayName) {
  const cleanName = normalizeSegment(name);
  const parts = String(displayName || '')
    .split(',')
    .map(normalizeSegment)
    .filter(Boolean);

  const seen = new Set();
  const uniqueParts = [];
  const lowerName = cleanName.toLowerCase();

  for (const part of parts) {
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    // Skip redundant leading hospital name inside address
    if (uniqueParts.length === 0 && lowerName && key === lowerName) {
      seen.add(key);
      continue;
    }
    seen.add(key);
    uniqueParts.push(part);
  }

  return uniqueParts.join(', ') || normalizeSegment(displayName);
}

/**
 * Searches real places/hospitals worldwide using OpenStreetMap Nominatim,
 * returning deduplicated normalized results.
 */
export async function searchPlacesNominatim(queryText) {
  const q = String(queryText || '').trim();
  if (q.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=10&q=${encodeURIComponent(
    q
  )}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Map search failed (${res.status}).`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];

  const seenIds = new Set();
  const seenLocations = new Set();
  const results = [];

  for (const row of rows) {
    const lat = Number(Number(row.lat).toFixed(5));
    const lng = Number(Number(row.lon).toFixed(5));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const stableId =
      row.osm_type && row.osm_id
        ? `${row.osm_type}:${row.osm_id}`
        : String(row.place_id);
    if (seenIds.has(stableId)) continue;

    const addr = row.address || {};
    const city =
      addr.city || addr.town || addr.village || addr.state_district || addr.state || '';
    const shortName =
      normalizeSegment(row.name) ||
      normalizeSegment(String(row.display_name || '').split(',')[0]) ||
      q;
    const cleanAddress = normalizeHospitalAddress(shortName, row.display_name);

    // Deduplicate same hospital returned as multiple OSM nodes/ways near identical coords
    const locKey = `${shortName.toLowerCase()}|${city.toLowerCase()}|${lat.toFixed(3)}|${lng.toFixed(3)}`;
    if (seenLocations.has(locKey)) continue;

    seenIds.add(stableId);
    seenLocations.add(locKey);
    results.push({
      id: stableId,
      name: shortName,
      address: cleanAddress,
      displayName: cleanAddress,
      city: normalizeSegment(city),
      lat,
      lng,
    });

    if (results.length >= 6) break;
  }

  return results;
}
