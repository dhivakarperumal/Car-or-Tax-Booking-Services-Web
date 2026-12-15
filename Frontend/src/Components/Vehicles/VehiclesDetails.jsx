import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, CarFront, Fuel,
  Gauge, MapPin, ShieldCheck, Star, UsersRound,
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

function VehiclesDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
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

        {vehicle.features?.length > 0 && (
          <section className="mt-12 rounded-3xl border border-slate-100 bg-white p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Included with your ride</p>
            <h2 className="mt-2 text-2xl font-black text-[#101b36]">Features & amenities</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {vehicle.features.map((feature) => <li key={feature} className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700"><BadgeCheck size={16} className="shrink-0 text-emerald-600" />{feature}</li>)}
            </ul>
          </section>
        )}

        <RelatedVehicles currentVehicle={vehicle} />
      </PageContainer>
      </main>
    </>
  );
}

export default VehiclesDetails;