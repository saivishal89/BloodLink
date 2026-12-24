import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  buildOsmEmbedUrl,
  getBrowserLocation,
  INDIA_BOUNDS,
  INDIA_CENTER,
  isBareHospitalQuery,
  isValidCoordinates,
  isWithinIndia,
  normalizeHospitalAddress,
  reverseGeocodeIndia,
  searchPlacesNominatim,
} from '../../utils/geo';
import {
  hasGoogleMapsApiKey,
  loadGoogleMapsPlacesApi,
} from '../../utils/googleMapsLoader';
import { loadLeafletApi } from '../../utils/leafletLoader';
import { StatusBadge } from '../ui/BloodLinkUi';

function extractCityFromComponents(components, formattedAddress) {
  if (Array.isArray(components)) {
    const cityComp =
      components.find((c) => c.types?.includes('locality')) ||
      components.find((c) => c.types?.includes('administrative_area_level_2')) ||
      components.find((c) => c.types?.includes('administrative_area_level_1'));
    if (cityComp?.long_name) return cityComp.long_name;
  }
  const parts = String(formattedAddress || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length >= 3 ? parts[parts.length - 3] : parts[0] || '';
}

function dedupePlaces(rows) {
  const seenIds = new Set();
  const seenLoc = new Set();
  const out = [];
  for (const p of rows) {
    if (!p || !isWithinIndia(p.lat, p.lng)) continue;
    const pid = String(p.id || '').trim();
    if (pid && seenIds.has(pid)) continue;
    const locKey = `${String(p.name || '').toLowerCase()}|${Number(p.lat).toFixed(3)}|${Number(
      p.lng
    ).toFixed(3)}`;
    if (seenLoc.has(locKey)) continue;
    if (pid) seenIds.add(pid);
    seenLoc.add(locKey);
    out.push(p);
  }
  return out;
}

/**
 * India-only Hospital Picker (Google Maps/Places when active, otherwise free
 * interactive Leaflet + OpenStreetMap Nominatim + Photon).
 * - Strictly restricted to India bounds (no world map).
 * - Rejects bare "hospital"-only input and never invents a default location.
 * - Supports tapping directly on the India map to drop & reverse-geocode a pin.
 */
export function GoogleHospitalPicker({
  initialQuery = '',
  selectedHospital,
  onSelectHospital,
  onClearError,
  autoSearchQuery = '',
  compact = false,
}) {
  const gmapsEnabled = hasGoogleMapsApiKey();
  const [gmapsFailed, setGmapsFailed] = useState(false);
  const useGoogleMaps = gmapsEnabled && !gmapsFailed;
  const mapContainerRef = useRef(null);
  const leafletContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletMarkersRef = useRef([]);
  const markersRef = useRef([]);
  const infoWindowRef = useRef(null);
  const placesServiceRef = useRef(null);
  const autoSearchedRef = useRef('');

  const [query, setQuery] = useState(initialQuery || '');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [mapsReady, setMapsReady] = useState(false);
  const [leafletReady, setLeafletReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const [searchError, setSearchError] = useState('');
  const [pinLoading, setPinLoading] = useState(false);

  const pinExactIndiaCoords = useCallback(
    async (lat, lng, sourceLabel = 'map') => {
      if (!isWithinIndia(lat, lng)) {
        setSearchError(
          'Only hospital locations within India are supported. Please pick a location inside India.'
        );
        return;
      }
      setPinLoading(true);
      setSearchError('');
      try {
        const resolved = await reverseGeocodeIndia(lat, lng);
        const merged = {
          placeId: resolved.placeId || `${sourceLabel}:${lat.toFixed(5)},${lng.toFixed(5)}`,
          hospitalName: resolved.hospitalName || selectedHospital?.hospitalName || '',
          hospitalAddress: resolved.hospitalAddress || '',
          city: resolved.city || '',
          lat: resolved.lat,
          lng: resolved.lng,
        };
        if (!merged.hospitalAddress && !merged.city) {
          setSearchError(
            'Could not find a verified street address for that spot. Please zoom in and pin directly on the hospital building.'
          );
          return;
        }
        onSelectHospital(merged);
        onClearError?.();
        if (merged.hospitalName) setQuery(merged.hospitalName);
      } catch (err) {
        setSearchError(
          err instanceof Error
            ? err.message
            : 'Unable to resolve the exact Indian address for this pin.'
        );
      } finally {
        setPinLoading(false);
      }
    },
    [onSelectHospital, onClearError, selectedHospital?.hospitalName]
  );

  const pinExactIndiaCoordsRef = useRef(pinExactIndiaCoords);
  pinExactIndiaCoordsRef.current = pinExactIndiaCoords;

  useEffect(() => {
    if (!useGoogleMaps) return undefined;
    let cancelled = false;
    const prevAuthFailure = window.gm_authFailure;

    const triggerFallback = (reason) => {
      if (cancelled) return;
      console.warn(
        '[BloodLink Maps] Falling back to interactive OpenStreetMap:',
        reason
      );
      setGmapsFailed(true);
      setMapsReady(false);
      setMapsError(
        'Google Maps is unavailable right now — switched automatically to interactive OpenStreetMap.'
      );
    };

    window.gm_authFailure = () => {
      triggerFallback(
        'Google Maps auth failure (check Billing, Maps JavaScript API, Places API, and HTTP referrer restrictions for this domain).'
      );
    };

    loadGoogleMapsPlacesApi()
      .then((gmaps) => {
        if (cancelled || !mapContainerRef.current) return;
        const center =
          selectedHospital && isWithinIndia(selectedHospital.lat, selectedHospital.lng)
            ? { lat: selectedHospital.lat, lng: selectedHospital.lng }
            : INDIA_CENTER;
        const zoom =
          selectedHospital && isWithinIndia(selectedHospital.lat, selectedHospital.lng)
            ? 15
            : 5;

        const map = new gmaps.Map(mapContainerRef.current, {
          center,
          zoom,
          minZoom: 4,
          restriction: {
            latLngBounds: INDIA_BOUNDS,
            strictBounds: true,
          },
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          zoomControl: true,
        });
        map.addListener('click', (e) => {
          const lat = e?.latLng?.lat?.();
          const lng = e?.latLng?.lng?.();
          if (typeof lat === 'number' && typeof lng === 'number') {
            pinExactIndiaCoordsRef.current(lat, lng, 'gmap');
          }
        });
        mapInstanceRef.current = map;
        infoWindowRef.current = new gmaps.InfoWindow();
        placesServiceRef.current = new gmaps.places.PlacesService(map);
        setMapsReady(true);
        setMapsError('');
      })
      .catch((err) => {
        triggerFallback(
          err instanceof Error
            ? err.message
            : 'Unable to load Google Maps JavaScript API.'
        );
      });

    return () => {
      cancelled = true;
      window.gm_authFailure = prevAuthFailure;
    };
    // Initialize map once per mount when Google Maps key is enabled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useGoogleMaps]);

  // Free zero-key interactive Leaflet + OpenStreetMap multi-marker map when Google Maps key is unset or rejected
  useEffect(() => {
    if (useGoogleMaps) return undefined;
    let cancelled = false;

    loadLeafletApi()
      .then((L) => {
        if (cancelled || !leafletContainerRef.current || leafletMapRef.current) return;
        const center =
          selectedHospital && isWithinIndia(selectedHospital.lat, selectedHospital.lng)
            ? [selectedHospital.lat, selectedHospital.lng]
            : [INDIA_CENTER.lat, INDIA_CENTER.lng];
        const zoom =
          selectedHospital && isWithinIndia(selectedHospital.lat, selectedHospital.lng)
            ? 15
            : 5;
        const indiaBounds = L.latLngBounds(
          [INDIA_BOUNDS.south, INDIA_BOUNDS.west],
          [INDIA_BOUNDS.north, INDIA_BOUNDS.east]
        );
        const map = L.map(leafletContainerRef.current, {
          zoomControl: true,
          scrollWheelZoom: true,
          minZoom: 4,
          maxBounds: indiaBounds,
          maxBoundsViscosity: 1.0,
        }).setView(center, zoom);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap (India)',
          maxZoom: 19,
          noWrap: true,
        }).addTo(map);
        map.on('click', (e) => {
          const lat = e?.latlng?.lat;
          const lng = e?.latlng?.lng;
          if (typeof lat === 'number' && typeof lng === 'number') {
            pinExactIndiaCoordsRef.current(lat, lng, 'osm');
          }
        });
        leafletMapRef.current = map;
        setLeafletReady(true);
      })
      .catch(() => {
        // Fallback iframe still works if CDN is blocked
      });

    return () => {
      cancelled = true;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
      setLeafletReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useGoogleMaps]);

  const clearMarkers = useCallback(() => {
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
  }, []);

  const choosePlace = useCallback(
    (place) => {
      if (!place || !isWithinIndia(place.lat, place.lng)) {
        setSearchError(
          'Only hospital locations within India are supported. Select an Indian hospital branch.'
        );
        return;
      }
      const cleanAddr = place.address || normalizeHospitalAddress(place.name, place.displayName);
      const cleanCity = place.city || '';
      if (!cleanAddr && !cleanCity) {
        setSearchError(
          'This result does not include a full address. Select a specific branch or tap directly on the hospital on the map.'
        );
        return;
      }
      const normalized = {
        placeId: place.id,
        hospitalName: place.name,
        hospitalAddress: cleanAddr,
        city: cleanCity,
        lat: Number(place.lat.toFixed(5)),
        lng: Number(place.lng.toFixed(5)),
      };
      onSelectHospital(normalized);
      onClearError?.();
      setQuery(normalized.hospitalName);
      setSearchError('');
    },
    [onSelectHospital, onClearError]
  );

  // Sync map markers for all current search results + highlight selected hospital
  useEffect(() => {
    if (!mapsReady || !mapInstanceRef.current || !window.google?.maps) return;
    const gmaps = window.google.maps;
    const map = mapInstanceRef.current;
    clearMarkers();

    const bounds = new gmaps.LatLngBounds();
    let hasBoundsPoint = false;

    const listToPlot = [...results];
    if (
      selectedHospital &&
      isValidCoordinates(selectedHospital.lat, selectedHospital.lng) &&
      !listToPlot.some((r) => r.id && r.id === selectedHospital.placeId)
    ) {
      listToPlot.push({
        id: selectedHospital.placeId || 'selected',
        name: selectedHospital.hospitalName,
        address: selectedHospital.hospitalAddress,
        city: selectedHospital.city,
        lat: selectedHospital.lat,
        lng: selectedHospital.lng,
      });
    }

    listToPlot.forEach((place) => {
      if (!isValidCoordinates(place.lat, place.lng)) return;
      const isSelected =
        Boolean(selectedHospital?.placeId && place.id === selectedHospital.placeId) ||
        (selectedHospital?.lat === place.lat && selectedHospital?.lng === place.lng);

      const marker = new gmaps.Marker({
        position: { lat: place.lat, lng: place.lng },
        map,
        title: place.name,
        animation: isSelected ? gmaps.Animation.DROP : undefined,
        icon: isSelected
          ? {
              path: gmaps.SymbolPath.CIRCLE,
              scale: 10,
              fillColor: '#D92332',
              fillOpacity: 1,
              strokeColor: '#FFFFFF',
              strokeWeight: 3,
            }
          : {
              path: gmaps.SymbolPath.CIRCLE,
              scale: 7,
              fillColor: '#172033',
              fillOpacity: 0.9,
              strokeColor: '#FFFFFF',
              strokeWeight: 2,
            },
      });

      marker.addListener('click', () => {
        choosePlace(place);
        if (infoWindowRef.current) {
          const safeTitle = String(place.name || '').replace(/</g, '&lt;');
          const safeAddr = String(place.address || place.displayName || '').replace(/</g, '&lt;');
          infoWindowRef.current.setContent(
            `<div style="font-family:Inter,sans-serif;max-width:220px;line-height:1.35">` +
              `<strong style="color:#172033;font-size:12px">${safeTitle}</strong>` +
              `<div style="color:#475569;font-size:11px;margin-top:2px">${safeAddr}</div>` +
              `</div>`
          );
          infoWindowRef.current.open(map, marker);
        }
      });

      markersRef.current.push(marker);
      bounds.extend({ lat: place.lat, lng: place.lng });
      hasBoundsPoint = true;
    });

    if (results.length > 1 && hasBoundsPoint) {
      map.fitBounds(bounds, 48);
    } else if (
      selectedHospital &&
      isValidCoordinates(selectedHospital.lat, selectedHospital.lng)
    ) {
      map.panTo({ lat: selectedHospital.lat, lng: selectedHospital.lng });
      map.setZoom(15);
    } else if (results.length === 1) {
      map.panTo({ lat: results[0].lat, lng: results[0].lng });
      map.setZoom(15);
    }
  }, [mapsReady, results, selectedHospital, clearMarkers, choosePlace]);

  // Sync interactive Leaflet markers (free zero-key mode)
  useEffect(() => {
    if (useGoogleMaps || !leafletReady || !leafletMapRef.current || !window.L) return;
    const L = window.L;
    const map = leafletMapRef.current;

    leafletMarkersRef.current.forEach((m) => map.removeLayer(m));
    leafletMarkersRef.current = [];

    const listToPlot = [...results];
    if (
      selectedHospital &&
      isValidCoordinates(selectedHospital.lat, selectedHospital.lng) &&
      !listToPlot.some((r) => r.id && r.id === selectedHospital.placeId)
    ) {
      listToPlot.push({
        id: selectedHospital.placeId || 'selected',
        name: selectedHospital.hospitalName,
        address: selectedHospital.hospitalAddress,
        city: selectedHospital.city,
        lat: selectedHospital.lat,
        lng: selectedHospital.lng,
      });
    }

    const latLngs = [];
    listToPlot.forEach((place) => {
      if (!isValidCoordinates(place.lat, place.lng)) return;
      const isSelected =
        Boolean(selectedHospital?.placeId && place.id === selectedHospital.placeId) ||
        (selectedHospital?.lat === place.lat && selectedHospital?.lng === place.lng);

      const marker = L.circleMarker([place.lat, place.lng], {
        radius: isSelected ? 10 : 7,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: isSelected ? '#D92332' : '#172033',
        fillOpacity: isSelected ? 1 : 0.85,
      }).addTo(map);

      const safeTitle = String(place.name || '').replace(/</g, '&lt;');
      const safeAddr = String(place.address || place.displayName || '').replace(/</g, '&lt;');
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;max-width:210px;line-height:1.35">` +
          `<strong style="color:#172033;font-size:12px">${safeTitle}</strong>` +
          `<div style="color:#475569;font-size:11px;margin-top:2px">${safeAddr}</div>` +
          `</div>`
      );
      marker.on('click', () => choosePlace(place));
      if (isSelected) marker.openPopup();

      leafletMarkersRef.current.push(marker);
      latLngs.push([place.lat, place.lng]);
    });

    if (results.length > 1 && latLngs.length > 1) {
      map.fitBounds(latLngs, { padding: [36, 36], maxZoom: 15 });
    } else if (
      selectedHospital &&
      isValidCoordinates(selectedHospital.lat, selectedHospital.lng)
    ) {
      map.setView([selectedHospital.lat, selectedHospital.lng], 15);
    } else if (latLngs.length === 1) {
      map.setView(latLngs[0], 15);
    }
  }, [useGoogleMaps, leafletReady, results, selectedHospital, choosePlace]);

  const runSearch = useCallback(
    async (rawQuery) => {
      const q = String(rawQuery ?? query).trim();
      if (isBareHospitalQuery(q)) {
        setSearchError(
          'Enter a specific Indian hospital name and area/city (e.g., "Yashoda Malakpet" or "Gandhi Hospital Hyderabad"). Generic "hospital" alone is not accepted.'
        );
        setResults([]);
        return;
      }
      if (searching) return;
      setSearching(true);
      setSearchError('');
      setResults([]);

      try {
        // Real Google Places Text Search (strictly restricted to India)
        if (useGoogleMaps && mapsReady && placesServiceRef.current && window.google?.maps) {
          const service = placesServiceRef.current;
          const placesStatus = window.google.maps.places.PlacesServiceStatus;
          const gmaps = window.google.maps;
          const indiaLatLngBounds = new gmaps.LatLngBounds(
            { lat: INDIA_BOUNDS.south, lng: INDIA_BOUNDS.west },
            { lat: INDIA_BOUNDS.north, lng: INDIA_BOUNDS.east }
          );
          const withHospital = /hospital|clinic|medical|blood/i.test(q) ? q : `${q} hospital`;
          const formattedQuery = /\bindia\b/i.test(withHospital)
            ? withHospital
            : `${withHospital}, India`;

          try {
            const found = await new Promise((resolve, reject) => {
              const timer = setTimeout(
                () => reject(new Error('Google Places timeout')),
                6000
              );
              service.textSearch(
                {
                  query: formattedQuery,
                  bounds: indiaLatLngBounds,
                  region: 'IN',
                  type: 'hospital',
                },
                (items, status) => {
                  clearTimeout(timer);
                  if (status === placesStatus.OK && Array.isArray(items)) {
                    resolve(items);
                  } else if (status === placesStatus.ZERO_RESULTS) {
                    resolve([]);
                  } else {
                    reject(new Error(`Google Places search status: ${status}`));
                  }
                }
              );
            });

            const normalizedList = dedupePlaces(
              found.map((item) => {
                const lat = Number(item.geometry?.location?.lat?.().toFixed(5));
                const lng = Number(item.geometry?.location?.lng?.().toFixed(5));
                const formatted = item.formatted_address || '';
                return {
                  id: item.place_id,
                  name: item.name || q,
                  address: normalizeHospitalAddress(item.name, formatted) || formatted,
                  displayName: formatted,
                  city: extractCityFromComponents(item.address_components, formatted),
                  lat,
                  lng,
                };
              })
            );

            if (normalizedList.length > 0) {
              setResults(normalizedList);
              return;
            }
          } catch (placesErr) {
            const msg = placesErr instanceof Error ? placesErr.message : String(placesErr || '');
            console.warn('[BloodLink Maps] Places search failed; falling back to OpenStreetMap:', msg);
            if (/REQUEST_DENIED|OVER_QUERY_LIMIT|INVALID_REQUEST|timeout/i.test(msg)) {
              setGmapsFailed(true);
              setMapsReady(false);
              setMapsError(
                'Google Maps is unavailable right now — switched automatically to interactive India OpenStreetMap.'
              );
            }
          }
        }

        // Dual-source free India-only hospital search (Nominatim + Photon)
        const indiaResults = dedupePlaces(await searchPlacesNominatim(q));
        setResults(indiaResults);
        if (indiaResults.length === 0) {
          setSearchError(
            'No matching Indian hospital found. Add the area/city name (e.g., "Apollo Jubilee Hills"), or tap directly on the hospital inside the India map.'
          );
        }
      } catch (err) {
        setSearchError(
          err instanceof Error ? err.message : 'Hospital search failed. Please retry.'
        );
      } finally {
        setSearching(false);
      }
    },
    [query, searching, useGoogleMaps, mapsReady]
  );

  // Auto-search once when OCR extracts a hospital name
  useEffect(() => {
    const trimmed = String(autoSearchQuery || '').trim();
    if (trimmed.length >= 3 && autoSearchedRef.current !== trimmed) {
      autoSearchedRef.current = trimmed;
      setQuery(trimmed);
      runSearch(trimmed);
    }
  }, [autoSearchQuery, runSearch]);

  const handleUseCurrentGps = async () => {
    try {
      const coords = await getBrowserLocation();
      await pinExactIndiaCoords(coords.lat, coords.lng, 'gps');
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to read current GPS coordinates.'
      );
    }
  };

  const hasSelectedCoords =
    selectedHospital && isWithinIndia(selectedHospital.lat, selectedHospital.lng);
  const osmPreview =
    !useGoogleMaps && hasSelectedCoords
      ? buildOsmEmbedUrl(selectedHospital.lat, selectedHospital.lng, 0.015)
      : null;

  return (
    <div className="p-4 rounded-2xl bg-[#F6F7F9] border border-gray-200 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#172033] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#D92332]" />
          Indian Hospital Search &amp; Map Pin
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={pinLoading}
            className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-[#172033] inline-flex items-center gap-1 disabled:opacity-60"
            title="Use only if you are physically at the hospital"
          >
            <LocateFixed className="w-3 h-3 text-[#D92332]" />
            {pinLoading ? 'Locating...' : 'At Hospital (GPS)'}
          </button>
      <StatusBadge
            label={
              useGoogleMaps
                ? mapsReady
                  ? 'India Google Maps'
                  : 'Loading India Map...'
                : 'India Map (OSM + Photon)'
            }
            tone={useGoogleMaps ? (mapsReady ? 'green' : 'amber') : 'green'}
          />
        </div>
      </div>

      {mapsError && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{mapsError}</span>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-2'} gap-4`}>
        <div className="space-y-2.5 min-w-0">
          <div className="flex items-stretch gap-2 w-full min-w-0">
            <input
              type="text"
              placeholder='Hospital + city (e.g., "Yashoda Malakpet")'
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setResults([]);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runSearch(query);
                }
              }}
              className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={() => runSearch(query)}
              disabled={searching}
              className="px-4 py-2.5 rounded-xl bg-[#172033] hover:bg-[#25324D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              {searching ? 'Finding...' : 'Find'}
            </button>
          </div>

          {searchError && (
            <p className="text-[11px] font-semibold text-[#D92332]">{searchError}</p>
          )}

          {results.length > 0 && (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Select one exact hospital branch ({results.length} found)
              </p>
              {results.map((place) => {
                const active = selectedHospital?.placeId === place.id;
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => choosePlace(place)}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs transition-colors ${
                      active
                        ? 'border-[#D92332] bg-[#FDF2F3]'
                        : 'border-gray-200 bg-white hover:border-[#D92332]'
                    }`}
                  >
                    <div className="font-bold text-[#172033] flex items-center justify-between gap-2">
                      <span className="truncate">{place.name}</span>
                      {active && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#D92332] shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                      {place.address || place.displayName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hasSelectedCoords && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-800 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirmed Hospital Location
                </span>
                <a
                  href={buildGoogleMapsDirectionsUrl(
                    selectedHospital.lat,
                    selectedHospital.lng
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-[#172033] inline-flex items-center gap-1 hover:underline"
                >
                  <Navigation className="w-3 h-3 text-[#D92332]" />
                  Directions
                </a>
              </div>
              <p className="font-bold text-[#172033]">
                {selectedHospital.hospitalName || 'Pinned coordinates'}
              </p>
              {selectedHospital.hospitalAddress && (
                <p className="text-[11px] text-slate-600">
                  {selectedHospital.hospitalAddress}
                </p>
              )}
              <p className="text-[10px] text-slate-500 tabular-nums">
                Lat: {selectedHospital.lat} · Lng: {selectedHospital.lng}
                {selectedHospital.placeId ? ` · ID: ${selectedHospital.placeId.slice(0, 18)}` : ''}
              </p>
            </div>
          )}
        </div>

        {/* Interactive India-only Map (Google Maps or Leaflet OSM) */}
        <div className="space-y-1.5">
          <div className="rounded-xl overflow-hidden border border-gray-200 bg-white min-h-[260px] relative z-0">
            {useGoogleMaps ? (
              <div ref={mapContainerRef} className="w-full h-full min-h-[260px]" />
            ) : (
              <div
                ref={leafletContainerRef}
                className="w-full h-full min-h-[260px] bg-slate-100"
              />
            )}
            {!useGoogleMaps && !leafletReady && osmPreview && (
              <iframe
                title="Selected Indian hospital map pin"
                src={osmPreview}
                className="absolute inset-0 w-full h-full border-0"
                loading="lazy"
              />
            )}
          </div>
          <p className="text-[10px] text-slate-500">
            India map only · Tap directly on the hospital building on the map if a local hospital doesn&apos;t appear in search.
          </p>
        </div>
      </div>
    </div>
  );
}
