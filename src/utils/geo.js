/**
 * Geographic distance, ETA, browser GPS, and map embed helpers.
 */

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

/**
 * Searches real places/hospitals worldwide using OpenStreetMap Nominatim.
 */
export async function searchPlacesNominatim(queryText) {
  const q = String(queryText || '').trim();
  if (q.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(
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
  return rows.map((row) => {
    const addr = row.address || {};
    const city =
      addr.city || addr.town || addr.village || addr.state_district || addr.state || '';
    const shortName =
      row.name || String(row.display_name || '').split(',')[0]?.trim() || q;
    return {
      id: String(row.place_id),
      name: shortName,
      displayName: row.display_name,
      city,
      lat: Number(Number(row.lat).toFixed(5)),
      lng: Number(Number(row.lon).toFixed(5)),
    };
  });
}
