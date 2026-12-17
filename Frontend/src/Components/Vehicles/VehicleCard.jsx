import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CarFront, Fuel, MapPin, Star, UsersRound } from "lucide-react";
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
  const subtitle = [vehicle.brand, vehicle.model, vehicle.vehicle_location].filter(Boolean).join(" · ") || "Rental vehicle";
  const numericRating = Number(vehicle.rating);
  const hasRating = Number.isFinite(numericRating) && numericRating > 0;
  const discount = Number(vehicle.discount_percentage) || 0;
  const metaLabel = badgeLabel || vehicle.category || "Rental car";

  const goToDetails = () => navigate(`/vehicles/${encodeURIComponent(vehicle.id)}`);
  const goToBooking = () => navigate(`/booking?vehicle=${encodeURIComponent(vehicle.id)}`);

  return (
    <article
      className={`group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all duration-300 sm:rounded-3xl sm:hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] motion-reduce:transform-none motion-reduce:transition-none ${className}`}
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
        className="relative aspect-[16/10] cursor-pointer overflow-hidden bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-400">
            <CarFront className="h-14 w-14" strokeWidth={1.3} aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-bold uppercase tracking-wider text-primary">
            {metaLabel}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {discount > 0 && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {discount}% off
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
              <Star
                size={13}
                className={hasRating ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                aria-hidden="true"
              />
              {hasRating ? numericRating.toFixed(1) : "New"}
            </span>
          </div>
        </div>

        <h3
          onClick={goToDetails}
          className="mt-1.5 cursor-pointer truncate text-base font-extrabold tracking-tight text-heading transition-colors group-hover:text-primary sm:mt-2 sm:text-lg"
        >
          {name || "Available vehicle"}
        </h3>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {subtitle}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-y border-slate-100 py-2.5 text-xs font-medium text-slate-600 sm:mt-4 sm:gap-x-4 sm:gap-y-2 sm:py-3">
          {vehicle.fuel_type && (
            <span className="inline-flex items-center gap-1.5">
              <Fuel size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
              {vehicle.fuel_type}
            </span>
          )}
          {vehicle.seating_capacity && (
            <span className="inline-flex items-center gap-1.5">
              <UsersRound size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
              {vehicle.seating_capacity} seats
            </span>
          )}
          {vehicle.transmission && (
            <span className="inline-flex items-center gap-1.5">
              <CarFront size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
              {vehicle.transmission}
            </span>
          )}
          {!vehicle.fuel_type && !vehicle.seating_capacity && !vehicle.transmission && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
              Ready for booking
            </span>
          )}
        </div>

        <div className="mt-auto pt-3.5 sm:pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl font-black tracking-tight text-heading sm:text-2xl">
              {money(vehicle.price_per_day)}
              <span className="text-xs font-medium text-slate-400"> / day</span>
            </p>
            <button
              type="button"
              onClick={goToDetails}
              className="shrink-0 text-xs font-bold text-slate-500 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              View details
            </button>
          </div>

          <button
            type="button"
            onClick={goToBooking}
            className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-dark px-4 py-2.5 text-sm font-bold text-white transition hover:bg-primary active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mt-4 sm:rounded-2xl sm:py-3"
          >
            Book now
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default VehicleCard;
