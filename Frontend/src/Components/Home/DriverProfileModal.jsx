import { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { resolveMediaUrl } from "../../utils/media";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  Languages,
  MapPin,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";

function DriverProfileModal({ driver, onClose }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!driver) return null;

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-modal-heading"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
    >
      <div
        className="absolute inset-0 bg-[#002F28]/65 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl border border-[#E2E8E5] bg-white shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white">
          <div className="flex items-center gap-4">
            <div className="h-18 w-18 shrink-0 overflow-hidden rounded-2xl border-2 border-[#D4A017]/60 bg-[#002F28]">
              {!imageFailed && driver.portrait ? (
                <img
                  src={resolveMediaUrl(driver.portrait)}
                  alt={driver.name}
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-black text-[#F5C45E]">
                  {initials}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-white/15 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-[#F5C45E]">
                  {driver.driverCode}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                  <BadgeCheck size={12} aria-hidden="true" />
                  Verified Licence
                </span>
              </div>
              <h3 id="driver-modal-heading" className="mt-1.5 text-xl font-extrabold">
                {driver.name}
              </h3>
              <p className="text-xs font-semibold text-emerald-100/90">
                {driver.designation} · {driver.experienceYears} Years Experience
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close driver profile"
            className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          {/* Quick Stats Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5 text-center">
              <div className="inline-flex items-center gap-1 text-base font-black text-[#002F28]">
                <Star size={16} className="fill-[#D4A017] text-[#D4A017]" aria-hidden="true" />
                {driver.rating.toFixed(1)}
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#64748B]">
                {driver.reviewsCount} Reviews
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5 text-center">
              <div className="inline-flex items-center gap-1 text-base font-black text-[#002F28]">
                <Award size={16} className="text-[#004D40]" aria-hidden="true" />
                {driver.experienceYears} Yrs
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#64748B]">Experience</p>
            </div>

            <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5 text-center">
              <div className="text-base font-black text-[#002F28]">
                {driver.completedTrips.toLocaleString()}+
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#64748B]">Trips Completed</p>
            </div>
          </div>

          <p className="text-sm leading-6 text-[#64748B]">{driver.bio}</p>

          <div className="grid gap-3 rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 text-xs">
              <Languages size={16} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#64748B]">Languages Known</p>
                <p className="mt-0.5 font-bold text-[#002F28]">{driver.languages.join(", ")}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs">
              <MapPin size={16} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#64748B]">Primary Service Zone</p>
                <p className="mt-0.5 font-bold text-[#002F28]">{driver.city}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs sm:col-span-2">
              <CarFront size={16} className="mt-0.5 shrink-0 text-[#004D40]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#64748B]">Vehicle Expertise</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {driver.vehicleExpertise.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-[#E2E8E5] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#004D40]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {Array.isArray(driver.highlights) && driver.highlights.length > 0 && (
            <ul className="space-y-2">
              {driver.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="flex items-center gap-2 text-xs font-semibold text-[#002F28]"
                >
                  <CheckCircle2 size={15} className="shrink-0 text-[#008577]" aria-hidden="true" />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Footer CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8E5] pt-4">
            <div className="inline-flex items-center gap-2 text-xs font-bold">
              <ShieldCheck size={16} className="text-[#004D40]" aria-hidden="true" />
              <span className={isAvailable ? "text-[#008577]" : "text-amber-700"}>
                Status: {driver.availability}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E2E8E5] px-4 py-2.5 text-xs font-bold text-[#64748B] transition hover:bg-[#F8FAF9]"
              >
                Close
              </button>
              <Link
                to={bookingUrl}
                onClick={onClose}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28]"
              >
                Book This Driver
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default DriverProfileModal;
