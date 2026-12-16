function formatPlaceParts(parts) {
  const seen = new Set();
  const cleaned = [];
  for (const part of parts) {
    const trimmed = typeof part === "string" ? part.trim() : "";
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned.slice(0, 3).join(", ");
}

async function reverseGeocodeDetails(latitude, longitude) {
  const lat = encodeURIComponent(latitude);
  const lon = encodeURIComponent(longitude);

  let bigData = null;
  let nominatim = null;

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=en`,
    );
    if (response.ok) {
      nominatim = await response.json();
    }
  } catch (error) {
    console.warn("Nominatim reverse geocoding failed:", error);
  }

  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    if (response.ok) {
      bigData = await response.json();
    }
  } catch (error) {
    console.warn("BigDataCloud reverse geocoding failed:", error);
  }

  const addr = nominatim?.address || {};
  const streetLine = formatPlaceParts([
    [addr.house_number, addr.road].filter(Boolean).join(" "),
    addr.neighbourhood || addr.suburb || addr.residential || bigData?.locality,
  ]);
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    bigData?.city ||
    bigData?.locality ||
    "";
  const state = addr.state || bigData?.principalSubdivision || "";
  const rawPin = String(addr.postcode || bigData?.postcode || "").replace(/\D/g, "").slice(0, 6);

  const label =
    formatPlaceParts([bigData?.locality || addr.suburb || addr.road, city, state]) ||
    (typeof nominatim?.display_name === "string"
      ? nominatim.display_name.split(",").slice(0, 3).map((p) => p.trim()).join(", ")
      : `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`);

  return {
    label,
    address: streetLine || label,
    city,
    state,
    pinCode: rawPin,
  };
}

function requestPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function getCurrentCoords() {
  if (!navigator.geolocation) {
    throw new Error("Location access is not available in this browser.");
  }

  if (navigator.permissions?.query) {
    try {
      const permission = await navigator.permissions.query({ name: "geolocation" });
      if (permission.state === "denied") {
        throw new Error("Location access is blocked. Allow it in your browser settings.");
      }
    } catch (error) {
      if (error?.message?.includes("blocked")) throw error;
      console.warn("Could not check browser location permission:", error);
    }
  }

  try {
    let position;
    try {
      position = await requestPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      });
    } catch (firstError) {
      if (firstError?.code === 1) throw firstError;
      position = await requestPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      });
    }

    return position.coords;
  } catch (error) {
    const messages = {
      1: "Location access is blocked. Allow it in browser settings.",
      2: "Location unavailable. Enter your location manually.",
      3: "Location request timed out. Enter it manually.",
    };
    throw new Error(messages[error?.code] || error?.message || "Could not get your location. Enter it manually.");
  }
}

export async function fetchCurrentLocationLabel() {
  const { latitude, longitude } = await getCurrentCoords();
  const details = await reverseGeocodeDetails(latitude, longitude);
  return { label: details.label, latitude, longitude };
}

export async function fetchCurrentAddressDetails() {
  const { latitude, longitude } = await getCurrentCoords();
  const details = await reverseGeocodeDetails(latitude, longitude);
  return { ...details, latitude, longitude };
}

const geocodeCache = new Map();
const routeDistanceCache = new Map();

export async function geocodeLocation(query, signal) {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (trimmed.length < 2) return null;

  const cacheKey = trimmed.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey);
  }

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(trimmed)}&limit=1&accept-language=en`,
    { signal },
  );
  if (!response.ok) {
    throw new Error("Could not look up location coordinates.");
  }

  const results = await response.json();
  const first = Array.isArray(results) ? results[0] : null;
  if (!first) {
    geocodeCache.set(cacheKey, null);
    return null;
  }

  const coords = {
    latitude: Number(first.lat),
    longitude: Number(first.lon),
    displayName: first.display_name || trimmed,
  };
  if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
    return null;
  }

  geocodeCache.set(cacheKey, coords);
  return coords;
}

function haversineDistanceKm(from, to) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export async function calculateRouteDistanceKm(fromLocation, toLocation, signal) {
  const [fromCoords, toCoords] = await Promise.all([
    geocodeLocation(fromLocation, signal),
    geocodeLocation(toLocation, signal),
  ]);

  if (!fromCoords || !toCoords) {
    return null;
  }

  const routeKey = `${fromCoords.latitude.toFixed(4)},${fromCoords.longitude.toFixed(4)}->${toCoords.latitude.toFixed(4)},${toCoords.longitude.toFixed(4)}`;
  if (routeDistanceCache.has(routeKey)) {
    return routeDistanceCache.get(routeKey);
  }

  try {
    const response = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${fromCoords.longitude},${fromCoords.latitude};${toCoords.longitude},${toCoords.latitude}?overview=false`,
      { signal },
    );
    if (response.ok) {
      const data = await response.json();
      const meters = Number(data?.routes?.[0]?.distance);
      if (Number.isFinite(meters) && meters >= 0) {
        const result = {
          oneWayKm: Math.max(1, Math.round(meters / 1000)),
          method: "route",
          fromName: fromCoords.displayName,
          toName: toCoords.displayName,
        };
        routeDistanceCache.set(routeKey, result);
        return result;
      }
    }
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    console.warn("OSRM driving distance lookup failed, falling back to road estimate:", error);
  }

  const straightKm = haversineDistanceKm(fromCoords, toCoords);
  const result = {
    oneWayKm: Math.max(1, Math.round(straightKm * 1.2)),
    method: "estimate",
    fromName: fromCoords.displayName,
    toName: toCoords.displayName,
  };
  routeDistanceCache.set(routeKey, result);
  return result;
}
