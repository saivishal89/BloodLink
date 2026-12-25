/**
 * Geographic distance, ETA, browser GPS, geohashing, and map embed helpers.
 */

export const DEFAULT_EMERGENCY_RADIUS_KM = 100;

export const INDIA_BOUNDS = {
  south: 6.46,
  west: 68.1,
  north: 37.1,
  east: 97.42,
};

export const INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };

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

export function isWithinIndia(lat, lng) {
  return (
    isValidCoordinates(lat, lng) &&
    lat >= INDIA_BOUNDS.south &&
    lat <= INDIA_BOUNDS.north &&
    lng >= INDIA_BOUNDS.west &&
    lng <= INDIA_BOUNDS.east
  );
}

/**
 * Rejects bare generic words like "hospital", "clinic", "medical" so we never
 * invent or pick a random default hospital location.
 */
export function isBareHospitalQuery(rawQuery) {
  const cleaned = String(rawQuery || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 3) return true;
  const genericOnly = cleaned
    .replace(
      /\b(hospital|hospitals|hosp|clinic|clinics|medical|centre|center|blood|bank|care|super|speciality|specialty|multispeciality|multispecialty|nursing|home|india|near|me|nearby)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
  return genericOnly.length < 2;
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
  return Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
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

function isHealthcarePlace(row) {
  const blob = `${row.osm_key || ''} ${row.osm_value || ''} ${row.class || ''} ${row.type || ''} ${
    row.name || ''
  } ${row.displayName || ''}`.toLowerCase();
  return /\b(hospital|clinic|doctors|healthcare|nursing_home|blood_bank|medical|nursing|health|infirmary|institute of medical|aiims|kims|nims|apollo|yashoda|care|fortis|max|manipal|rainbow|medanta|narayana|aster)\b/.test(
    blob
  );
}

function bigrams(str) {
  const s = String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (s.length < 2) return new Set();
  const out = new Set();
  for (let i = 0; i < s.length - 1; i += 1) {
    out.add(s.slice(i, i + 2));
  }
  return out;
}

function tokenMatchesFuzzy(token, haystack) {
  if (!token || !haystack) return false;
  if (haystack.includes(token)) return true;
  if (token.length < 4) return false;
  const tokBigrams = bigrams(token);
  if (tokBigrams.size === 0) return false;
  const words = haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  for (const w of words) {
    if (Math.abs(w.length - token.length) > 3) continue;
    const wb = bigrams(w);
    let overlap = 0;
    for (const bg of tokBigrams) {
      if (wb.has(bg)) overlap += 1;
    }
    const dice = (2 * overlap) / (tokBigrams.size + wb.size);
    if (dice >= 0.58) return true;
  }
  return false;
}

function scoreIndiaHospitalResult(item, rawQuery) {
  const q = rawQuery.toLowerCase().trim();
  const qTokens = q
    .replace(/\b(hospital|hospitals|hosp|clinic|medical|centre|center|india)\b/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const nameLower = String(item.name || '').toLowerCase();
  const addrLower = String(item.address || '').toLowerCase();
  const combined = `${nameLower} ${addrLower}`;
  let score = 0;
  if (item.isHealthcare) score += 50;
  if (nameLower.includes(q)) score += 35;
  let matchedAll = qTokens.length > 0;
  for (const tok of qTokens) {
    if (nameLower.includes(tok)) {
      score += 18;
    } else if (addrLower.includes(tok)) {
      score += 10;
    } else if (tokenMatchesFuzzy(tok, combined)) {
      score += 8;
    } else {
      matchedAll = false;
    }
  }
  if (matchedAll) score += 25;
  if (item.city) score += 4;
  if (item.address && item.address !== item.name) score += 4;
  return score;
}

function buildSmartQueryVariants(q) {
  const hasHospitalWord = /\b(hospital|clinic|medical|blood|nursing|health|institute)\b/i.test(q);
  const primary = hasHospitalWord ? [q] : [`${q} hospital`, q];

  const coreTokens = q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(
      /\b(hospital|hospitals|hosp|clinic|clinics|medical|college|institute|sciences|centre|center|blood|bank|super|speciality|specialty|multispeciality|multispecialty|nursing|home|care|india)\b/g,
      ' '
    )
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const fallback = [];
  if (coreTokens.length >= 2) {
    const first = coreTokens[0];
    const rest = coreTokens.slice(1).join(' ');
    fallback.push(`${first} hospital`, `${first} medical`, `${first} institute`);
    if (rest.length >= 3) fallback.push(rest);
  } else if (coreTokens.length === 1) {
    const only = coreTokens[0];
    fallback.push(`${only} medical`, `${only} institute`, only);
  }

  const dedupeList = (arr) => Array.from(new Set(arr.map(normalizeSegment).filter((s) => s.length >= 3)));
  return {
    primary: dedupeList(primary),
    fallback: dedupeList(fallback).filter((v) => !primary.includes(v)),
    coreTokens,
  };
}

async function fetchNominatimIndia(queryText) {
  const viewbox = `${INDIA_BOUNDS.west},${INDIA_BOUNDS.north},${INDIA_BOUNDS.east},${INDIA_BOUNDS.south}`;
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&viewbox=${viewbox}&bounded=1&limit=15&q=${encodeURIComponent(
    queryText
  )}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];

  const out = [];
  for (const row of rows) {
    const lat = Number(Number(row.lat).toFixed(5));
    const lng = Number(Number(row.lon).toFixed(5));
    if (!isWithinIndia(lat, lng)) continue;

    const addr = row.address || {};
    const countryCode = String(addr.country_code || '').toLowerCase();
    if (countryCode && countryCode !== 'in') continue;

    const city = normalizeSegment(
      addr.city || addr.town || addr.village || addr.suburb || addr.state_district || addr.county || addr.state || ''
    );
    const shortName =
      normalizeSegment(row.name) ||
      normalizeSegment(String(row.display_name || '').split(',')[0]) ||
      '';
    const cleanAddress = normalizeHospitalAddress(shortName, row.display_name);
    if (!shortName || (!cleanAddress && !city)) continue;

    out.push({
      id:
        row.osm_type && row.osm_id
          ? `${row.osm_type}:${row.osm_id}`
          : `nom:${row.place_id}`,
      name: shortName,
      address: cleanAddress,
      displayName: cleanAddress,
      city,
      lat,
      lng,
      isHealthcare: isHealthcarePlace({
        class: row.class,
        type: row.type,
        name: shortName,
        displayName: cleanAddress,
      }),
    });
  }
  return out;
}

async function fetchPhotonIndia(queryText) {
  const bbox = `${INDIA_BOUNDS.west},${INDIA_BOUNDS.south},${INDIA_BOUNDS.east},${INDIA_BOUNDS.north}`;
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    queryText
  )}&limit=15&lat=${INDIA_CENTER.lat}&lon=${INDIA_CENTER.lng}&bbox=${bbox}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const data = await res.json();
  const features = Array.isArray(data?.features) ? data.features : [];

  const out = [];
  for (const feat of features) {
    const coords = feat?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(Number(coords[0]).toFixed(5));
    const lat = Number(Number(coords[1]).toFixed(5));
    if (!isWithinIndia(lat, lng)) continue;

    const p = feat.properties || {};
    const cc = String(p.countrycode || '').toUpperCase();
    if (cc && cc !== 'IN') continue;

    const name = normalizeSegment(p.name || p.street || '');
    const city = normalizeSegment(p.city || p.town || p.district || p.county || p.state || '');
    const addrParts = [p.housenumber, p.street, p.locality, p.district, p.city, p.state, p.postcode]
      .map(normalizeSegment)
      .filter(Boolean);
    const rawAddr = addrParts.join(', ');
    const cleanAddress = normalizeHospitalAddress(name, rawAddr || city);
    if (!name || (!cleanAddress && !city)) continue;

    out.push({
      id: p.osm_type && p.osm_id ? `${p.osm_type}:${p.osm_id}` : `pho:${lat}_${lng}`,
      name,
      address: cleanAddress,
      displayName: cleanAddress,
      city,
      lat,
      lng,
      isHealthcare: isHealthcarePlace({
        osm_key: p.osm_key,
        osm_value: p.osm_value,
        name,
        displayName: cleanAddress,
      }),
    });
  }
  return out;
}

