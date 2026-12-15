import { useEffect, useRef, useState } from "react";
import { CalendarDays, CarFront, Check, ChevronDown, LoaderCircle, LocateFixed, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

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
  const carTypeRef = useRef(null);
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [location, setLocation] = useState("");
  const [carType, setCarType] = useState("");
  const [carTypeOpen, setCarTypeOpen] = useState(false);
  const [carTypes, setCarTypes] = useState([]);
  const [totalVehicles, setTotalVehicles] = useState(0);
  const [typesLoading, setTypesLoading] = useState(true);
  const [pickupCoordinates, setPickupCoordinates] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.allSettled([api.get("/categories"), api.get("/vehicles/public")])
      .then(([categoriesResult, vehiclesResult]) => {
        if (!active) return;

        const categories = categoriesResult.status === "fulfilled" && Array.isArray(categoriesResult.value?.data)
          ? categoriesResult.value.data
          : [];
        const vehicles = vehiclesResult.status === "fulfilled" && Array.isArray(vehiclesResult.value?.data)
          ? vehiclesResult.value.data
          : [];

        const counts = new Map();
        for (const vehicle of vehicles) {
          const seenForVehicle = new Set();
          for (const raw of [vehicle?.category, vehicle?.vehicle_type]) {
            const label = typeof raw === "string" ? raw.trim() : "";
            if (!label) continue;
            const key = label.toLowerCase();
            if (seenForVehicle.has(key)) continue;
            seenForVehicle.add(key);
            counts.set(key, {
              label: counts.get(key)?.label || label,
              count: (counts.get(key)?.count || 0) + 1,
            });
          }
        }

        const merged = new Map();
        for (const category of categories) {
          if (category?.status === "Inactive") continue;
          const label = typeof category?.name === "string" ? category.name.trim() : "";
          if (!label) continue;
          const key = label.toLowerCase();
          merged.set(key, {
            label,
            count: counts.get(key)?.count ?? null,
          });
        }

        for (const [key, entry] of counts.entries()) {
          if (!merged.has(key)) {
            merged.set(key, entry);
          }
        }

        setCarTypes([...merged.values()]);
        setTotalVehicles(vehicles.length);
      })
      .finally(() => {
        if (active) setTypesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!carTypeOpen) return undefined;

    const handleClickOutside = (event) => {
      if (carTypeRef.current && !carTypeRef.current.contains(event.target)) {
        setCarTypeOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setCarTypeOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [carTypeOpen]);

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

        {/* Car Type (API-driven custom dropdown) */}
        <div ref={carTypeRef} className="relative sm:col-span-2 lg:col-span-1">
          <button
            type="button"
            onClick={() => setCarTypeOpen((open) => !open)}
            aria-haspopup="listbox"
            aria-expanded={carTypeOpen}
            className={`${fieldCardClass} w-full cursor-pointer text-left ${
              carTypeOpen ? "border-primary bg-white ring-4 ring-primary/10" : ""
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-light text-primary">
              <CarFront size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Car Type
              </span>
              <span className="mt-0.5 block truncate text-sm font-bold text-slate-800">
                {carType || (typesLoading ? "Loading types…" : "All Types")}
              </span>
            </span>
            <ChevronDown
              size={17}
              aria-hidden="true"
              className={`shrink-0 text-slate-400 transition-transform duration-200 group-hover:text-primary ${
                carTypeOpen ? "rotate-180 text-primary" : ""
              }`}
            />
          </button>

          {carTypeOpen && (
            <div
              role="listbox"
              aria-label="Car types"
              className="absolute left-0 right-0 top-full z-50 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] ring-1 ring-slate-950/5"
            >
              <button
                type="button"
                role="option"
                aria-selected={carType === ""}
                onClick={() => {
                  setCarType("");
                  setCarTypeOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  carType === ""
                    ? "bg-green-light font-bold text-primary-dark"
                    : "font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary"
                }`}
              >
                <span className="truncate">All Types</span>
                <span className="flex shrink-0 items-center gap-2">
                  {totalVehicles > 0 && (
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                      {totalVehicles}
                    </span>
                  )}
                  {carType === "" && <Check size={15} className="text-primary" aria-hidden="true" />}
                </span>
              </button>

              {typesLoading ? (
                <div className="flex items-center gap-2 px-3 py-3 text-xs font-medium text-slate-400">
                  <LoaderCircle size={14} className="animate-spin text-primary" aria-hidden="true" />
                  Loading car types…
                </div>
              ) : carTypes.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-slate-400">No extra categories found</p>
              ) : (
                carTypes.map((item) => {
                  const isSelected = carType.toLowerCase() === item.label.toLowerCase();
                  return (
                    <button
                      key={item.label}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setCarType(item.label);
                        setCarTypeOpen(false);
                      }}
                      className={`mt-0.5 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                        isSelected
                          ? "bg-green-light font-bold text-primary-dark"
                          : "font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary"
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {item.count !== null && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                            {item.count}
                          </span>
                        )}
                        {isSelected && <Check size={15} className="text-primary" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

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
