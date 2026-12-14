import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, CarFront, Fuel, MapPin, Star, UsersRound, X } from "lucide-react";
import { resolveMediaUrl } from "../../utils/media";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

function VehicleCard({ vehicle, className = "", badgeLabel }) {
  const navigate = useNavigate();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const mainImage = vehicle.images?.find((image) => image.isMain) || vehicle.images?.[0];
  const imageUrl = typeof mainImage === "string" ? mainImage : mainImage?.url;
  const name = vehicle.name || [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ");
  const numericRating = Number(vehicle.rating);
  const hasRating = Number.isFinite(numericRating) && numericRating > 0;
  const booking = () => navigate(`/booking?vehicle=${encodeURIComponent(vehicle.id)}`);

  useEffect(() => {
    if (!detailsOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setDetailsOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [detailsOpen]);

  return (
    <>
      <article className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 motion-reduce:transition-none ${className}`}>
        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-green-light to-slate-100">
          {imageUrl ? (
            <img src={resolveMediaUrl(imageUrl)} alt={name || "Rental vehicle"} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-primary/60"><CarFront size={54} strokeWidth={1.3} aria-hidden="true" /></div>
          )}
          <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-dark backdrop-blur">{vehicle.category || "Rental car"}</span>
          {(badgeLabel || vehicle.featured || vehicle.popular) && (
            <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-900">
              {badgeLabel || (vehicle.featured ? "Featured" : "Popular")}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold text-heading">{name || "Available vehicle"}</h3>
              <p className="mt-1 truncate text-xs text-slate-500">{[vehicle.brand, vehicle.model].filter(Boolean).join(" · ") || "Rental vehicle"}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                <Star size={13} className={hasRating ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
                {hasRating ? numericRating.toFixed(1) : "New"}
              </span>
              <p className="mt-1 text-[10px] text-slate-400">{hasRating ? "Customer rating" : "Not yet rated"}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <BadgeCheck size={14} aria-hidden="true" /> Available for booking
          </div>

          <div className="mt-3 grid grid-cols-2 gap-y-2 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5"><Fuel size={14} />{vehicle.fuel_type || "Fuel info N/A"}</span>
            <span className="inline-flex items-center gap-1.5"><UsersRound size={14} />{vehicle.seating_capacity ? `${vehicle.seating_capacity} seats` : "Seats N/A"}</span>
            <span className="inline-flex items-center gap-1.5"><CarFront size={14} />{vehicle.transmission || "Transmission N/A"}</span>
            {vehicle.vehicle_location && <span className="inline-flex items-center gap-1.5 truncate"><MapPin size={14} />{vehicle.vehicle_location}</span>}
          </div>

          <div className="mt-auto flex items-end justify-between gap-2 border-t border-slate-100 pt-4">
            <p className="text-sm font-extrabold text-primary-dark">{money(vehicle.price_per_day)}<span className="text-[10px] font-medium text-slate-400"> / day</span></p>
            {Number(vehicle.discount_percentage) > 0 && <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">{vehicle.discount_percentage}% off</span>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setDetailsOpen(true)} className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">View details</button>
            <button type="button" onClick={booking} className="rounded-lg bg-primary px-3 py-2.5 text-xs font-bold text-white transition hover:bg-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Book now</button>
          </div>
        </div>
      </article>

      {detailsOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailsOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby={`vehicle-title-${vehicle.id}`} className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <button type="button" onClick={() => setDetailsOpen(false)} aria-label="Close vehicle details" className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-slate-700 shadow transition hover:bg-white"><X size={18} /></button>
            <div className="aspect-[16/9] bg-slate-100">
              {imageUrl ? <img src={resolveMediaUrl(imageUrl)} alt={name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><CarFront size={64} /></div>}
            </div>
            <div className="p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">{vehicle.category || "Rental vehicle"}</p>
              <h2 id={`vehicle-title-${vehicle.id}`} className="mt-1 text-2xl font-black text-heading">{name}</h2>
              <p className="mt-1 text-sm text-slate-500">{[vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ")}</p>
              <p className="mt-4 text-sm leading-6 text-slate-600">{vehicle.description || vehicle.short_description || "A comfortable, well-maintained vehicle for your next journey."}</p>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["Fuel", vehicle.fuel_type],
                  ["Transmission", vehicle.transmission],
                  ["Seats", vehicle.seating_capacity],
                  ["Year", vehicle.manufacturing_year],
                  ["Rating", hasRating ? `${numericRating.toFixed(1)} / 5` : "Not yet rated"],
                  ["Availability", "Available for booking"],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold text-slate-700">{value}</p></div>
                ))}
              </div>
              <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-lg font-black text-primary-dark">{money(vehicle.price_per_day)}<span className="text-xs font-medium text-slate-400"> / day</span></p>
                <button type="button" onClick={booking} className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-dark">Book this vehicle</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default VehicleCard;
