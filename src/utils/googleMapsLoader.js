let loaderPromise = null;

export function getGoogleMapsApiKey() {
  return String(import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

export function hasGoogleMapsApiKey() {
  const key = getGoogleMapsApiKey();
  return Boolean(key && !key.startsWith('YOUR_'));
}

/**
 * Dynamically loads the Google Maps JavaScript API (with Places library) once per session.
 * Never embeds credentials in source code; reads HTTP-referrer-restricted VITE_GOOGLE_MAPS_API_KEY.
 */
export function loadGoogleMapsPlacesApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps requires a browser environment.'));
  }
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey || apiKey.startsWith('YOUR_')) {
    return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not configured.'));
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-bloodlink-gmaps="true"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps?.places) resolve(window.google.maps);
        else reject(new Error('Google Maps Places library failed to initialize.'));
      });
      existing.addEventListener('error', () => {
        loaderPromise = null;
        reject(new Error('Failed to load Google Maps JavaScript API.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.bloodlinkGmaps = 'true';
    script.onload = () => {
      if (window.google?.maps?.places) {
        resolve(window.google.maps);
      } else {
        loaderPromise = null;
        reject(new Error('Google Maps Places library is unavailable on this key.'));
      }
    };
    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Unable to load Google Maps JavaScript API. Check API key restrictions & billing.'));
    };
    document.head.appendChild(script);
  });

  return loaderPromise;
}
