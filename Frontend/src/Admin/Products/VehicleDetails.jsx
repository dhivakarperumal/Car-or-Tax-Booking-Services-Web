import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CarFront,
  Check,
  CircleDollarSign,
  ExternalLink,
  FileText,
  Fuel,
  Gauge,
  LoaderCircle,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Wrench,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { displayUserScopedCode } from "../../utils/recordCodes";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case "Available":
      return "bg-emerald-50 text-[#004D40] border-emerald-200";
    case "Booked":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Maintenance":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] px-3.5 py-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p
        className={`mt-1 text-sm font-bold text-slate-800 ${
          mono ? "font-mono tracking-tight" : ""
        }`}
      >
        {value === undefined || value === null || value === "" ? "—" : value}
      </p>
    </div>
  );
}

function VehicleDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [vehicle, setVehicle] = useState(null);
  const [vehicleBookings, setVehicleBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/vehicles/${encodeURIComponent(id)}`),
      api.get("/orders", {
        params: { status: "All", carId: id, vehicleMine: true },
      }).catch((error) => {
        console.error("Failed to fetch bookings for vehicle:", error);
        toast.error(error.response?.data?.message || "Could not load bookings for this vehicle.");
        return { data: [] };
      }),
    ])
      .then(([vehicleRes, ordersRes]) => {
        if (!active) return;
        const data = vehicleRes.data;
        setVehicle(data);
        const images = Array.isArray(data?.images) ? data.images : [];
        const mainIdx = images.findIndex((img) => img?.isMain);
        setActiveImageIndex(mainIdx >= 0 ? mainIdx : 0);

        const orders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        setVehicleBookings(
          orders.filter((item) => String(item.vehicle_id || item.vehicle?.id) === String(data?.id || id)),
        );
      })
      .catch((error) => {
        console.error("Failed to fetch vehicle details:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load vehicle details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const images = useMemo(() => (Array.isArray(vehicle?.images) ? vehicle.images : []), [vehicle]);
  const currentImage = images[activeImageIndex] || images[0];
  const features = useMemo(() => (Array.isArray(vehicle?.features) ? vehicle.features : []), [vehicle]);
  const documents = useMemo(() => (Array.isArray(vehicle?.documents) ? vehicle.documents : []), [vehicle]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-36">
        <LoaderCircle size={32} className="animate-spin text-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading vehicle profile…
        </p>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E2E8E5] bg-white p-14 text-center shadow-xs">
        <CarFront size={40} className="mx-auto text-slate-300" />
        <p className="mt-4 text-lg font-extrabold text-slate-800">Vehicle not found</p>
        <p className="mt-1 text-xs text-slate-500">
          The requested fleet record does not exist or may have been removed.
        </p>
        <Link
          to="/admin/products/all"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft size={14} />
          Back to All Vehicles
        </Link>
      </div>
    );
  }

  const displayName =
    vehicle.name || [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ") || "Untitled Vehicle";
  const vehicleCode = displayUserScopedCode(vehicle.vehicle_code) || `VEH-${vehicle.id}`;

  return (
    <div className="mx-auto max-w-[1480px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Dark-Emerald Fleet Header Banner */}
      <header className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <Link
            to="/admin/products/all"
            className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
            aria-label="Back to all vehicles"
            title="Back to All Vehicles"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
              Fleet Asset Profile · {vehicleCode}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-white">{displayName}</h1>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-extrabold shadow-xs ${getStatusBadgeClasses(
                  vehicle.status || "Available",
                )}`}
              >
                {vehicle.status || "Available"}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  vehicle.publish_status === "Published"
                    ? "bg-white/15 text-[#F5C45E]"
                    : "bg-amber-400/20 text-amber-200"
                }`}
              >
                {vehicle.publish_status || "Draft"}
              </span>
              {vehicle.featured === "Yes" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F5C45E] px-2.5 py-0.5 text-[11px] font-extrabold text-[#002F28]">
                  <Sparkles size={11} /> Featured
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-emerald-100/85">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white/95">
                <CarFront size={13} className="text-[#F5C45E]" />
                {[vehicle.brand, vehicle.model, vehicle.variant, vehicle.manufacturing_year]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
              {vehicle.registration_number && (
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#F5C45E]">
                  {vehicle.registration_number}
                </span>
              )}
              {vehicle.vehicle_location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} className="text-[#F5C45E]" />
                  {vehicle.vehicle_location}
                </span>
              )}
              <span className="font-extrabold text-[#F5C45E]">
                {money(vehicle.price_per_day)} / day
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/products/all"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={14} />
            All Vehicles
          </Link>
          <Link
            to={`/vehicles/${vehicle.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ExternalLink size={14} />
            Storefront View
          </Link>
          <button
            type="button"
            onClick={() => navigate(`/admin/products/add/${vehicle.id}`)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Pencil size={14} />
            Edit Vehicle
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Gallery, Identity, Specs, Features & Policies */}
        <div className="space-y-6 lg:col-span-8">
          {/* Gallery */}
          <section className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Vehicle Photos ({images.length})
              </h2>
              {currentImage?.view && (
                <span className="rounded-full bg-[#F8FAF9] px-3 py-1 text-[11px] font-bold text-[#004D40] ring-1 ring-[#E2E8E5]">
                  {currentImage.view}
                  {currentImage.isMain ? " · Primary" : ""}
                </span>
              )}
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100 bg-slate-100">
              {currentImage?.url ? (
                <img
                  src={resolveMediaUrl(currentImage.url)}
                  alt={currentImage.view || displayName}
                  className="h-72 w-full object-cover sm:h-96"
                />
              ) : (
                <div className="flex h-72 flex-col items-center justify-center gap-2 text-slate-300 sm:h-96">
                  <CarFront size={52} />
                  <p className="text-xs font-semibold text-slate-400">No photos uploaded yet</p>
                </div>
              )}
            </div>

              {images.length > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {images.map((image, idx) => (
                  <button
                    key={`${image.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative h-16 w-24 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                      idx === activeImageIndex
                        ? "border-[#004D40] ring-2 ring-[#004D40]/20"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={resolveMediaUrl(image.url)}
                      alt={image.view || `Photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAF9] px-3 py-1.5 ring-1 ring-[#E2E8E5]">
                <Fuel size={13} className="text-[#0F766E]" />
                {vehicle.fuel_type || "—"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAF9] px-3 py-1.5 ring-1 ring-[#E2E8E5]">
                <UsersRound size={13} className="text-[#0F766E]" />
                {vehicle.seating_capacity ? `${vehicle.seating_capacity} Seats` : "—"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAF9] px-3 py-1.5 ring-1 ring-[#E2E8E5]">
                <Gauge size={13} className="text-[#0F766E]" />
                {vehicle.transmission || "—"}
              </span>
            </div>
          </section>

          {/* Identification & Registration */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <CarFront size={14} className="text-[#004D40]" />
              Basic Information &amp; Identification
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Vehicle Code" value={vehicleCode} mono />
              <DetailRow label="Registration No." value={vehicle.registration_number} mono />
              <DetailRow label="Manufacturing Year" value={vehicle.manufacturing_year} />
              <DetailRow label="Brand" value={vehicle.brand} />
              <DetailRow label="Model" value={vehicle.model} />
              <DetailRow label="Variant" value={vehicle.variant} />
              <DetailRow label="Category" value={vehicle.category} />
              <DetailRow label="Vehicle Type" value={vehicle.vehicle_type} />
              <DetailRow label="Exterior Color" value={vehicle.color} />
              <DetailRow label="VIN" value={vehicle.vin} mono />
              <DetailRow label="Chassis Number" value={vehicle.chassis_number} mono />
              <DetailRow label="Engine Number" value={vehicle.engine_number} mono />
            </div>
          </section>

          {/* Technical Specifications & Features */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Gauge size={14} className="text-[#004D40]" />
              Specifications &amp; Features
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <DetailRow label="Fuel Type" value={vehicle.fuel_type} />
              <DetailRow label="Transmission" value={vehicle.transmission} />
              <DetailRow
                label="Seating Capacity"
                value={vehicle.seating_capacity ? `${vehicle.seating_capacity} Seats` : "—"}
              />
              <DetailRow
                label="Doors"
                value={vehicle.number_of_doors ? `${vehicle.number_of_doors} Doors` : "—"}
              />
              <DetailRow
                label="Engine Capacity"
                value={vehicle.engine_capacity ? `${vehicle.engine_capacity} CC` : "—"}
              />
              <DetailRow
                label="Mileage"
                value={vehicle.mileage ? `${vehicle.mileage} KM/L` : "—"}
              />
              <DetailRow
                label="Maximum Speed"
                value={vehicle.maximum_speed ? `${vehicle.maximum_speed} km/h` : "—"}
              />
              <DetailRow
                label="Boot Space"
                value={vehicle.boot_space ? `${vehicle.boot_space} L` : "—"}
              />
              <DetailRow label="Drive Type" value={vehicle.drive_type} />
              <DetailRow label="Air Conditioning" value={vehicle.air_conditioning} />
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Included Features ({features.length})
              </p>
              {features.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {features.map((feature) => (
                    <span
                      key={feature}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAF9] px-3 py-1.5 text-xs font-bold text-[#004D40] ring-1 ring-[#E2E8E5]"
                    >
                      <Check size={13} className="text-emerald-600" />
                      {feature}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-400">No extra features listed.</p>
              )}
            </div>
          </section>

          {/* Descriptions, Policies & Display Meta */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <FileText size={14} className="text-[#004D40]" />
              Descriptions, Policies &amp; Listing Metadata
            </h2>
            <div className="mt-4 space-y-4">
              {vehicle.short_description && (
                <div>
                  <p className="text-xs font-bold text-slate-500">Short Description</p>
                  <p className="mt-1 text-sm text-slate-700">{vehicle.short_description}</p>
                </div>
              )}
              {vehicle.description && (
                <div>
                  <p className="text-xs font-bold text-slate-500">Full Description</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {vehicle.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Rental Terms
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                    {vehicle.rental_terms || "Standard DriveNow rental terms apply."}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Cancellation Policy
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                    {vehicle.cancellation_policy || "Standard cancellation policy applies."}
                  </p>
                </div>
              </div>
              {vehicle.additional_instructions && (
                <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-4 text-xs text-slate-700">
                  <span className="font-bold text-amber-900">Additional Instructions: </span>
                  {vehicle.additional_instructions}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <DetailRow label="URL Slug" value={vehicle.slug} mono />
                <DetailRow label="Popular Flag" value={vehicle.popular || "No"} />
                <DetailRow label="Display Order" value={vehicle.display_order ?? "0"} />
              </div>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Pricing, Availability, Insurance/Service, Docs & Recent Bookings */}
        <div className="space-y-6 lg:col-span-4">
          {/* Pricing & Tariff */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <CircleDollarSign size={14} className="text-[#004D40]" />
              Rental Pricing &amp; Charges
            </h2>

            <div className="mt-4 rounded-2xl bg-gradient-to-r from-[#002F28] to-[#004D40] p-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                Standard Daily Rate
              </p>
              <p className="mt-1 text-3xl font-black">{money(vehicle.price_per_day)}</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                {vehicle.included_daily_km
                  ? `Includes ${vehicle.included_daily_km} km / day`
                  : "Standard daily tariff"}
              </p>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Hourly Rate</span>
                <span className="font-bold text-slate-900">
                  {vehicle.price_per_hour ? money(vehicle.price_per_hour) : "—"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Weekly Rate</span>
                <span className="font-bold text-slate-900">
                  {vehicle.price_per_week ? money(vehicle.price_per_week) : "—"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Monthly Rate</span>
                <span className="font-bold text-slate-900">
                  {vehicle.price_per_month ? money(vehicle.price_per_month) : "—"}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-slate-600">
                <span>Security Deposit</span>
                <span className="font-bold text-[#004D40]">
                  {vehicle.security_deposit ? money(vehicle.security_deposit) : "—"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Extra KM Charge</span>
                <span className="font-bold text-slate-900">
                  {vehicle.extra_km_charge ? `${money(vehicle.extra_km_charge)} / km` : "—"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Late Return Charge</span>
                <span className="font-bold text-slate-900">
                  {vehicle.late_return_charge ? money(vehicle.late_return_charge) : "—"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Vehicle Discount / Tax</span>
                <span className="font-bold text-slate-900">
                  {vehicle.discount_percentage || 0}% / {vehicle.tax_percentage || 0}%
                </span>
              </div>
            </div>
          </section>

          {/* Availability & Branch Locations */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <MapPin size={14} className="text-[#004D40]" />
              Availability &amp; Locations
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <DetailRow label="Branch / Location" value={vehicle.vehicle_location} />
              <DetailRow label="Pickup Point" value={vehicle.pickup_location} />
              <DetailRow label="Drop-off Point" value={vehicle.dropoff_location} />
              <DetailRow label="Operating Hours" value={vehicle.operating_hours} />
              <DetailRow label="Delivery Available" value={vehicle.delivery_available} />
              <DetailRow
                label="Available Window"
                value={
                  vehicle.available_from || vehicle.available_until
                    ? `${formatDate(vehicle.available_from)} → ${formatDate(vehicle.available_until)}`
                    : "Open Schedule"
                }
              />
              <DetailRow
                label="Min / Max Duration"
                value={`${vehicle.minimum_booking_duration || "—"} hrs / ${vehicle.maximum_booking_duration || "—"} days`}
              />
            </div>
          </section>

          {/* Insurance, Service & Maintenance */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <ShieldCheck size={14} className="text-[#004D40]" />
              Insurance &amp; Maintenance
            </h2>
            <div className="mt-4 space-y-2.5">
              <DetailRow label="Insurance Provider" value={vehicle.insurance_provider} />
              <DetailRow label="Policy Number" value={vehicle.insurance_policy_number} mono />
              <DetailRow label="Insurance Status" value={vehicle.insurance_status} />
              <DetailRow
                label="Insurance Start → Expiry"
                value={`${formatDate(vehicle.insurance_start_date)} → ${formatDate(vehicle.insurance_expiry_date)}`}
              />
              <DetailRow label="PUC Expiry Date" value={formatDate(vehicle.puc_expiry_date)} />
              <DetailRow label="Maintenance Status" value={vehicle.maintenance_status} />
              <DetailRow
                label="Last / Next Service"
                value={`${formatDate(vehicle.last_service_date)} / ${formatDate(vehicle.next_service_date)}`}
              />
              {vehicle.service_notes && (
                <div className="rounded-xl border border-slate-100 bg-[#F8FAF9] p-3 text-xs text-slate-700">
                  <span className="flex items-center gap-1 font-bold text-slate-500">
                    <Wrench size={12} /> Service Notes
                  </span>
                  <p className="mt-1">{vehicle.service_notes}</p>
                </div>
              )}
            </div>
          </section>

          {/* Compliance Documents */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <BadgeCheck size={14} className="text-[#004D40]" />
              Compliance Documents ({documents.length})
            </h2>
            {documents.length > 0 ? (
              <div className="mt-4 space-y-2.5">
                {documents.map((doc, idx) => (
                  <a
                    key={`${doc.url}-${idx}`}
                    href={resolveMediaUrl(doc.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAF9] px-3.5 py-2.5 text-xs transition hover:border-[#004D40]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-800">
                        {doc.type || doc.name || `Document ${idx + 1}`}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {doc.expiry_date ? `Expires ${formatDate(doc.expiry_date)}` : "Uploaded"}
                      </p>
                    </div>
                    <ExternalLink size={14} className="shrink-0 text-[#004D40]" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">No compliance documents uploaded.</p>
            )}
          </section>

          {/* Vehicle Bookings Activity */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              <CalendarDays size={14} className="text-[#004D40]" />
              Booking Activity ({vehicleBookings.length})
            </h2>
            {vehicleBookings.length > 0 ? (
              <div className="mt-4 space-y-2.5">
                {vehicleBookings.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={`/admin/orders/${item.id}`}
                    className="block rounded-xl border border-slate-100 bg-[#F8FAF9] p-3 text-xs transition hover:border-[#004D40]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[#004D40]">
                        {item.booking_code || item.booking_id || `#${item.id}`}
                      </span>
                      <span className="font-bold text-slate-700">{money(item.total_amount)}</span>
                    </div>
                    <p className="mt-1 truncate font-semibold text-slate-700">
                      {item.customer_name || "Customer"} · {item.status}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDate(item.pickup_at)} → {formatDate(item.return_at)}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-400">No bookings recorded for this vehicle yet.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default VehicleDetails;
