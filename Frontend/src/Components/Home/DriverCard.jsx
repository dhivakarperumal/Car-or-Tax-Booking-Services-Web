import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  Eye,
  Languages,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";

function DriverCard({ driver, onViewProfile, className = "" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const isAvailable = driver.availability === "Available";
  const bookingUrl = `/booking?driverId=${encodeURIComponent(
    driver.driverCode,
  )}&driverName=${encodeURIComponent(driver.name)}`;

  const initials = driver.name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-3xl border border-[#E2E8E5] bg-white shadow-[0_8px_28px_rgba(0,47,40,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#008577]/45 hover:shadow-[0_20px_48px_rgba(0,47,40,0.12)] ${className}`}
    >
      {/* Portrait Container */}
      <div className="relative p-3 pb-0">
        <div className="relative aspect-[4/4] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E]">
          {!imageFailed && driver.portrait ? (
            <img
              src={driver.portrait}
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
          <div className="absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-2">
            {driver.licenseVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#004D40]/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm backdrop-blur-md">
                <BadgeCheck size={13} className="text-[#2ADB79]" aria-hidden="true" />
                Verified Licence
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${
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
          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-white backdrop-blur-md">
                {driver.driverCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#D4A017] px-2.5 py-1 text-[11px] font-extrabold text-[#002F28] shadow-sm">
                <Award size={12} aria-hidden="true" />
                {driver.experienceYears} Yrs Exp.
              </span>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-extrabold text-[#002F28] shadow-sm backdrop-blur-md">
              <Star size={13} className="fill-[#D4A017] text-[#D4A017]" aria-hidden="true" />
              <span>{driver.rating.toFixed(1)}</span>
              <span className="text-[10px] font-semibold text-[#64748B]">
                ({driver.reviewsCount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5 pt-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xl font-extrabold tracking-tight text-[#002F28] transition-colors group-hover:text-[#004D40]">
                {driver.name}
              </h3>
              <p className="mt-0.5 text-sm font-bold text-[#0F766E]">
                {driver.designation}
              </p>
            </div>
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <MapPin size={13} className="shrink-0 text-[#008577]" aria-hidden="true" />
            <span>{driver.city}</span>
            <span aria-hidden="true">·</span>
            <span>{driver.completedTrips.toLocaleString()}+ Trips</span>
          </p>

          {/* Languages & Vehicle Expertise */}
          <div className="mt-4 space-y-2.5 border-t border-[#E2E8E5] pt-4 text-xs">
            <div className="flex items-start gap-2 text-[#002F28]">
              <Languages size={15} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div>
                <span className="font-bold text-[#64748B]">Languages: </span>
                <span className="font-semibold text-[#002F28]">
                  {driver.languages.join(", ")}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 text-[#002F28]">
              <CarFront size={15} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div>
                <span className="font-bold text-[#64748B]">Vehicle Expertise: </span>
                <span className="font-semibold text-[#002F28]">
                  {driver.vehicleExpertise.join(" · ")}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-[#004D40]">
              <ShieldCheck size={15} className="shrink-0 text-[#008577]" aria-hidden="true" />
              <span>{driver.licenseBadge}</span>
              <CheckCircle2 size={13} className="shrink-0 text-[#008577]" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#E2E8E5] pt-4">
          <button
            type="button"
            onClick={() => onViewProfile(driver)}
            className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#E2E8E5] bg-[#F8FAF9] px-2.5 py-2.5 text-[11px] font-extrabold text-[#002F28] transition hover:border-[#004D40]/40 hover:bg-white"
          >
            <Eye size={13} className="shrink-0 text-[#004D40]" aria-hidden="true" />
            View Profile
          </button>

          <Link
            to={bookingUrl}
            className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#004D40] px-2 py-2.5 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-[#002F28]"
          >
            Book This Driver
            <ArrowRight size={12} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default DriverCard;
