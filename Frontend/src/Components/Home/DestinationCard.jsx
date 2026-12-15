import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";

function DestinationCard({ destination }) {
  const [imageError, setImageError] = useState(false);

  return (
    <Link
      to={`/shop?destination=${encodeURIComponent(destination.name)}`}
      aria-label={`Explore cars in ${destination.name}, ${destination.state}`}
      className="group relative isolate flex h-[340px] flex-col justify-between overflow-hidden rounded-3xl bg-[#071a14] p-5 shadow-lg shadow-emerald-950/10 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-emerald-950/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6 motion-reduce:transform-none motion-reduce:transition-none"
    >
      {/* Background travel photography with hover zoom */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-gradient-to-br from-emerald-950 via-[#0b271e] to-slate-950">
        {!imageError && (
          <img
            src={destination.image}
            alt={`${destination.name}, ${destination.state}`}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110 motion-reduce:transition-none"
          />
        )}
        {/* Layered dark gradient overlays for crisp readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#04110d] via-[#04110d]/45 to-[#04110d]/15"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-tr from-emerald-950/35 via-transparent to-primary/20 opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
        />
      </div>

      {/* Subtle glass border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-3xl ring-1 ring-inset ring-white/15 transition group-hover:ring-primary-light/45"
      />

      {/* Top tag */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/45 px-3 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-md">
          <MapPin size={12} className="text-primary-light" aria-hidden="true" />
          {destination.state}
        </span>
        {destination.tag && (
          <span className="rounded-full border border-primary-light/30 bg-primary/25 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 backdrop-blur-md">
            {destination.tag}
          </span>
        )}
      </div>

      {/* Bottom destination info & Explore Cars CTA */}
      <div className="relative z-10 mt-auto">
        <h3 className="text-2xl font-black tracking-tight text-white drop-shadow-sm">
          {destination.name}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-200/90">
          <MapPin size={13} className="shrink-0 text-primary-light" aria-hidden="true" />
          <span>{destination.state}</span>
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4">
          <span className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-primary/30 transition group-hover:bg-primary-light">
            <span>Explore Cars</span>
            <ArrowRight
              size={15}
              aria-hidden="true"
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default DestinationCard;
