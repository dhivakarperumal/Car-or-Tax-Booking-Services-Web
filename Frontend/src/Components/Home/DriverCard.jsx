import { useState } from "react";
import {
  Award,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  Languages,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import { resolveMediaUrl } from "../../utils/media";

function DriverCard({ driver, onViewProfile, className = "" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const isAvailable = driver.availability === "Available";

  const initials = driver.name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <article
      className={`group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-[0_8px_28px_rgba(0,47,40,0.06)] transition-all duration-300 hover:border-[#008577]/45 hover:shadow-[0_20px_48px_rgba(0,47,40,0.12)] motion-reduce:transform-none motion-reduce:transition-none sm:rounded-3xl sm:hover:-translate-y-1.5 ${className}`}
    >
      {/* Portrait Container */}
      <div className="relative p-2.5 pb-0 sm:p-3 sm:pb-0">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E] sm:aspect-[4/4] sm:rounded-2xl">
          {!imageFailed && driver.portrait ? (
            <img
              src={resolveMediaUrl(driver.portrait)}
              alt={`${driver.name} — ${driver.designation}`}
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#D4A017]/50 bg-white/10 text-2xl font-black tracking-wider text-[#F5C45E] backdrop-blur-sm">
                {initials}
              </div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-200/80">
                {driver.designation}
              </span>
            </div>
          )}

          {/* Soft Image Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#002F28]/85 via-transparent to-black/25"
          />

          {/* Top Row: Verified Licence Badge + Availability */}
          <div className="absolute left-2.5 right-2.5 top-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:left-3 sm:right-3 sm:top-3 sm:gap-2">
            {driver.licenseVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#004D40]/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-[11px]">
                <BadgeCheck size={12} className="shrink-0 text-[#2ADB79]" aria-hidden="true" />
                Verified Licence
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
                isAvailable
                  ? "bg-emerald-50/95 text-[#004D40]"
                  : "bg-amber-50/95 text-amber-800"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isAvailable ? "animate-pulse bg-[#1AA728]" : "bg-[#D4A017]"
                }`}
                aria-hidden="true"
              />
              {driver.availability}
            </span>
          </div>

          {/* Bottom Portrait Overlay: Driver ID, Rating & Experience */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-end justify-between gap-1.5 sm:bottom-3 sm:left-3 sm:right-3 sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-black/55 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-[11px]">
                {driver.driverCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#D4A017] px-2 py-0.5 text-[10px] font-extrabold text-[#002F28] shadow-sm sm:px-2.5 sm:py-1 sm:text-[11px]">
                <Award size={12} className="shrink-0" aria-hidden="true" />
                {driver.experienceYears} Yrs Exp.
              </span>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-extrabold text-[#002F28] shadow-sm backdrop-blur-md sm:px-2.5 sm:py-1 sm:text-xs">
              <Star size={12} className="shrink-0 fill-[#D4A017] text-[#D4A017]" aria-hidden="true" />
              <span>{driver.rating.toFixed(1)}</span>
              <span className="text-[10px] font-semibold text-[#64748B]">
                ({driver.reviewsCount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4 pt-3.5 sm:p-5 sm:pt-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3>
                <button
                  type="button"
                  onClick={() => onViewProfile(driver)}
                  aria-label={`View ${driver.name}'s profile`}
                  className="text-left text-lg font-extrabold tracking-tight text-[#002F28] transition-colors hover:text-[#004D40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#004D40] sm:text-xl"
                >
                  {driver.name}
                </button>
              </h3>
              <p className="mt-0.5 text-sm font-bold text-[#0F766E]">
                {driver.designation}
              </p>
            </div>
          </div>

          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <MapPin size={13} className="shrink-0 text-[#008577]" aria-hidden="true" />
            <span>{driver.city}</span>
            <span aria-hidden="true">·</span>
            <span>{driver.completedTrips.toLocaleString()}+ Trips</span>
          </p>

          {/* Languages & Vehicle Expertise */}
          <div className="mt-3.5 space-y-2 border-t border-[#E2E8E5] pt-3.5 text-xs sm:mt-4 sm:space-y-2.5 sm:pt-4">
            <div className="flex items-start gap-2 text-[#002F28]">
              <Languages size={15} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-bold text-[#64748B]">Languages: </span>
                <span className="font-semibold text-[#002F28]">
                  {driver.languages.join(", ")}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 text-[#002F28]">
              <CarFront size={15} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div className="min-w-0">
                <span className="font-bold text-[#64748B]">Vehicle Expertise: </span>
                <span className="font-semibold text-[#002F28]">
                  {driver.vehicleExpertise.join(" · ")}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#004D40]">
              <ShieldCheck size={15} className="shrink-0 text-[#008577]" aria-hidden="true" />
              <span>{driver.licenseBadge}</span>
              <CheckCircle2 size={13} className="shrink-0 text-[#008577]" aria-hidden="true" />
            </div>
          </div>
        </div>

      </div>
    </article>
  );
}

export default DriverCard;
