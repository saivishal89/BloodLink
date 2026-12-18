export function haversineDistanceKm(
  lat1: number | null,
  lng1: number | null,
  lat2: number | null,
  lng2: number | null
): number {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return 3.5;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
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

export function estimateEtaMinutes(distanceKm: number): number {
  return Math.max(Math.round(distanceKm * 3.4), 4);
}

export function hasGoogleMapsKey(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
}

export function getBrowserLocation(): Promise<{
  lat: number;
  lng: number;
  accuracyMeters: number;
}> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser Geolocation API is unavailable.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Number(position.coords.latitude.toFixed(5)),
          lng: Number(position.coords.longitude.toFixed(5)),
          accuracyMeters: Math.round(position.coords.accuracy || 0),
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(new Error('Location permission denied by browser.'));
        } else if (err.code === 2) {
          reject(new Error('GPS signal unavailable right now.'));
        } else {
          reject(new Error('Location detection timed out.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
}

export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number | null,
  originLng?: number | null
): string {
  const originParam =
    typeof originLat === 'number' && typeof originLng === 'number'
      ? `&origin=${originLat},${originLng}`
      : '';
  return `https://www.google.com/maps/dir/?api=1${originParam}&destination=${destLat},${destLng}`;
}
