import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, CarFront, CheckCircle2,
  ClipboardList, Clock3, CreditCard, Fuel, Gauge, MapPin, ShieldCheck,
  Sparkles, Star, UsersRound, Wrench,
} from "lucide-react";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import RelatedVehicles from "./RelatedVehicles";
import { resolveMediaUrl } from "../../utils/media";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

const detailTabs = [
  { id: "specs", label: "Specifications", icon: CarFront },
  { id: "features", label: "Features", icon: Sparkles },
  { id: "pricing", label: "Pricing & Limits", icon: CreditCard },
  { id: "availability", label: "Pickup & Hours", icon: MapPin },
  { id: "policies", label: "Terms & Safety", icon: ShieldCheck },
];

function VehiclesDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [activeTab, setActiveTab] = useState("specs");
  const [loadedId, setLoadedId] = useState(null);
  const [error, setError] = useState("");
  const loading = String(loadedId) !== String(id);

  useEffect(() => {
    let active = true;

    api.get(`/vehicles/public/${encodeURIComponent(id)}`)
      .then(({ data }) => {
        if (!data || String(data.id) !== String(id)) {
          throw new Error("The vehicle API returned invalid vehicle details.");
        }
        if (active) {
          setVehicle(data);
          setActiveImage(0);
          setActiveTab("specs");
          setError("");
          setLoadedId(id);
        }
      })
      .catch((requestError) => {
        console.error("Could not load vehicle details:", requestError);
        if (active) {
          setError(requestError.response?.data?.message || "Vehicle details are temporarily unavailable.");
          setVehicle(null);
          setLoadedId(id);
        }
      });

    return () => { active = false; };
  }, [id]);

  const images = useMemo(() => {
    if (!Array.isArray(vehicle?.images)) return [];
    return vehicle.images.map((image) => {
      const source = typeof image === "string" ? image : image?.url;
      return source ? { src: resolveMediaUrl(source), view: typeof image === "object" ? image.view : "" } : null;
    }).filter(Boolean);
  }, [vehicle]);
  const name = vehicle?.name || [vehicle?.brand, vehicle?.model, vehicle?.variant].filter(Boolean).join(" ");
  const rating = Number(vehicle?.rating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const booking = () => navigate(`/booking?vehicle=${encodeURIComponent(vehicle.id)}`);

  if (loading) {
    return (
      <>
        <PageHeader
          title="Vehicle Details"
          badge="Loading"
          subtitle="Fetching vehicle specifications and availability."
        />
        <main className="min-h-[65vh] bg-background py-12">
          <PageContainer>
            <div role="status" className="grid gap-8 lg:grid-cols-2">
              <div className="aspect-[4/3] animate-pulse rounded-3xl bg-slate-200" />
              <div className="space-y-5 py-5">
                <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
                <div className="h-10 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-24 animate-pulse rounded bg-slate-100" />
                <div className="h-12 w-1/2 animate-pulse rounded bg-slate-200" />
              </div>
            </div>
          </PageContainer>
        </main>
      </>
    );
  }

  if (error || !vehicle) {
    return (
      <>
        <PageHeader
          title="Vehicle Details"
          badge="Unavailable"
          subtitle="This vehicle could not be loaded right now."
        />
        <main className="min-h-[65vh] bg-background py-16">
          <PageContainer>
            <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <CarFront size={42} className="mx-auto text-slate-300" />
              <h1 className="mt-4 text-2xl font-black text-heading">Vehicle unavailable</h1>
              <p role="alert" className="mt-2 text-sm text-slate-600">{error || "This vehicle could not be found."}</p>
              <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-dark"><ArrowLeft size={16} /> Back to vehicles</Link>
            </div>
          </PageContainer>
        </main>
      </>
    );
  }

  const currentImage = images[activeImage]?.src || images[0]?.src;
  const vehicleSubtitle = [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ");
  const headerSubtitle = vehicle.short_description
    || (vehicle.name && vehicleSubtitle && vehicle.name !== vehicleSubtitle ? vehicleSubtitle : "")
    || "Explore full specifications, rental pricing, and instant booking options.";
  const headerMeta = [
    vehicle.fuel_type ? { label: vehicle.fuel_type, icon: Fuel } : null,
    vehicle.transmission ? { label: vehicle.transmission, icon: CarFront } : null,
    vehicle.seating_capacity ? { label: `${vehicle.seating_capacity} seats`, icon: UsersRound } : null,
    vehicle.vehicle_location ? { label: vehicle.vehicle_location, icon: MapPin } : null,
  ].filter(Boolean);
  const specifications = [
    { label: "Fuel type", value: vehicle.fuel_type, icon: Fuel },
    { label: "Transmission", value: vehicle.transmission, icon: CarFront },
    { label: "Seats", value: vehicle.seating_capacity ? `${vehicle.seating_capacity} people` : "", icon: UsersRound },
    { label: "Model year", value: vehicle.manufacturing_year, icon: CalendarDays },
    { label: "Mileage", value: vehicle.mileage, icon: Gauge },
    { label: "Pickup area", value: vehicle.vehicle_location, icon: MapPin },
  ].filter((item) => item.value);

  const fullSpecifications = [
    { label: "Brand", value: vehicle.brand },
    { label: "Model", value: vehicle.model },
    { label: "Variant", value: vehicle.variant },
    { label: "Category", value: vehicle.category },
    { label: "Ride type", value: vehicle.vehicle_type },
    { label: "Model year", value: vehicle.manufacturing_year },
    { label: "Color", value: vehicle.color },
    { label: "Fuel type", value: vehicle.fuel_type },
    { label: "Transmission", value: vehicle.transmission },
    { label: "Drive type", value: vehicle.drive_type },
    { label: "Seating capacity", value: vehicle.seating_capacity ? `${vehicle.seating_capacity} seats` : "" },
    { label: "Doors", value: vehicle.number_of_doors ? `${vehicle.number_of_doors} doors` : "" },
    { label: "Engine capacity", value: vehicle.engine_capacity ? `${vehicle.engine_capacity} CC` : "" },
    { label: "Mileage", value: vehicle.mileage ? `${vehicle.mileage} km/l` : "" },
    { label: "Top speed", value: vehicle.maximum_speed ? `${vehicle.maximum_speed} km/h` : "" },
    { label: "Boot space", value: vehicle.boot_space ? `${vehicle.boot_space} L` : "" },
    { label: "Air conditioning", value: vehicle.air_conditioning },
  ].filter((item) => item.value !== undefined && item.value !== null && String(item.value).trim() !== "");

  const pricingItems = [
    Number(vehicle.price_per_hour) > 0 ? { label: "Hourly rate", value: `${money(vehicle.price_per_hour)} / hr` } : null,
    { label: "Daily rate", value: `${money(vehicle.price_per_day)} / day`, highlight: true },
    Number(vehicle.price_per_week) > 0 ? { label: "Weekly rate", value: `${money(vehicle.price_per_week)} / week` } : null,
    Number(vehicle.price_per_month) > 0 ? { label: "Monthly rate", value: `${money(vehicle.price_per_month)} / month` } : null,
    Number(vehicle.security_deposit) > 0 ? { label: "Security deposit (refundable)", value: money(vehicle.security_deposit) } : null,
    Number(vehicle.included_daily_km) > 0 ? { label: "Included daily distance", value: `${vehicle.included_daily_km} km / day` } : null,
    Number(vehicle.extra_km_charge) > 0 ? { label: "Extra distance charge", value: `${money(vehicle.extra_km_charge)} / km` } : null,
    Number(vehicle.late_return_charge) > 0 ? { label: "Late return charge", value: `${money(vehicle.late_return_charge)} / hr` } : null,
    Number(vehicle.discount_percentage) > 0 ? { label: "Active discount", value: `${vehicle.discount_percentage}% off` } : null,
    Number(vehicle.tax_percentage) > 0 ? { label: "Applicable tax", value: `${vehicle.tax_percentage}%` } : null,
  ].filter(Boolean);

  const availabilityItems = [
    { label: "Availability status", value: vehicle.status || "Available" },
    { label: "Primary branch", value: vehicle.vehicle_location },
    { label: "Pickup location", value: vehicle.pickup_location || vehicle.vehicle_location },
    { label: "Drop-off location", value: vehicle.dropoff_location || vehicle.pickup_location || vehicle.vehicle_location },
    { label: "Operating hours", value: vehicle.operating_hours || "24 Hours / Flexible" },
    { label: "Delivery available", value: vehicle.delivery_available },
    {
      label: "Minimum booking",
      value: Number(vehicle.minimum_booking_duration) > 0 ? `${vehicle.minimum_booking_duration} hours` : "",
    },
    {
      label: "Maximum booking",
      value: Number(vehicle.maximum_booking_duration) > 0 ? `${vehicle.maximum_booking_duration} days` : "",
    },
    { label: "Available from", value: vehicle.available_from },
    { label: "Available until", value: vehicle.available_until },
  ].filter((item) => item.value !== undefined && item.value !== null && String(item.value).trim() !== "");

  return (
    <>
      <PageHeader
        title={name}
        badge={vehicle.category || "Rental vehicle"}
        subtitle={headerSubtitle}
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "Vehicles" },
          { label: name },
        ]}
        meta={headerMeta}
      />
      <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageContainer className="pt-6 sm:pt-10">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] lg:gap-10">
          <section aria-label={`${name} photos`}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-gradient-to-br from-green-light to-slate-200 shadow-lg">
              {currentImage ? (
                <img src={currentImage} alt={name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-primary/50"><CarFront size={88} strokeWidth={1.2} /></div>
              )}
              <span className="absolute left-4 top-4 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-primary-dark backdrop-blur">{vehicle.category || "Rental vehicle"}</span>
              <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-emerald-700 shadow-sm"><BadgeCheck size={15} /> Available</span>
            </div>
            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
                {images.map((image, index) => (
                  <button key={`${image.src}-${index}`} type="button" onClick={() => setActiveImage(index)} aria-label={`View ${image.view || `vehicle photo ${index + 1}`}`} aria-pressed={activeImage === index} className={`aspect-[4/3] overflow-hidden rounded-xl border-2 transition ${activeImage === index ? "border-primary" : "border-transparent hover:border-slate-300"}`}>
                    <img src={image.src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              {vehicle.featured && <span className="rounded-full bg-amber-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">Featured vehicle</span>}
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">Ready to book</span>
            </div>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#101b36] sm:text-4xl">{name}</h2>
            <p className="mt-2 text-sm font-medium text-slate-500">{[vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ")}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5"><Star size={16} className={hasRating ? "fill-amber-400 text-amber-400" : "text-slate-300"} />{hasRating ? `${rating.toFixed(1)} rating` : "Not yet rated"}</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700"><BadgeCheck size={16} /> Available</span>
            </div>

            <p className="mt-6 text-sm leading-7 text-slate-600">{vehicle.description || vehicle.short_description || `${name} is ready for your next journey. Check the specifications and choose your rental dates to book.`}</p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {specifications.map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-slate-100 bg-white p-4">
                  <Icon size={17} className="text-primary" />
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
                  <p className="mt-1 truncate text-sm font-bold text-slate-700">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-white p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-400">Rental price</p>
                  <p className="mt-1 text-3xl font-black text-primary-dark">{money(vehicle.price_per_day)}<span className="text-sm font-semibold text-slate-400"> / day</span></p>
                </div>
                {Number(vehicle.discount_percentage) > 0 && <span className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">{vehicle.discount_percentage}% discount</span>}
              </div>
              {Number(vehicle.security_deposit) > 0 && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-600" /> Refundable security deposit: {money(vehicle.security_deposit)}</p>}
              <button type="button" onClick={booking} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/20 transition hover:bg-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Book this vehicle <ArrowRight size={17} />
              </button>
            </div>
          </section>
        </div>

        {/* Tab-Based Full Vehicle Details */}
        <section
          aria-labelledby="vehicle-full-details-heading"
          className="mt-12 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm"
        >
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 pt-6 sm:px-8 sm:pt-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  Complete Vehicle Sheet
                </p>
                <h2 id="vehicle-full-details-heading" className="mt-1 text-2xl font-black text-[#101b36]">
                  Full Vehicle Details
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500">
                Switch tabs to explore specifications, features, pricing, pickup info, and policies
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Vehicle details tabs"
              className="mt-5 flex flex-wrap gap-1.5 pb-4"
            >
              {detailTabs.map(({ id: tabId, label, icon: Icon }) => {
                const selected = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    id={`vehicle-tab-${tabId}`}
                    aria-selected={selected}
                    aria-controls={`vehicle-panel-${tabId}`}
                    onClick={() => setActiveTab(tabId)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                      selected
                        ? "bg-primary text-white shadow-sm shadow-primary/25"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-primary/40 hover:text-primary"
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                    {tabId === "features" && vehicle.features?.length > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                          selected ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {vehicle.features.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {/* TAB 1: SPECIFICATIONS */}
            {activeTab === "specs" && (
              <div
                role="tabpanel"
                id="vehicle-panel-specs"
                aria-labelledby="vehicle-tab-specs"
                className="space-y-6"
              >
                <div>
                  <h3 className="text-base font-extrabold text-[#101b36]">About {name}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {vehicle.description || vehicle.short_description || `${name} is inspected, clean, and ready for city rides or outstation travel.`}
                  </p>
                </div>

                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {fullSpecifications.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3.5"
                    >
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {item.label}
                      </dt>
                      <dd className="mt-1 truncate text-sm font-extrabold text-[#101b36]">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* TAB 2: FEATURES & AMENITIES */}
            {activeTab === "features" && (
              <div
                role="tabpanel"
                id="vehicle-panel-features"
                aria-labelledby="vehicle-tab-features"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#101b36]">Included Features &amp; Amenities</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Comfort, safety, and tech conveniences available on this vehicle.
                    </p>
                  </div>
                </div>

                {vehicle.features?.length > 0 ? (
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {vehicle.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3.5 text-sm font-bold text-slate-700"
                      >
                        <CheckCircle2 size={17} className="shrink-0 text-primary" aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center">
                    <Sparkles size={28} className="mx-auto text-slate-300" aria-hidden="true" />
                    <p className="mt-2.5 text-sm font-bold text-slate-700">Standard comfort &amp; safety package included</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Includes air conditioning, inspected safety gear, and 24/7 roadside assistance.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PRICING & LIMITS */}
            {activeTab === "pricing" && (
              <div
                role="tabpanel"
                id="vehicle-panel-pricing"
                aria-labelledby="vehicle-tab-pricing"
                className="space-y-6"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {pricingItems.map((item) => (
                    <div
                      key={item.label}
                      className={`rounded-2xl border px-4 py-4 ${
                        item.highlight
                          ? "border-primary/30 bg-green-light/60"
                          : "border-slate-100 bg-slate-50/70"
                      }`}
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {item.label}
                      </p>
                      <p className="mt-1.5 text-lg font-black text-[#101b36]">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:p-5">
                  <p className="text-xs leading-5 text-slate-600 sm:text-sm">
                    Final trip total including optional driver, insurance, and GST is calculated transparently on the booking page.
                  </p>
                  <button
                    type="button"
                    onClick={booking}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-primary-dark sm:text-sm"
                  >
                    Reserve at {money(vehicle.price_per_day)}/day
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: PICKUP & AVAILABILITY */}
            {activeTab === "availability" && (
              <div
                role="tabpanel"
                id="vehicle-panel-availability"
                aria-labelledby="vehicle-tab-availability"
              >
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {availabilityItems.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-4"
                    >
                      <Clock3 size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {item.label}
                        </dt>
                        <dd className="mt-1 text-sm font-extrabold text-[#101b36]">
                          {item.value}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* TAB 5: TERMS & SAFETY */}
            {activeTab === "policies" && (
              <div
                role="tabpanel"
                id="vehicle-panel-policies"
                aria-labelledby="vehicle-tab-policies"
                className="space-y-6"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
                      <ShieldCheck size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Insurance Status
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-[#101b36]">
                        {vehicle.insurance_status || "Active & Verified"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-xs">
                      <Wrench size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Maintenance Status
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-[#101b36]">
                        {vehicle.maintenance_status || "Up to date"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#101b36]">
                      <ClipboardList size={16} className="text-primary" aria-hidden="true" />
                      Rental Terms
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-600 sm:text-sm">
                      {vehicle.rental_terms || "Valid original driving licence and government ID are required at pickup. Fuel should match handover level upon return."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#101b36]">
                      <CalendarDays size={16} className="text-primary" aria-hidden="true" />
                      Cancellation Policy
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-600 sm:text-sm">
                      {vehicle.cancellation_policy || "Contact our 24/7 support desk ahead of your pickup time to reschedule or cancel your reservation."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#101b36]">
                      <BadgeCheck size={16} className="text-primary" aria-hidden="true" />
                      Driver &amp; Pickup Notes
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-600 sm:text-sm">
                      {vehicle.additional_instructions || "Inspect the vehicle with our representative at handover. Refundable security deposits settle at vehicle return."}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <RelatedVehicles currentVehicle={vehicle} />
      </PageContainer>
      </main>
    </>
  );
}

export default VehiclesDetails;