import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, BadgeCheck, CarFront, Fuel, MapPin, Star, UsersRound } from "lucide-react";
import { resolveMediaUrl } from "../../utils/media";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

function VehicleCard({ vehicle, className = "", badgeLabel }) {
  const navigate = useNavigate();
  const [imageError, setImageError] = useState(false);

  const mainImage = vehicle.images?.find((image) => image.isMain) || vehicle.images?.[0];
  const imageUrl = typeof mainImage === "string" ? mainImage : mainImage?.url;
  const showImage = Boolean(imageUrl) && !imageError;

  const name = vehicle.name || [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ");
  const subtitle = [vehicle.brand, vehicle.model, vehicle.manufacturing_year].filter(Boolean).join(" · ") || "Rental vehicle";
  const numericRating = Number(vehicle.rating);
  const hasRating = Number.isFinite(numericRating) && numericRating > 0;
  const discount = Number(vehicle.discount_percentage) || 0;
  const highlightBadge = badgeLabel || (vehicle.featured ? "Featured" : vehicle.popular ? "Popular" : "");

  const goToDetails = () => navigate(`/vehicles/${encodeURIComponent(vehicle.id)}`);
  const goToBooking = () => navigate(`/booking?vehicle=${encodeURIComponent(vehicle.id)}`);

  return (
    <article
      className={`group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)] transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_22px_48px_rgba(16,41,37,0.12)] motion-reduce:transform-none motion-reduce:transition-none ${className}`}
    >
      <div
        onClick={goToDetails}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            goToDetails();
          }
        }}
        aria-label={`View details for ${name || "rental vehicle"}`}
        className="relative aspect-[16/10] cursor-pointer overflow-hidden bg-gradient-to-br from-emerald-950 via-[#0f2922] to-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {showImage ? (
          <img
            src={resolveMediaUrl(imageUrl)}
            alt={name || "Rental vehicle"}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
          />
        ) : (
          <div className="relative flex h-full w-full items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(42,219,121,0.2),transparent_55%)]"
            />
            <CarFront className="relative h-16 w-16 text-emerald-200/45" strokeWidth={1.25} aria-hidden="true" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/5 to-transparent"
        />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="truncate rounded-full border border-white/60 bg-white/95 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-primary-dark shadow-sm backdrop-blur-md">
            {vehicle.category || "Rental car"}
          </span>
          {highlightBadge && (
            <span className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-950 shadow-sm">
              {highlightBadge}
            </span>
          )}
        </div>

        <div className="absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Available now
          </span>
          {discount > 0 && (
            <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">
              {discount}% OFF
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              onClick={goToDetails}
              className="cursor-pointer truncate text-lg font-extrabold tracking-tight text-heading transition-colors group-hover:text-primary"
            >
              {name || "Available vehicle"}
            </h3>
            <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
              {subtitle}
            </p>
          </div>

          {hasRating ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-xs font-bold text-slate-800">
              <Star size={12} className="fill-amber-400 text-amber-400" aria-hidden="true" />
              {numericRating.toFixed(1)}
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200/80 bg-green-light px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-dark">
              New
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-100 bg-slate-50/85 p-3 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-2 truncate">
            <Fuel size={14} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{vehicle.fuel_type || "Fuel —"}</span>
          </span>
          <span className="inline-flex items-center gap-2 truncate">
            <UsersRound size={14} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{vehicle.seating_capacity ? `${vehicle.seating_capacity} Seats` : "Seats —"}</span>
          </span>
          <span className="inline-flex items-center gap-2 truncate">
            <CarFront size={14} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{vehicle.transmission || "Auto / Manual"}</span>
          </span>
          <span className="inline-flex items-center gap-2 truncate">
            <MapPin size={14} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{vehicle.vehicle_location || "Pickup ready"}</span>
          </span>
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily rate</p>
              <p className="text-xl font-black tracking-tight text-primary-dark">
                {money(vehicle.price_per_day)}
                <span className="text-xs font-semibold text-slate-400"> / day</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <BadgeCheck size={14} aria-hidden="true" />
              Instant booking
            </span>
          </div>

          <div className="mt-4 grid grid-cols-[1fr_1.25fr] gap-2.5">
            <button
              type="button"
              onClick={goToDetails}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              View details
            </button>
            <button
              type="button"
              onClick={goToBooking}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-dark px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Book now
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default VehicleCard;
