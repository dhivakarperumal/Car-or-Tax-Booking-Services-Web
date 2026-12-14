import { useEffect, useState } from "react";
import { ArrowRight, CarFront, Fuel, LoaderCircle, MapPin, UsersRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

function VehicleProductsCard() {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;

    api.get("/vehicles/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The vehicle API returned an invalid response.");
        }
        if (active) setVehicles(data);
      })
      .catch((error) => {
        console.error("Could not load available vehicles:", error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-labelledby="available-vehicles-heading" className="bg-background py-16 sm:py-20">
      <PageContainer>
        <div className="mb-9 sm:mb-11">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Ready for your next trip</p>
          <h2 id="available-vehicles-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
            Available vehicles
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Explore currently available vehicles from our rental fleet.
          </p>
        </div>

        {loading ? (
          <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm font-medium text-slate-500">
            <LoaderCircle size={18} className="animate-spin text-primary" />
            Loading vehicles
          </div>
        ) : loadError ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Vehicles are temporarily unavailable. Please try again later.
          </p>
        ) : vehicles.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No vehicles are currently available. Please check back soon.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {vehicles.map((vehicle) => {
              const mainImage = vehicle.images?.find((image) => image.isMain) || vehicle.images?.[0];
              const imageUrl = typeof mainImage === "string" ? mainImage : mainImage?.url;
              const name = vehicle.name || [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ");

              return (
                <article
                  key={vehicle.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 motion-reduce:transition-none"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-green-light to-slate-100">
                    {imageUrl ? (
                      <img
                        src={resolveMediaUrl(imageUrl)}
                        alt={name || "Available rental vehicle"}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-primary/70">
                        <CarFront size={54} strokeWidth={1.3} aria-hidden="true" />
                      </div>
                    )}
                    {vehicle.category && (
                      <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-dark backdrop-blur">
                        {vehicle.category}
                      </span>
                    )}
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-bold text-heading">{name || "Available vehicle"}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {[vehicle.manufacturing_year, vehicle.transmission].filter(Boolean).join(" · ") || "Rental vehicle"}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-extrabold text-primary-dark">
                        {formatPrice(vehicle.price_per_day)}
                        <span className="text-[10px] font-medium text-slate-400"> / day</span>
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                      {vehicle.seating_capacity && (
                        <span className="inline-flex items-center gap-1.5">
                          <UsersRound size={14} aria-hidden="true" />
                          {vehicle.seating_capacity} seats
                        </span>
                      )}
                      {vehicle.fuel_type && (
                        <span className="inline-flex items-center gap-1.5">
                          <Fuel size={14} aria-hidden="true" />
                          {vehicle.fuel_type}
                        </span>
                      )}
                      {vehicle.vehicle_location && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={14} aria-hidden="true" />
                          {vehicle.vehicle_location}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/booking?vehicle=${encodeURIComponent(vehicle.id)}`)}
                      aria-label={`Book ${name || "this vehicle"}`}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white transition hover:bg-primary-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Book Now
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

export default VehicleProductsCard;