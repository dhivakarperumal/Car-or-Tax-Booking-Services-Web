import { useRef, useState } from "react";
import { CalendarDays, CarFront, ChevronDown, LoaderCircle, LocateFixed, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

function getToday() {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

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

async function reverseGeocodeLocation(latitude, longitude) {
  const lat = encodeURIComponent(latitude);
  const lon = encodeURIComponent(longitude);

  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    if (response.ok) {
      const data = await response.json();
      const label = formatPlaceParts([
        data.locality,
        data.city,
        data.principalSubdivision,
      ]);
      if (label) return label;
    }
  } catch (error) {
    console.warn("Primary reverse geocoding failed:", error);
  }

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=en`,
    );
    if (response.ok) {
      const data = await response.json();
      const addr = data?.address || {};
      const label = formatPlaceParts([
        addr.suburb || addr.neighbourhood || addr.road,
        addr.city || addr.town || addr.village || addr.county || addr.state_district,
        addr.state,
      ]);
      if (label) return label;
      if (typeof data?.display_name === "string" && data.display_name.trim()) {
        return data.display_name.split(",").slice(0, 3).map((part) => part.trim()).join(", ");
      }
    }
  } catch (error) {
    console.warn("Fallback reverse geocoding failed:", error);
  }

  return `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`;
}

function requestPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function BookingSearchBar() {
  const navigate = useNavigate();
  const pickupDateRef = useRef(null);
  const returnDateRef = useRef(null);
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [location, setLocation] = useState("");
  const [carType, setCarType] = useState("");
  const [pickupCoordinates, setPickupCoordinates] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const searchParams = new URLSearchParams();
    if (location.trim()) searchParams.set("location", location.trim());
    if (pickupDate) searchParams.set("pickupDate", pickupDate);
    if (returnDate) searchParams.set("returnDate", returnDate);
    if (carType) searchParams.set("carType", carType);

    const query = searchParams.toString();
    navigate(`/booking${query ? `?${query}` : ""}`, {
      state: pickupCoordinates ? { pickupCoordinates } : null,
    });
  };

  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setLocationError("Location access is not available in this browser.");
      return;
    }

    setLocationError("");
    setIsLocating(true);

    if (navigator.permissions?.query) {
      try {
        const permission = await navigator.permissions.query({ name: "geolocation" });
        if (permission.state === "denied") {
          setLocationError("Location access is blocked. Allow it in your browser settings.");
          setIsLocating(false);
          return;
        }
      } catch (error) {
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

      const { latitude, longitude } = position.coords;
      setPickupCoordinates({ latitude, longitude });
      const resolvedName = await reverseGeocodeLocation(latitude, longitude);
      setLocation(resolvedName);
    } catch (error) {
      const messages = {
        1: "Location access is blocked. Allow it in browser settings.",
        2: "Location unavailable. Enter your pickup city manually.",
        3: "Location request timed out. Enter it manually.",
      };
      setLocationError(messages[error?.code] || "Could not get your location. Enter it manually.");
    } finally {
      setIsLocating(false);
    }
  };

  const openPicker = (inputRef) => {
    try {
      inputRef.current?.showPicker?.();
    } catch {
      inputRef.current?.focus();
    }
  };

  const fieldCardClass =
    "group relative flex min-w-0 items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5 transition-all hover:border-primary/35 hover:bg-white focus-within:border-primary focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10";

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Quick car booking search"
      className="rounded-3xl border border-white/30 bg-white/95 p-2.5 text-slate-900 shadow-[0_24px_64px_rgba(2,20,16,0.34)] ring-1 ring-slate-950/5 backdrop-blur-xl sm:p-3 lg:rounded-2xl"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-stretch">
        {/* Pickup Location */}
        <div className={`${fieldCardClass} sm:col-span-2 lg:col-span-1`}>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            aria-label="Detect my current location"
            title="Detect my current location"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-light text-primary transition hover:bg-primary hover:text-white disabled:cursor-wait disabled:opacity-60"
          >
            {isLocating ? (
              <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed size={18} aria-hidden="true" />
            )}
          </button>
          <label className="min-w-0 flex-1 cursor-text">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Pickup Location
            </span>
            <input
              type="text"
              name="location"
              placeholder={isLocating ? "Detecting location…" : "City, airport or area"}
              autoComplete="address-level2"
              value={location}
              onChange={(event) => {
                setLocation(event.target.value);
                setPickupCoordinates(null);
                if (locationError) setLocationError("");
              }}
              className="mt-0.5 w-full min-w-0 truncate bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:font-medium placeholder:text-slate-400"
            />
          </label>
        </div>

        {/* Pickup Date */}
        <div
          onClick={() => openPicker(pickupDateRef)}
          className={`${fieldCardClass} cursor-pointer`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-light text-primary">
            <CalendarDays size={18} aria-hidden="true" />
          </span>
          <label className="min-w-0 flex-1 cursor-pointer">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Pickup Date
            </span>
            <input
              ref={pickupDateRef}
              type="date"
              name="pickupDate"
              min={getToday()}
              value={pickupDate}
              onChange={(event) => {
                const nextDate = event.target.value;
                setPickupDate(nextDate);
                if (returnDate && nextDate && nextDate > returnDate) {
                  setReturnDate("");
                }
              }}
              aria-label="Pickup date"
              className="mt-0.5 w-full min-w-0 cursor-pointer bg-transparent text-sm font-bold text-slate-800 outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-50 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
            />
          </label>
        </div>

        {/* Return Date */}
        <div
          onClick={() => openPicker(returnDateRef)}
          className={`${fieldCardClass} cursor-pointer`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-light text-primary">
            <CalendarDays size={18} aria-hidden="true" />
          </span>
          <label className="min-w-0 flex-1 cursor-pointer">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Return Date
            </span>
            <input
              ref={returnDateRef}
              type="date"
              name="returnDate"
              min={pickupDate || getToday()}
              value={returnDate}
              onChange={(event) => setReturnDate(event.target.value)}
              aria-label="Return date"
              className="mt-0.5 w-full min-w-0 cursor-pointer bg-transparent text-sm font-bold text-slate-800 outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-50 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
            />
          </label>
        </div>

        {/* Car Type */}
        <label className={`${fieldCardClass} cursor-pointer sm:col-span-2 lg:col-span-1`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-light text-primary">
            <CarFront size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Car Type
            </span>
            <span className="relative mt-0.5 flex items-center">
              <select
                name="carType"
                value={carType}
                onChange={(event) => setCarType(event.target.value)}
                className="w-full min-w-0 appearance-none bg-transparent pr-6 text-sm font-bold text-slate-800 outline-none cursor-pointer"
              >
                <option value="">All Types</option>
                <option value="Hatchback">Hatchback</option>
                <option value="Sedan">Sedan</option>
                <option value="SUV">SUV</option>
                <option value="Luxury">Luxury</option>
              </select>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute right-0 text-slate-400 transition group-hover:text-primary"
              />
            </span>
          </span>
        </label>

        {/* Submit CTA */}
        <button
          type="submit"
          className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-primary/25 transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99] sm:col-span-2 lg:col-span-1 lg:px-7"
        >
          <Search size={18} aria-hidden="true" />
          <span>Search Cars</span>
        </button>
      </div>

      {locationError && (
        <p role="status" className="mt-2 px-1 text-xs font-medium text-rose-600">
          {locationError}
        </p>
      )}
    </form>
  );
}

export default BookingSearchBar;