/**
 * Searches real Indian hospitals & healthcare locations using both
 * OpenStreetMap Nominatim (countrycodes=in) and Photon (bbox=India).
 * Strictly excludes non-India results and bare/default locations.
 */
export async function searchPlacesNominatim(queryText) {
  const q = normalizeSegment(queryText);
  if (isBareHospitalQuery(q)) return [];

  const { primary, fallback, coreTokens } = buildSmartQueryVariants(q);

  const runBatch = async (variants) => {
    const settled = await Promise.allSettled(
      variants.flatMap((variant) => [
        fetchNominatimIndia(variant),
        fetchPhotonIndia(variant),
      ])
    );
    const rows = [];
    for (const s of settled) {
      if (s.status === 'fulfilled' && Array.isArray(s.value)) {
        rows.push(...s.value);
      }
    }
    return rows;
  };

  let combined = await runBatch(primary);
  const healthcareHits = combined.filter((item) => item.isHealthcare).length;

  // Retry with relaxed brand/medical/institute/locality variants for small Indian hospitals
  // or minor spelling typos (e.g., "cmr hospital kandlokoya" vs "CMR Institute of Medical Sciences, Kandlakoya")
  if (healthcareHits < 3 && fallback.length > 0) {
    const extra = await runBatch(fallback);
    combined = [...combined, ...extra];
  }

  const seenIds = new Set();
  const seenLocations = new Set();
  const deduped = [];

  for (const item of combined) {
    if (!isWithinIndia(item.lat, item.lng)) continue;
    if (seenIds.has(item.id)) continue;
    const locKey = `${item.name.toLowerCase()}|${item.city.toLowerCase()}|${item.lat.toFixed(
      3
    )}|${item.lng.toFixed(3)}`;
    if (seenLocations.has(locKey)) continue;

    seenIds.add(item.id);
    seenLocations.add(locKey);
    const score = scoreIndiaHospitalResult(item, q);
    // When we fell back to broad terms, keep only relevant matches (avoid unrelated towns/shops)
    if (
      coreTokens.length > 0 &&
      !item.isHealthcare &&
      !coreTokens.some((tok) =>
        tokenMatchesFuzzy(tok, `${item.name} ${item.address}`.toLowerCase())
      )
    ) {
      continue;
    }
    deduped.push({
      ...item,
      _score: score,
    });
  }

  deduped.sort((a, b) => b._score - a._score);
  return deduped.slice(0, 12).map(({ _score, isHealthcare, ...clean }) => clean);
}

