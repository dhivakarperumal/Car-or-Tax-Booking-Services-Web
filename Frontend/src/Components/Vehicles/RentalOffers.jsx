import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CarFront, Flame, Percent, Sparkles, Tag } from "lucide-react";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import VehicleCard from "./VehicleCard";

function RentalOffers() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState("discount");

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
        console.error("Could not load rental offer vehicles:", requestError);
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const offerVehicles = useMemo(
    () => vehicles.filter((vehicle) => Number(vehicle?.discount_percentage) > 0),
    [vehicles],
  );

  const categories = useMemo(() => {
    const names = new Set();
    for (const vehicle of offerVehicles) {
      const cat = typeof vehicle?.category === "string" ? vehicle.category.trim() : "";
      if (cat) names.add(cat);
    }
    return ["All", ...names];
  }, [offerVehicles]);

  const maxDiscount = useMemo(() => {
    if (offerVehicles.length === 0) return 0;
    return Math.max(...offerVehicles.map((vehicle) => Number(vehicle.discount_percentage) || 0));
  }, [offerVehicles]);

  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : "All";

  const displayedVehicles = useMemo(() => {
    const filtered = activeCategory === "All"
      ? offerVehicles
      : offerVehicles.filter(
          (vehicle) => String(vehicle?.category || "").trim().toLowerCase() === activeCategory.toLowerCase(),
        );

    return [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") {
        return (Number(a.price_per_day) || 0) - (Number(b.price_per_day) || 0);
      }
      if (sortBy === "price-desc") {
        return (Number(b.price_per_day) || 0) - (Number(a.price_per_day) || 0);
      }
      return (
        (Number(b.discount_percentage) || 0) - (Number(a.discount_percentage) || 0)
        || (Number(a.price_per_day) || 0) - (Number(b.price_per_day) || 0)
      );
    });
  }, [offerVehicles, activeCategory, sortBy]);

  return (
    <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageHeader
        title="Rental Offers"
        badge="Hot Deals & Discounts"
        subtitle="Explore only our discounted vehicles—verified cars with active percentage savings ready for instant booking."
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "Rental Offers" },
        ]}
        meta={[
          { label: `${offerVehicles.length} Offer Cars`, icon: Tag },
          ...(maxDiscount > 0 ? [{ label: `Up to ${maxDiscount}% Off`, icon: Percent }] : []),
          { label: "Instant Confirmation", icon: Sparkles },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      />

      <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
        {/* Filter & Summary Bar */}
        <section
          aria-label="Filter rental offer cars"
          className="mb-8 flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xl shadow-slate-900/5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-600">
              <Flame size={14} aria-hidden="true" />
              Offers Only
            </span>
            {categories.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={selected}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    selected
                      ? "bg-primary text-white shadow-sm shadow-primary/25"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <label htmlFor="offer-sort" className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Sort
            </label>
            <select
              id="offer-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 outline-none transition focus:border-primary focus:bg-white sm:text-sm"
            >
              <option value="discount">Highest Discount</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </section>

        {/* Offer Vehicles Grid */}
        {loading ? (
          <div role="status" aria-label="Loading rental offer cars" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
                <div className="aspect-[16/10] animate-pulse bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
                  <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div role="status" className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <CarFront size={40} className="mx-auto text-slate-300" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-black text-[#101b36]">Offers temporarily unavailable</h2>
            <p className="mt-2 text-sm text-slate-600">
              We couldn’t load discounted vehicles right now. Please try again in a moment.
            </p>
          </div>
        ) : displayedVehicles.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <Tag size={40} className="mx-auto text-slate-300" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-black text-[#101b36]">No active vehicle offers right now</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              Check back soon for new discounted cars, or browse all currently available vehicles to reserve your trip.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark"
              >
                Book Any Vehicle
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {displayedVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                badgeLabel={vehicle.category || vehicle.vehicle_type || "Special Offer"}
              />
            ))}
          </div>
        )}
      </PageContainer>
    </main>
  );
}

export default RentalOffers;
