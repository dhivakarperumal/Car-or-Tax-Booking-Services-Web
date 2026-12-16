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