/**
 * Reverse-geocodes an Indian lat/lng pin to a real street address & city
 * (never returns a bare/default location outside India).
 */
export async function reverseGeocodeIndia(lat, lng) {
  if (!isWithinIndia(lat, lng)) {
    throw new Error('Selected location is outside India. BloodLink supports Indian hospitals only.');
  }
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=18&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error('Unable to resolve address for this map pin.');
  }
  const row = await res.json();
  const addr = row?.address || {};
  const countryCode = String(addr.country_code || '').toLowerCase();
  if (countryCode && countryCode !== 'in') {
    throw new Error('Selected location is outside India. BloodLink supports Indian hospitals only.');
  }

  const rawName = normalizeSegment(
    row?.name || addr.amenity || addr.hospital || addr.building || ''
  );
  const city = normalizeSegment(
    addr.city || addr.town || addr.village || addr.suburb || addr.state_district || addr.state || ''
  );
  const formatted = normalizeHospitalAddress(rawName, row?.display_name || '');
  return {
    placeId:
      row?.osm_type && row?.osm_id
        ? `${row.osm_type}:${row.osm_id}`
        : `pin:${lat.toFixed(5)},${lng.toFixed(5)}`,
    hospitalName: rawName,
    hospitalAddress: formatted,
    city,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}
