let leafletPromise = null;

/**
 * Loads Leaflet (open-source interactive map library) on demand with zero API keys or billing required.
 */
export function loadLeafletApi() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Leaflet requires a browser environment.'));
  }
  if (window.L && typeof window.L.map === 'function') {
    return Promise.resolve(window.L);
  }
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-bloodlink-leaflet-css="true"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.crossOrigin = '';
      link.dataset.bloodlinkLeafletCss = 'true';
      document.head.appendChild(link);
    }

    const existing = document.querySelector('script[data-bloodlink-leaflet-js="true"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.L) resolve(window.L);
        else reject(new Error('Leaflet failed to initialize.'));
      });
      existing.addEventListener('error', () => {
        leafletPromise = null;
        reject(new Error('Unable to load interactive map library.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.crossOrigin = '';
    script.dataset.bloodlinkLeafletJs = 'true';
    script.onload = () => {
      if (window.L) resolve(window.L);
      else {
        leafletPromise = null;
        reject(new Error('Leaflet failed to initialize.'));
      }
    };
    script.onerror = () => {
      leafletPromise = null;
      reject(new Error('Unable to load interactive OpenStreetMap map.'));
    };
    document.head.appendChild(script);
  });

  return leafletPromise;
}
