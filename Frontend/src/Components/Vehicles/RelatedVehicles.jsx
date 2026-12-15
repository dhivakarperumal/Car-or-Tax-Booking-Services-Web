import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import api from "../../api";
import VehicleCarousel from "./VehicleCarousel";

const normalize = (value) => String(value || "").trim().toLowerCase();

function getSimilarityScore(candidate, current) {
  let score = 0;

  if (normalize(candidate.category) && normalize(candidate.category) === normalize(current.category)) {
    score += 10;
  }
  if (normalize(candidate.vehicle_type) && normalize(candidate.vehicle_type) === normalize(current.vehicle_type)) {
    score += 6;
  }
  if (normalize(candidate.brand) && normalize(candidate.brand) === normalize(current.brand)) {
    score += 4;
  }
  if (normalize(candidate.fuel_type) && normalize(candidate.fuel_type) === normalize(current.fuel_type)) {
    score += 2;
  }
  if (normalize(candidate.transmission) && normalize(candidate.transmission) === normalize(current.transmission)) {
    score += 2;
  }
  if (candidate.seating_capacity && String(candidate.seating_capacity) === String(current.seating_capacity)) {
    score += 1;
  }

  return score;
}

function RelatedVehicles({ currentVehicle }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [viewMode, setViewMode] = useState("related");

  useEffect(() => {
    let active = true;

    api.get("/vehicles/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The vehicle API returned an invalid response.");
        }
        const unique = new Map(
          data
            .filter((item) => item && item.id != null)
            .map((item) => [String(item.id), item]),
        );
        if (active) {
          setVehicles([...unique.values()]);
          setError(false);
        }
      })
      .catch((requestError) => {
        console.error("Could not load related vehicles:", requestError);
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const { otherVehicles, relatedMatches } = useMemo(() => {
    if (!currentVehicle) {
      return { otherVehicles: [], relatedMatches: [] };
    }

    const currentPrice = Number(currentVehicle.price_per_day) || 0;
    const scored = vehicles
      .filter((item) => String(item.id) !== String(currentVehicle.id))
      .map((item) => ({
        vehicle: item,
        score: getSimilarityScore(item, currentVehicle),
        priceDiff: Math.abs((Number(item.price_per_day) || 0) - currentPrice),
      }))
      .sort((a, b) => (
        b.score - a.score
        || a.priceDiff - b.priceDiff
        || Number(Boolean(b.vehicle.featured)) - Number(Boolean(a.vehicle.featured))
        || Number(b.vehicle.booking_count || 0) - Number(a.vehicle.booking_count || 0)
      ));

    const strongMatches = scored.filter((entry) => entry.score >= 4).map((entry) => entry.vehicle);
    const anyMatches = scored.filter((entry) => entry.score > 0).map((entry) => entry.vehicle);

    return {
      otherVehicles: scored.map((entry) => entry.vehicle),
      relatedMatches: strongMatches.length > 0 ? strongMatches : anyMatches,
    };
  }, [vehicles, currentVehicle]);

  const hasRelated = relatedMatches.length > 0;
  const activeMode = viewMode === "related" && !hasRelated ? "all" : viewMode;
  const displayedVehicles = activeMode === "all" ? otherVehicles : relatedMatches;

  if (!loading && !error && otherVehicles.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="related-vehicles-heading"
      className="mt-14 border-t border-slate-200/80 pt-12"
    >
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            <Sparkles size={14} aria-hidden="true" />
            More rides you may like
          </p>
          <h2
            id="related-vehicles-heading"
            className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
          >
            {activeMode === "related" && currentVehicle?.category
              ? `Related ${currentVehicle.category} Vehicles`
              : "Explore All Available Vehicles"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {activeMode === "related"
              ? "Handpicked vehicles matching this category, brand, and driving profile."
              : "Browse every currently available vehicle across our rental fleet."}
          </p>
        </div>

        {!loading && !error && hasRelated && otherVehicles.length > relatedMatches.length && (
          <div
            role="group"
            aria-label="Filter related vehicles"
            className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
          >
            <button
              type="button"
              onClick={() => setViewMode("related")}
              aria-pressed={activeMode === "related"}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeMode === "related"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-primary"
              }`}
            >
              Related ({relatedMatches.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              aria-pressed={activeMode === "all"}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeMode === "all"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-primary"
              }`}
            >
              All Vehicles ({otherVehicles.length})
            </button>
          </div>
        )}
      </div>

      <VehicleCarousel
        key={`${currentVehicle?.id}-${activeMode}`}
        vehicles={displayedVehicles}
        loading={loading}
        error={error}
        sectionLabel="related vehicles"
        emptyMessage="No related vehicles are available right now."
        expanded={false}
        limit={null}
        badgeLabel={(item) => item.category || item.vehicle_type || "Rental car"}
      />
    </section>
  );
}

export default RelatedVehicles;
