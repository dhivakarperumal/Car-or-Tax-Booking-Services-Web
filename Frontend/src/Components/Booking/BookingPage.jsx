import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Briefcase, CalendarDays, CarFront, Check, Clock3,
  CreditCard, FileText, Fuel, LoaderCircle, LocateFixed, MapPin, Route, ShieldCheck, Upload,
  UserRound, UsersRound, X,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import {
  calculateRouteDistanceKm,
  fetchCurrentAddressDetails,
  fetchCurrentLocationLabel,
} from "../../utils/geolocation";
import PageHeader from "../CommenComponents/PageHeader";

const steps = ["Trip details", "Your details", "Options & payment", "Review"];
const accessoryOptions = [
  { id: "child-seat", label: "Child seat", price: 250 },
  { id: "gps", label: "GPS navigation", price: 150 },
  { id: "wifi", label: "Portable Wi-Fi", price: 200 },
];
const dayRateDriver = 800;
const dayRateAdditionalDriver = 400;
const dayRateInsurance = 299;
const DEFAULT_GST_SETTINGS = {
  gstEnabled: true,
  gstPercentage: 18,
  taxMode: "Exclusive",
  splitCgstSgst: true,
  applyOnDriver: true,
  applyOnAccessories: true,
};

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const money = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(amount) || 0);

function getVehicleName(vehicle) {
  return vehicle?.name || [vehicle?.brand, vehicle?.model, vehicle?.variant].filter(Boolean).join(" ") || "Selected vehicle";
}

function isPickupInFuture(date, time) {
  const pickupDateTime = new Date(`${date}T${time}`);
  return Number.isFinite(pickupDateTime.getTime()) && pickupDateTime.getTime() > Date.now();
}

function BookingPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedDriverId = searchParams.get("driverId") || "";
  const requestedDriverName = searchParams.get("driverName") || "";
  const [carTypeFilter, setCarTypeFilter] = useState(
    () => searchParams.get("carType") || searchParams.get("category") || "",
  );
  const [vehicles, setVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [gstSettingsState, setGstSettingsState] = useState({
    vehicleId: null,
    settings: DEFAULT_GST_SETTINGS,
  });
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [previews, setPreviews] = useState({});
  const [uploads, setUploads] = useState({});
  const [availability, setAvailability] = useState(null);
  const [locatingAddress, setLocatingAddress] = useState(false);
  const [locatingPickup, setLocatingPickup] = useState(false);
  const [distanceManualOverride, setDistanceManualOverride] = useState(
    () => Boolean(searchParams.get("distance")),
  );
  const [distanceLookup, setDistanceLookup] = useState({ status: "idle", oneWayKm: null, method: "" });
  const [distanceRefreshTick, setDistanceRefreshTick] = useState(0);
  const previewUrls = useRef({});
  const [form, setForm] = useState({
    vehicleId: searchParams.get("vehicle") || "",
    pickupLocation: searchParams.get("location") || "",
    dropLocation: "",
    pickupDate: searchParams.get("pickupDate") || "",
    pickupTime: "10:00",
    returnDate: searchParams.get("returnDate") || "",
    returnTime: "10:00",
    tripType: "round_trip",
    travelDistance: searchParams.get("distance") || "",
    passengers: searchParams.get("passengers") || "1",
    luggage: searchParams.get("luggage") || "0",
    fullName: user?.username || user?.name || "",
    phone: user?.phone || "",
    email: user?.email || "",
    licenseNumber: "",
    aadharNumber: "",
    address: "",
    city: "",
    state: "",
    pinCode: "",
    driveMode: requestedDriverName ? "with_driver" : "self_drive",
    additionalDriver: false,
    insurance: true,
    accessories: [],
    specialRequirements: requestedDriverName
      ? `Requested Chauffeur: ${requestedDriverName}${requestedDriverId ? ` (${requestedDriverId})` : ""}`
      : "",
    notes: "",
    paymentMethod: "pay_at_pickup",
  });

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");
    if (!token) return () => { active = false; };

    api.get("/users/me")
      .then(({ data }) => {
        if (!active || !data) return;
        setForm((current) => ({
          ...current,
          fullName: current.fullName || data.username || data.name || "",
          phone: current.phone || data.phone || "",
          email: current.email || data.email || "",
        }));
      })
      .catch(() => {});

    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!form.vehicleId) return () => { active = false; };

    api.get(`/gst-settings/for-vehicle/${encodeURIComponent(form.vehicleId)}`)
      .then(({ data }) => {
        if (active && data) {
          setGstSettingsState({
            vehicleId: String(form.vehicleId),
            settings: { ...DEFAULT_GST_SETTINGS, ...data },
          });
        }
      })
      .catch((requestError) => {
        console.error("Could not load vehicle owner's GST settings:", requestError);
      });
    return () => { active = false; };
  }, [form.vehicleId]);

  useEffect(() => {
    let active = true;
    api.get("/vehicles/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("The vehicle API returned an invalid response.");
        if (active) setVehicles(data);
      })
      .catch((requestError) => {
        console.error("Could not load vehicles for booking:", requestError);
        if (active) setError("We couldn't load the available vehicles. Please try again.");
      })
      .finally(() => {
        if (active) setLoadingVehicles(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    Object.values(previewUrls.current).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const filteredVehicles = useMemo(() => {
    const needle = carTypeFilter.trim().toLowerCase();
    if (!needle) return vehicles;
    const matches = vehicles.filter((item) => {
      const cat = String(item.category || "").toLowerCase();
      const type = String(item.vehicle_type || "").toLowerCase();
      return cat === needle || type === needle || cat.includes(needle) || type.includes(needle);
    });
    return matches.length > 0 ? matches : vehicles;
  }, [vehicles, carTypeFilter]);

  const vehicle = vehicles.find((item) => String(item.id) === String(form.vehicleId));
  const gstSettings = gstSettingsState.vehicleId === String(form.vehicleId)
    ? gstSettingsState.settings
    : DEFAULT_GST_SETTINGS;
  const rentalDays = useMemo(() => {
    if (!form.pickupDate || !form.returnDate) return 0;
    const start = new Date(`${form.pickupDate}T${form.pickupTime || "00:00"}`);
    const end = new Date(`${form.returnDate}T${form.returnTime || "00:00"}`);
    return end > start ? Math.max(1, Math.ceil((end - start) / 86400000)) : 0;
  }, [form.pickupDate, form.pickupTime, form.returnDate, form.returnTime]);
  const pickupIsInPast = Boolean(
    form.pickupDate && form.pickupTime && !isPickupInFuture(form.pickupDate, form.pickupTime),
  );
  const availabilityKey = `${form.vehicleId}:${form.pickupDate}:${form.pickupTime}:${form.returnDate}:${form.returnTime}`;
  const availabilityForCurrentDates = availability?.key === availabilityKey ? availability.available : null;
  const checkingAvailability = Boolean(
    form.vehicleId && rentalDays && !pickupIsInPast && availabilityForCurrentDates === null,
  );

  useEffect(() => {
    if (!form.vehicleId || !rentalDays || pickupIsInPast) {
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      if (!isPickupInFuture(form.pickupDate, form.pickupTime)) {
        if (active) setAvailability({ key: availabilityKey, available: false });
        return;
      }

      api.get(`/bookings/availability/${encodeURIComponent(form.vehicleId)}`, {
        params: {
          pickupAt: new Date(`${form.pickupDate}T${form.pickupTime}`).toISOString(),
          returnAt: new Date(`${form.returnDate}T${form.returnTime}`).toISOString(),
        },
      })
        .then(({ data }) => {
          if (active) setAvailability({ key: availabilityKey, available: Boolean(data.available) });
        })
        .catch((requestError) => {
          console.error("Could not check vehicle availability:", requestError);
          if (active) setAvailability({ key: availabilityKey, available: false });
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [availabilityKey, form.pickupDate, form.pickupTime, form.returnDate, form.returnTime, form.vehicleId, pickupIsInPast, rentalDays]);

  const trimmedPickupLocation = form.pickupLocation.trim();
  const trimmedDropLocation = form.dropLocation.trim();
  const shouldAutoCalculateDistance = (
    !distanceManualOverride &&
    trimmedPickupLocation.length >= 2 &&
    trimmedDropLocation.length >= 2
  );

  useEffect(() => {
    if (!shouldAutoCalculateDistance) return undefined;

    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setDistanceLookup((current) => ({ ...current, status: "calculating" }));
      calculateRouteDistanceKm(trimmedPickupLocation, trimmedDropLocation, controller.signal)
        .then((result) => {
          if (!active) return;
          if (!result) {
            setDistanceLookup({ status: "not_found", oneWayKm: null, method: "" });
            return;
          }
          const computedKm = form.tripType === "round_trip" ? result.oneWayKm * 2 : result.oneWayKm;
          setForm((current) => ({ ...current, travelDistance: String(computedKm) }));
          setDistanceLookup({
            status: "calculated",
            oneWayKm: result.oneWayKm,
            method: result.method,
          });
        })
        .catch((lookupError) => {
          if (!active || lookupError?.name === "AbortError") return;
          console.warn("Could not auto-calculate travel distance:", lookupError);
          setDistanceLookup({ status: "error", oneWayKm: null, method: "" });
        });
    }, 650);

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [
    distanceRefreshTick,
    form.tripType,
    shouldAutoCalculateDistance,
    trimmedDropLocation,
    trimmedPickupLocation,
  ]);

  const amounts = useMemo(() => {
    const daily = Number(vehicle?.price_per_day) || 0;
    const base = daily * rentalDays;
    const driver = form.driveMode === "with_driver" ? dayRateDriver * rentalDays : 0;
    const additionalDriver = form.additionalDriver ? dayRateAdditionalDriver * rentalDays : 0;
    const accessories = form.accessories.reduce((total, id) => (
      total + (accessoryOptions.find((item) => item.id === id)?.price || 0)
    ), 0);
    const insurance = form.insurance ? dayRateInsurance * rentalDays : 0;
    const service = accessories * rentalDays;
    const discount = Math.round(base * (Number(vehicle?.discount_percentage) || 0) / 100);
    const gstEnabled = gstSettings?.gstEnabled !== false;
    const gstRatePct = gstEnabled ? Math.max(0, Number(gstSettings?.gstPercentage ?? 18)) : 0;
    const taxMode = gstSettings?.taxMode === "Inclusive" ? "Inclusive" : "Exclusive";
    const taxable = Math.max(
      0,
      base -
        discount +
        insurance +
        (gstSettings?.applyOnDriver !== false ? driver + additionalDriver : 0) +
        (gstSettings?.applyOnAccessories !== false ? service : 0),
    );
    const gst = gstRatePct > 0
      ? (taxMode === "Inclusive"
        ? Math.round(taxable - taxable / (1 + gstRatePct / 100))
        : Math.round((taxable * gstRatePct) / 100))
      : 0;
    const deposit = Number(vehicle?.security_deposit) || 0;
    const subtotal = base + driver + additionalDriver + insurance + service - discount;
    return {
      daily,
      base,
      driver,
      additionalDriver,
      insurance,
      service,
      discount,
      gst,
      gstRatePct,
      taxMode,
      deposit,
      total: subtotal + (taxMode === "Inclusive" ? 0 : gst) + deposit,
    };
  }, [form.accessories, form.additionalDriver, form.driveMode, form.insurance, gstSettings, rentalDays, vehicle]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const handleUsePickupGps = async () => {
    if (locatingPickup) return;
    setLocatingPickup(true);
    setError("");
    try {
      const { label } = await fetchCurrentLocationLabel();
      setDistanceManualOverride(false);
      setDistanceLookup({ status: "idle", oneWayKm: null, method: "" });
      setForm((current) => ({ ...current, pickupLocation: label }));
      toast.success("Pickup location filled from GPS.");
    } catch (locError) {
      toast.error(locError.message || "Could not get your live location.");
    } finally {
      setLocatingPickup(false);
    }
  };

  const handleFetchLiveAddress = async () => {
    if (locatingAddress) return;
    setLocatingAddress(true);
    setError("");
    try {
      const details = await fetchCurrentAddressDetails();
      setForm((current) => ({
        ...current,
        address: details.address || current.address,
        city: details.city || current.city,
        state: details.state || current.state,
        pinCode: details.pinCode || current.pinCode,
      }));
      toast.success("Live address details filled.");
    } catch (locError) {
      const message = locError.message || "Could not fetch your live location.";
      toast.error(message);
      setError(message);
    } finally {
      setLocatingAddress(false);
    }
  };

  const validateStepAt = (targetStep) => {
    if (targetStep === 0) {
      if (!vehicle) return "Please select an available vehicle.";
      if (!form.pickupLocation.trim() || !form.dropLocation.trim()) return "Enter both pickup and drop locations.";
      if (!form.pickupDate || !form.returnDate) return "Select your pickup and return dates.";
      if (form.pickupDate < today()) return "Pickup date cannot be in the past.";
      if (!isPickupInFuture(form.pickupDate, form.pickupTime)) return "Pickup date and time must be in the future.";
      if (!rentalDays) return "Return date and time must be after pickup.";
      const distance = Number(form.travelDistance);
      if (!form.travelDistance || !Number.isFinite(distance) || distance <= 0) {
        return "Enter your estimated travel distance in km.";
      }
      const passengersCount = Number(form.passengers);
      if (!Number.isInteger(passengersCount) || passengersCount < 1) {
        return "Enter a valid number of passengers.";
      }
      const maxSeats = Number(vehicle?.seating_capacity);
      if (Number.isInteger(maxSeats) && maxSeats > 0 && passengersCount > maxSeats) {
        return `This vehicle fits up to ${maxSeats} passenger${maxSeats === 1 ? "" : "s"}.`;
      }
      const luggageCount = Number(form.luggage);
      if (form.luggage === "" || !Number.isInteger(luggageCount) || luggageCount < 0) {
        return "Enter a valid luggage count (0 or more).";
      }
      if (checkingAvailability) return "Checking availability. Please wait a moment.";
      if (availabilityForCurrentDates !== true) return "This vehicle is not available for those dates. Choose another period.";
    }
    if (targetStep === 1) {
      if (!form.fullName.trim() || !form.phone.trim() || !form.email.trim()) {
        return "Complete your name, mobile number, and email address.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return "Enter a valid email address.";
      if (!/^[0-9+()\-\s]{8,18}$/.test(form.phone)) return "Enter a valid mobile number.";
      if (!form.address.trim() || !form.city.trim() || !form.state.trim() || !/^\d{6}$/.test(form.pinCode)) {
        return "Complete your address and enter a valid 6-digit PIN code.";
      }
      if (form.driveMode === "self_drive") {
        if (!form.licenseNumber.trim()) return "Enter your driving licence number for self-drive bookings.";
        if (!/^\d{12}$/.test(form.aadharNumber.replace(/\s+/g, ""))) {
          return "Enter a valid 12-digit Aadhaar number for self-drive bookings.";
        }
        if (!previews.licenseFront || !previews.licenseBack) {
          return "Upload both sides of your driving licence.";
        }
        if (!previews.aadharFront || !previews.aadharBack) {
          return "Upload both sides of your Aadhaar card.";
        }
      }
    }
    return "";
  };

  const next = () => {
    const message = validateStepAt(step);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setStep((current) => Math.min(current + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUpload = (event, key) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Each image must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    if (previewUrls.current[key]) URL.revokeObjectURL(previewUrls.current[key]);
    const preview = URL.createObjectURL(file);
    previewUrls.current[key] = preview;
    setUploads((existing) => ({ ...existing, [key]: file }));
    setPreviews((current) => ({ ...current, [key]: preview }));
    setError("");
  };

  const submitBooking = async () => {
    const step0Error = validateStepAt(0);
    if (step0Error) {
      setStep(0);
      setError(step0Error);
      return;
    }
    const step1Error = validateStepAt(1);
    if (step1Error) {
      setStep(1);
      setError(step1Error);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = new FormData();
      const isSelfDrive = form.driveMode === "self_drive";
      Object.entries({
        ...form,
        licenseNumber: isSelfDrive ? form.licenseNumber : "",
        aadharNumber: isSelfDrive ? form.aadharNumber : "",
        additionalDriver: isSelfDrive ? form.additionalDriver : false,
        vehicleId: Number(form.vehicleId),
        pickupAt: new Date(`${form.pickupDate}T${form.pickupTime}`).toISOString(),
        returnAt: new Date(`${form.returnDate}T${form.returnTime}`).toISOString(),
        travelDistance: Number(form.travelDistance),
        passengers: Number(form.passengers),
        luggage: Number(form.luggage),
        accessories: JSON.stringify(form.accessories),
      }).forEach(([key, value]) => payload.append(key, String(value)));
      Object.entries(uploads).forEach(([key, file]) => {
        if (!isSelfDrive && key !== "profilePhoto") return;
        payload.append(key, file);
      });
      const { data } = await api.post("/bookings", payload);
      try {
        const stored = JSON.parse(localStorage.getItem("bookingAccess") || "[]");
        const existing = Array.isArray(stored) ? stored : [];
        localStorage.setItem("bookingAccess", JSON.stringify([
          ...existing.filter((item) => item.bookingId !== data.bookingId),
          { bookingId: data.bookingId, accessToken: data.accessToken },
        ]));
      } catch (storageError) {
        console.error("Could not save booking access on this device:", storageError);
      }
      setBooking(data);
      toast.success("Your booking is confirmed.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (requestError) {
      console.error("Could not create booking:", requestError);
      const message = requestError.response?.data?.message || "We couldn't complete your booking. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedImage = vehicle?.images?.find((image) => image.isMain) || vehicle?.images?.[0];
  const imageUrl = typeof selectedImage === "string" ? selectedImage : selectedImage?.url;
  const fieldClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10";
  const labelClass = "block text-sm font-semibold text-slate-700";

  const uploadField = (title, key, required = false) => (
    <label className="group flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-amber-500 hover:bg-amber-50/40">
      {previews[key] ? (
        <img src={previews[key]} alt={`${title} preview`} className="mb-3 h-28 w-full rounded-xl object-cover" />
      ) : (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm">
          <Upload size={18} />
        </span>
      )}
      <span className="text-sm font-bold text-slate-700">{title}{required && <span className="text-rose-500"> *</span>}</span>
      <span className="mt-1 text-xs text-slate-500">JPG, PNG or WEBP · max 5 MB</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => handleUpload(event, key)} />
    </label>
  );

  if (booking) {
    return (
      <main className="min-h-screen bg-[#f7f8fb] px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-3xl rounded-3xl border border-slate-100 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <BadgeCheck size={34} />
          </div>
          <p className="mt-5 text-center text-xs font-extrabold uppercase tracking-[0.2em] text-amber-600">Booking confirmed</p>
          <h1 className="mt-2 text-center text-3xl font-black text-[#101b36]">You’re all set for the road.</h1>
          <p className="mt-3 text-center text-sm text-slate-500">Your booking is saved. Payment is due at pickup.</p>
          <div className="mt-8 rounded-2xl bg-[#101b36] p-5 text-white sm:flex sm:items-center sm:justify-between">
            <div><p className="text-xs font-semibold uppercase tracking-wider text-white/60">Booking code</p><p className="mt-1 font-mono text-lg font-bold">{booking.bookingCode || booking.bookingId}</p></div>
            <div className="mt-4 sm:mt-0 sm:text-right"><p className="text-xs text-white/60">Payment status</p><p className="mt-1 font-semibold">Pay at pickup</p></div>
          </div>
          <div className="mt-6 grid gap-4 rounded-2xl border border-slate-100 p-5 sm:grid-cols-2">
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Vehicle</p><p className="mt-1 font-bold text-slate-800">{getVehicleName(vehicle)}</p></div>
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Rental period</p><p className="mt-1 font-semibold text-slate-800">{booking.rentalDays} day{booking.rentalDays === 1 ? "" : "s"}</p></div>
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pickup & return</p><p className="mt-1 text-sm font-semibold text-slate-800">{form.pickupLocation} → {form.dropLocation}</p></div>
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Trip details</p><p className="mt-1 text-sm font-semibold text-slate-800">{form.travelDistance} km · {form.passengers} passenger{Number(form.passengers) === 1 ? "" : "s"} · {form.luggage} luggage</p></div>
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total due</p><p className="mt-1 text-lg font-black text-[#101b36]">{money(booking.pricing?.total)}</p></div>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => window.print()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-[#101b36] transition hover:bg-slate-50"><FileText size={17} /> Download invoice</button>
            <Link to="/my-bookings" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#101b36] transition hover:bg-amber-400">View my bookings <ArrowRight size={17} /></Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8fb] pb-16">
      <PageHeader
        title="Your next journey, booked beautifully."
        badge="DriveNow reservations"
        subtitle={
          vehicle
            ? `Reserving ${getVehicleName(vehicle)} — a few quick details and your car will be ready when you are.`
            : "A few quick details and your car will be ready when you are."
        }
        breadcrumbs={[
          { label: "Home", to: "/" },
          ...(vehicle ? [{ label: getVehicleName(vehicle), to: `/vehicles/${encodeURIComponent(vehicle.id)}` }] : []),
          { label: "Booking" },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      >
        <ol className="mt-8 grid max-w-3xl grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-slate-950/50 p-3.5 backdrop-blur-md sm:grid-cols-4 sm:gap-4 sm:p-4">
          {steps.map((label, index) => (
            <li key={label} className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition ${
                    step >= index
                      ? "bg-amber-400 text-[#101b36] shadow-sm shadow-amber-400/30"
                      : "border border-white/20 bg-white/10 text-white/75"
                  }`}
                >
                  {step > index ? <Check size={15} /> : index + 1}
                </span>
                <span
                  className={`truncate text-xs font-bold sm:text-[13px] ${
                    step >= index ? "text-white" : "text-slate-300/75"
                  }`}
                >
                  {label}
                </span>
              </div>
              <span className="mt-2.5 block h-1 overflow-hidden rounded-full bg-white/15">
                <span
                  className={`block h-full rounded-full bg-amber-400 transition-all duration-300 ${
                    step >= index ? "w-full" : "w-0"
                  }`}
                />
              </span>
            </li>
          ))}
        </ol>
      </PageHeader>

      <div className="relative z-20 mx-auto -mt-8 grid max-w-7xl gap-6 px-4 sm:-mt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        <section className="min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-8">
          {error && <div role="alert" className="mb-6 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 p-4 text-sm font-medium text-rose-700"><X size={17} className="mt-0.5 shrink-0" />{error}</div>}

          {step === 0 && (
            <div className="space-y-6">
              <div><p className="text-xs font-bold uppercase tracking-widest text-amber-600">Step 1 of 4</p><h2 className="mt-1 text-2xl font-black text-[#101b36]">Choose your ride & trip</h2></div>
              {requestedDriverName && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                  <span>
                    Preselected Chauffeur:{" "}
                    <strong className="font-extrabold">
                      {requestedDriverName}{requestedDriverId ? ` (${requestedDriverId})` : ""}
                    </strong>
                    {" · "}Chauffeur mode enabled
                  </span>
                  <Link to="/drivers" className="font-bold text-primary-dark underline hover:text-primary">
                    Change driver
                  </Link>
                </div>
              )}
              {carTypeFilter && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                  <span>Showing vehicles matching <strong className="font-extrabold">{carTypeFilter}</strong></span>
                  <button type="button" onClick={() => setCarTypeFilter("")} className="font-bold text-primary-dark underline hover:text-primary">
                    Show all vehicles
                  </button>
                </div>
              )}
              <label className={labelClass}>Select vehicle
                <select className={fieldClass} value={form.vehicleId} onChange={(event) => update("vehicleId", event.target.value)} disabled={loadingVehicles} required>
                  <option value="">{loadingVehicles ? "Loading available vehicles…" : "Choose a vehicle"}</option>
                  {filteredVehicles.map((item) => <option key={item.id} value={item.id}>{getVehicleName(item)} · {money(item.price_per_day)}/day</option>)}
                </select>
              </label>
              {vehicle && (
                <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-3">
                  {imageUrl ? <img src={resolveMediaUrl(imageUrl)} alt={getVehicleName(vehicle)} className="h-20 w-28 rounded-xl object-cover" /> : <span className="flex h-20 w-28 items-center justify-center rounded-xl bg-white text-slate-300"><CarFront size={32} /></span>}
                  <div className="min-w-0 flex-1"><p className="truncate font-bold text-[#101b36]">{getVehicleName(vehicle)}</p><p className="mt-1 text-xs text-slate-500">{[vehicle.category, vehicle.transmission, vehicle.fuel_type, vehicle.seating_capacity && `${vehicle.seating_capacity} seats`].filter(Boolean).join(" · ")}</p></div>
                  <span className="shrink-0 text-sm font-black text-amber-600">{money(vehicle.price_per_day)}<small className="block text-right font-medium text-slate-400">/ day</small></span>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2"><MapPin size={15} className="text-amber-600" /> Pickup location</span>
                    <button
                      type="button"
                      onClick={handleUsePickupGps}
                      disabled={locatingPickup}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 disabled:opacity-60"
                    >
                      {locatingPickup ? <LoaderCircle size={12} className="animate-spin" /> : <LocateFixed size={12} />}
                      {locatingPickup ? "Locating..." : "Use GPS"}
                    </button>
                  </span>
                  <input
                    className={fieldClass}
                    value={form.pickupLocation}
                    onChange={(event) => {
                      setDistanceManualOverride(false);
                      setDistanceLookup({ status: "idle", oneWayKm: null, method: "" });
                      update("pickupLocation", event.target.value);
                    }}
                    placeholder="City, area, or pickup point"
                    required
                  />
                </label>
                <label className={labelClass}>
                  <span className="inline-flex items-center gap-2"><MapPin size={15} className="text-amber-600" /> Drop location</span>
                  <input
                    className={fieldClass}
                    value={form.dropLocation}
                    onChange={(event) => {
                      setDistanceManualOverride(false);
                      setDistanceLookup({ status: "idle", oneWayKm: null, method: "" });
                      update("dropLocation", event.target.value);
                    }}
                    placeholder="City, area, or drop point"
                    required
                  />
                </label>
                <label className={labelClass}><span className="inline-flex items-center gap-2"><CalendarDays size={15} className="text-amber-600" /> Pickup date</span><input className={fieldClass} type="date" min={today()} value={form.pickupDate} onChange={(event) => { update("pickupDate", event.target.value); if (form.returnDate && event.target.value > form.returnDate) update("returnDate", ""); }} required /></label>
                <label className={labelClass}><span className="inline-flex items-center gap-2"><Clock3 size={15} className="text-amber-600" /> Pickup time</span><input className={fieldClass} type="time" value={form.pickupTime} onChange={(event) => update("pickupTime", event.target.value)} required /></label>
                <label className={labelClass}><span className="inline-flex items-center gap-2"><CalendarDays size={15} className="text-amber-600" /> Return date</span><input className={fieldClass} type="date" min={form.pickupDate || today()} value={form.returnDate} onChange={(event) => update("returnDate", event.target.value)} required /></label>
                <label className={labelClass}><span className="inline-flex items-center gap-2"><Clock3 size={15} className="text-amber-600" /> Return time</span><input className={fieldClass} type="time" value={form.returnTime} onChange={(event) => update("returnTime", event.target.value)} required /></label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Trip type
                  <select
                    className={fieldClass}
                    value={form.tripType}
                    onChange={(event) => {
                      const nextTripType = event.target.value;
                      update("tripType", nextTripType);
                      if (!distanceManualOverride && distanceLookup.oneWayKm) {
                        const updatedDistance = nextTripType === "round_trip"
                          ? distanceLookup.oneWayKm * 2
                          : distanceLookup.oneWayKm;
                        setForm((current) => ({
                          ...current,
                          tripType: nextTripType,
                          travelDistance: String(updatedDistance),
                        }));
                      }
                    }}
                  >
                    <option value="round_trip">Round trip</option>
                    <option value="one_way">One way</option>
                  </select>
                </label>
                <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
                  <label className={labelClass}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2"><Route size={15} className="text-amber-600" /> Travel Distance (km)</span>
                      {trimmedPickupLocation.length >= 2 && trimmedDropLocation.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDistanceManualOverride(false);
                            setDistanceRefreshTick((tick) => tick + 1);
                          }}
                          className="text-xs font-semibold text-amber-700 hover:text-amber-800"
                        >
                          Auto
                        </button>
                      )}
                    </span>
                    <input
                      className={fieldClass}
                      type="number"
                      min="1"
                      step="1"
                      value={form.travelDistance}
                      onChange={(event) => {
                        setDistanceManualOverride(true);
                        update("travelDistance", event.target.value);
                      }}
                      placeholder={distanceLookup.status === "calculating" ? "Calculating..." : "Auto or enter km"}
                      required
                    />
                  </label>
                  <label className={labelClass}>
                    <span className="inline-flex items-center gap-2"><UsersRound size={15} className="text-amber-600" /> Number of Passengers</span>
                    <input className={fieldClass} type="number" min="1" max={Number(vehicle?.seating_capacity) > 0 ? Number(vehicle.seating_capacity) : 50} step="1" value={form.passengers} onChange={(event) => update("passengers", event.target.value)} placeholder="e.g. 2" required />
                    {Number(vehicle?.seating_capacity) > 0 && <span className="mt-1 block text-xs font-normal text-slate-400">Max {vehicle.seating_capacity} seats</span>}
                  </label>
                  <label className={labelClass}>
                    <span className="inline-flex items-center gap-2"><Briefcase size={15} className="text-amber-600" /> Luggage (Bags)</span>
                    <input className={fieldClass} type="number" min="0" max="50" step="1" value={form.luggage} onChange={(event) => update("luggage", event.target.value)} placeholder="e.g. 2" required />
                  </label>
                </div>
                {trimmedPickupLocation.length >= 2 && trimmedDropLocation.length >= 2 && (
                  <div className="sm:col-span-2 -mt-2 text-xs">
                    {distanceLookup.status === "calculating" && (
                      <p role="status" className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                        <LoaderCircle size={13} className="animate-spin text-amber-600" />
                        Calculating driving distance between pickup and drop locations…
                      </p>
                    )}
                    {distanceLookup.status === "calculated" && distanceLookup.oneWayKm && (
                      <p className="font-medium text-emerald-700">
                        {distanceManualOverride
                          ? `Route estimate: ~${distanceLookup.oneWayKm} km each way (manually adjusted to ${form.travelDistance || 0} km).`
                          : form.tripType === "round_trip"
                            ? `Auto-calculated ${distanceLookup.method === "route" ? "driving distance" : "estimated distance"}: ~${distanceLookup.oneWayKm} km each way × 2 = ${distanceLookup.oneWayKm * 2} km (Round trip).`
                            : `Auto-calculated ${distanceLookup.method === "route" ? "driving distance" : "estimated distance"}: ~${distanceLookup.oneWayKm} km (One way).`}
                      </p>
                    )}
                    {(distanceLookup.status === "not_found" || distanceLookup.status === "error") && (
                      <p className="font-medium text-amber-700">
                        Could not auto-detect route for these locations — enter Travel Distance manually.
                      </p>
                    )}
                  </div>
                )}
              </div>
              {checkingAvailability && <p role="status" className="flex items-center gap-2 text-sm font-medium text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Checking vehicle availability…</p>}
              {!checkingAvailability && pickupIsInPast && <p role="status" className="text-sm font-semibold text-rose-600">Pickup date and time must be in the future. Choose a later time.</p>}
              {!checkingAvailability && availabilityForCurrentDates === true && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><BadgeCheck size={17} /> This vehicle is available for your dates.</p>}
              {!checkingAvailability && !pickupIsInPast && availabilityForCurrentDates === false && form.pickupDate && form.returnDate && <p role="status" className="text-sm font-semibold text-rose-600">Availability could not be confirmed. Adjust the dates or try again.</p>}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div><p className="text-xs font-bold uppercase tracking-widest text-amber-600">Step 2 of 4</p><h2 className="mt-1 text-2xl font-black text-[#101b36]">A little about you</h2><p className="mt-2 text-sm text-slate-500">Your details help us prepare your rental agreement.</p></div>

              <div>
                <p className="mb-2.5 text-sm font-bold text-slate-700">Driving option</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["self_drive", "Self drive", "Driving licence & Aadhaar required."],
                    ["with_driver", "With driver", "Chauffeur included · No licence/Aadhaar needed."],
                  ].map(([value, title, caption]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        update("driveMode", value);
                        if (value === "with_driver") {
                          setForm((current) => ({ ...current, driveMode: value, additionalDriver: false }));
                        }
                      }}
                      className={`rounded-2xl border p-4 text-left transition ${
                        form.driveMode === value
                          ? "border-amber-400 bg-amber-50/50 ring-2 ring-amber-400/20"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <span className="font-bold text-[#101b36]">{title}</span>
                      <span className="mt-1 block text-xs text-slate-500">{caption}</span>
                      {value === "with_driver" && (
                        <span className="mt-1.5 block text-xs font-bold text-amber-700">
                          +{money(dayRateDriver)} / day
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}><span className="inline-flex items-center gap-2"><UserRound size={15} className="text-amber-600" /> Full name</span><input className={fieldClass} autoComplete="name" value={form.fullName} onChange={(event) => update("fullName", event.target.value)} required /></label>
                <label className={labelClass}>Mobile number<input className={fieldClass} type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+91 98765 43210" required /></label>
                <label className={`${labelClass} ${form.driveMode === "with_driver" ? "sm:col-span-2" : ""}`}>Email address<input className={fieldClass} type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} required /></label>
                {form.driveMode === "self_drive" && (
                  <>
                    <label className={labelClass}>Driving licence number <span className="text-rose-500">*</span><input className={fieldClass} value={form.licenseNumber} onChange={(event) => update("licenseNumber", event.target.value)} placeholder="e.g. TN0120200012345" required /></label>
                    <label className={`${labelClass} sm:col-span-2`}>Aadhaar number (12 digits) <span className="text-rose-500">*</span><input className={fieldClass} inputMode="numeric" maxLength={12} value={form.aadharNumber} onChange={(event) => update("aadharNumber", event.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="Enter 12-digit Aadhaar number" required /></label>
                  </>
                )}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="booking-address" className="text-sm font-semibold text-slate-700">
                      Address
                    </label>
                    <button
                      type="button"
                      disabled={locatingAddress}
                      onClick={() => void handleFetchLiveAddress()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
                    >
                      {locatingAddress ? (
                        <LoaderCircle size={13} className="animate-spin" />
                      ) : (
                        <LocateFixed size={13} />
                      )}
                      {locatingAddress ? "Fetching live location…" : "Use live location"}
                    </button>
                  </div>
                  <input
                    id="booking-address"
                    className={fieldClass}
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(event) => update("address", event.target.value)}
                    placeholder="Street, area, landmark"
                    required
                  />
                </div>
                <label className={labelClass}>City<input className={fieldClass} autoComplete="address-level2" value={form.city} onChange={(event) => update("city", event.target.value)} required /></label>
                <label className={labelClass}>State<input className={fieldClass} autoComplete="address-level1" value={form.state} onChange={(event) => update("state", event.target.value)} required /></label>
                <label className={labelClass}>PIN code<input className={fieldClass} inputMode="numeric" maxLength={6} value={form.pinCode} onChange={(event) => update("pinCode", event.target.value.replace(/\D/g, "").slice(0, 6))} required /></label>
              </div>
              {form.driveMode === "self_drive" ? (
                <div>
                  <h3 className="mb-3 font-bold text-[#101b36]">
                    Self-drive verification documents <span className="text-rose-500">*</span>
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {uploadField("Driving licence front", "licenseFront", true)}
                    {uploadField("Driving licence back", "licenseBack", true)}
                    {uploadField("Aadhaar card front", "aadharFront", true)}
                    {uploadField("Aadhaar card back", "aadharBack", true)}
                    {uploadField("Profile photo (optional)", "profilePhoto")}
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    Images are stored privately with your booking. Please bring your original driving licence and Aadhaar card at pickup.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                    <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-700" />
                    <div>
                      <p className="font-bold">No Driving Licence or Aadhaar Upload Required</p>
                      <p className="mt-0.5 text-emerald-800/85">
                        Since you selected a chauffeur-driven ride, you do not need to enter or upload a driving licence or Aadhaar card.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {uploadField("Profile photo (optional)", "profilePhoto")}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div><p className="text-xs font-bold uppercase tracking-widest text-amber-600">Step 3 of 4</p><h2 className="mt-1 text-2xl font-black text-[#101b36]">Make it your own</h2></div>
              <div><p className="mb-3 text-sm font-bold text-slate-700">Driving option</p><div className="grid gap-3 sm:grid-cols-2">{[["self_drive", "Self drive", "Take the keys and set your own pace."], ["with_driver", "With driver", "Sit back and let a professional drive."]].map(([value, title, caption]) => <button key={value} type="button" onClick={() => { update("driveMode", value); if (value === "with_driver") setForm((current) => ({ ...current, driveMode: value, additionalDriver: false })); }} className={`rounded-2xl border p-4 text-left transition ${form.driveMode === value ? "border-amber-400 bg-amber-50/50 ring-2 ring-amber-400/20" : "border-slate-200 hover:border-slate-300"}`}><span className="font-bold text-[#101b36]">{title}</span><span className="mt-1 block text-xs text-slate-500">{caption}</span>{value === "with_driver" && <span className="mt-2 block text-xs font-bold text-amber-700">+{money(dayRateDriver)} / day</span>}</button>)}</div>{form.driveMode === "self_drive" && <p className="mt-2 text-xs text-slate-500">Additional driver: {money(dayRateAdditionalDriver)} per day.</p>}</div>
              {form.driveMode === "self_drive" && (
                <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4"><input type="checkbox" className="mt-1 accent-amber-500" checked={form.additionalDriver} onChange={(event) => update("additionalDriver", event.target.checked)} /><span><span className="font-bold text-slate-800">Add an additional driver</span><span className="mt-1 block text-xs text-slate-500">Additional driver details can be verified at pickup.</span></span></label>
              )}
              <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4"><input type="checkbox" className="mt-1 accent-amber-500" checked={form.insurance} onChange={(event) => update("insurance", event.target.checked)} /><span><span className="font-bold text-slate-800">Add rental protection</span><span className="mt-1 block text-xs text-slate-500">{money(dayRateInsurance)} per day for added peace of mind.</span></span><ShieldCheck className="ml-auto shrink-0 text-amber-500" size={20} /></label>
              <div><p className="mb-3 text-sm font-bold text-slate-700">Extra accessories</p><div className="grid gap-3 sm:grid-cols-3">{accessoryOptions.map((item) => <label key={item.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4"><input type="checkbox" className="mt-1 accent-amber-500" checked={form.accessories.includes(item.id)} onChange={(event) => update("accessories", event.target.checked ? [...form.accessories, item.id] : form.accessories.filter((id) => id !== item.id))} /><span><span className="block text-sm font-bold text-slate-800">{item.label}</span><span className="mt-1 block text-xs text-slate-500">{money(item.price)} / day</span></span></label>)}</div></div>
              <label className={labelClass}>Special requirements<textarea className={`${fieldClass} min-h-24 resize-y`} value={form.specialRequirements} onChange={(event) => update("specialRequirements", event.target.value)} placeholder="Accessibility requests, delivery instructions…" maxLength={1000} /></label>
              <label className={labelClass}>Additional notes<textarea className={`${fieldClass} min-h-24 resize-y`} value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Anything else we should know?" maxLength={1000} /></label>
              <div><p className="mb-3 text-sm font-bold text-slate-700">Payment method</p><div className="flex items-start gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50/40 p-4"><CreditCard className="mt-0.5 text-amber-600" size={20} /><span><span className="font-bold text-[#101b36]">Pay at pickup</span><span className="mt-1 block text-xs text-slate-500">Pay securely at the rental desk when you collect your vehicle.</span></span><Check className="ml-auto text-amber-600" size={18} /></div><p className="mt-2 text-xs text-slate-400">Online payment options will be available once the payment gateway is configured.</p></div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div><p className="text-xs font-bold uppercase tracking-widest text-amber-600">Step 4 of 4</p><h2 className="mt-1 text-2xl font-black text-[#101b36]">Review your booking</h2><p className="mt-2 text-sm text-slate-500">Check your details before confirming.</p></div>
              <div className="rounded-2xl border border-slate-100 p-5">
                <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Vehicle</p><p className="mt-1 font-bold text-[#101b36]">{getVehicleName(vehicle)}</p></div><button type="button" onClick={() => setStep(0)} className="text-xs font-bold text-amber-700">Edit trip</button></div>
                <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2"><p className="text-sm text-slate-600"><span className="block text-xs font-semibold text-slate-400">Pickup</span>{form.pickupLocation}<br />{form.pickupDate} at {form.pickupTime}</p><p className="text-sm text-slate-600"><span className="block text-xs font-semibold text-slate-400">Return</span>{form.dropLocation}<br />{form.returnDate} at {form.returnTime}</p><p className="text-sm text-slate-600"><span className="block text-xs font-semibold text-slate-400">Trip & Load</span>{form.travelDistance} km · {form.passengers} passenger{Number(form.passengers) === 1 ? "" : "s"} · {form.luggage} luggage bag{Number(form.luggage) === 1 ? "" : "s"}</p><p className="text-sm text-slate-600"><span className="block text-xs font-semibold text-slate-400">Customer</span>{form.fullName}<br />{form.phone} · {form.email}</p><p className="text-sm text-slate-600 sm:col-span-2"><span className="block text-xs font-semibold text-slate-400">Payment</span>Pay at pickup</p></div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-5"><h3 className="font-bold text-[#101b36]">Price breakdown · {rentalDays} day{rentalDays === 1 ? "" : "s"}</h3><div className="mt-3 space-y-2 text-sm">{[[`Rental · ${money(amounts.daily)} × ${rentalDays}`, amounts.base], ["Driver charges", amounts.driver], ["Additional driver", amounts.additionalDriver], ["Insurance", amounts.insurance], ["Extra services", amounts.service], ["Discount", -amounts.discount], [`GST (${amounts.gstRatePct}%${amounts.taxMode === "Inclusive" ? " incl." : ""})`, amounts.gst], ["Refundable security deposit", amounts.deposit]].filter(([, amount]) => amount).map(([label, amount]) => <div key={label} className="flex justify-between gap-4 text-slate-600"><span>{label}</span><span className="font-semibold">{money(amount)}</span></div>)}<div className="flex justify-between border-t border-slate-200 pt-3 text-base font-black text-[#101b36]"><span>Total payable</span><span>{money(amounts.total)}</span></div></div></div>
              <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />By confirming, you agree that the booking is subject to vehicle availability and rental terms. Payment is due at pickup.</p>
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            {step > 0 ? <button type="button" onClick={() => { setStep((current) => current - 1); setError(""); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"><ArrowLeft size={16} /> Previous</button> : <span />}
            {step < 3 ? <button type="button" onClick={next} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-[#101b36] shadow-lg shadow-amber-500/20 transition hover:bg-amber-400">Continue <ArrowRight size={17} /></button> : <button type="button" disabled={submitting} onClick={submitBooking} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-[#101b36] shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-70">{submitting ? <><LoaderCircle size={17} className="animate-spin" /> Confirming…</> : <>Confirm booking <ArrowRight size={17} /></>}</button>}
          </div>
        </section>

        <aside className="hidden lg:block">
          <div className="sticky top-6 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xl shadow-slate-900/5">
            <div className="relative h-48 bg-slate-100">
              {imageUrl ? <img src={resolveMediaUrl(imageUrl)} alt={getVehicleName(vehicle)} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><CarFront size={60} /></div>}
              <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#101b36]">{vehicle?.category || "Your vehicle"}</span>
            </div>
            <div className="p-5">
              <h2 className="text-lg font-black text-[#101b36]">{vehicle ? getVehicleName(vehicle) : "Booking summary"}</h2>
              {vehicle && <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Fuel size={13} />{vehicle.fuel_type || "Fuel"}</span><span className="inline-flex items-center gap-1"><UsersRound size={13} />{vehicle.seating_capacity || "—"} seats</span><span>{vehicle.transmission || "Transmission"}</span></div>}
              {(form.travelDistance || Number(form.passengers) > 0 || Number(form.luggage) >= 0) && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
                  {form.travelDistance && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><Route size={12} className="text-amber-600" />{form.travelDistance} km</span>}
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><UsersRound size={12} className="text-amber-600" />{form.passengers || 1} passenger{Number(form.passengers) === 1 ? "" : "s"}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1"><Briefcase size={12} className="text-amber-600" />{form.luggage || 0} luggage</span>
                </div>
              )}
              <div className="my-5 border-t border-slate-100" />
              <div className="space-y-3 text-sm">{[[`Rental (${rentalDays || 0} days)`, amounts.base], ["Driver", amounts.driver], ["Additional driver", amounts.additionalDriver], ["Insurance", amounts.insurance], ["Extras", amounts.service], [`GST (${amounts.gstRatePct}%${amounts.taxMode === "Inclusive" ? " incl." : ""})`, amounts.gst], ["Deposit", amounts.deposit]].filter(([, amount]) => amount).map(([label, amount]) => <div key={label} className="flex justify-between text-slate-500"><span>{label}</span><span className="font-semibold text-slate-700">{money(amount)}</span></div>)}</div>
              <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4"><span className="text-sm font-bold text-[#101b36]">Estimated total</span><span className="text-xl font-black text-[#101b36]">{money(amounts.total)}</span></div>
              <p className="mt-3 flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={14} className="text-emerald-600" />Secure reservation · pay at pickup</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default BookingPage;
