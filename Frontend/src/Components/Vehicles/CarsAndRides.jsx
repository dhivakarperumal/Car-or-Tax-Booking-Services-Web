import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  CarFront,
  Flame,
  Fuel,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import VehicleCard from "./VehicleCard";

const normalize = (value) => String(value || "").trim().toLowerCase();
const slugify = (value) => normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function safeDecode(value) {
  if (!value) return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return String(value).trim();
  }
}

function CarsAndRides() {
  const { category: routeCategory, "*": wildcardCategory } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState([]);
  const [apiCategories, setApiCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [fuelFilter, setFuelFilter] = useState("All");
  const [transmissionFilter, setTransmissionFilter] = useState("All");
  const [offersOnly, setOffersOnly] = useState(false);
  const [sortBy, setSortBy] = useState("featured");

  const searchQuery = searchParams.get("search") || "";
  const destinationQuery = searchParams.get("destination") || "";
  const categoryQueryParam = searchParams.get("category") || "";
  const rawRouteCategory = routeCategory || wildcardCategory || categoryQueryParam;
  const decodedRouteCategory = safeDecode(rawRouteCategory);

  useEffect(() => {
    let active = true;

    Promise.allSettled([api.get("/vehicles/public"), api.get("/categories")])
      .then(([vehiclesResult, categoriesResult]) => {
        if (!active) return;

        if (vehiclesResult.status === "fulfilled" && Array.isArray(vehiclesResult.value?.data)) {
          const unique = new Map(
            vehiclesResult.value.data
              .filter((item) => item && item.id != null)
              .map((item) => [String(item.id), item]),
          );
          setVehicles([...unique.values()]);
          setError(false);
        } else {
          setError(true);
        }

        if (categoriesResult.status === "fulfilled" && Array.isArray(categoriesResult.value?.data)) {
          setApiCategories(
            categoriesResult.value.data.filter(
              (cat) => cat?.status !== "Inactive" && typeof cat?.name === "string" && cat.name.trim(),
            ),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const categoryOptions = useMemo(() => {
    const map = new Map();

    for (const cat of apiCategories) {
      const label = cat.name.trim();
      const key = label.toLowerCase();
      map.set(key, {
        label,
        slug: cat.slug || label,
        catId: cat.catId || "",
        description: typeof cat.description === "string" ? cat.description.trim() : "",
        count: 0,
      });
    }

    for (const vehicle of vehicles) {
      const label = typeof vehicle?.category === "string" ? vehicle.category.trim() : "";
      if (!label) continue;
      const key = label.toLowerCase();
      const slugKey = slugify(label);
      const existing = map.get(key) || [...map.values()].find((item) => slugify(item.label) === slugKey || normalize(item.catId) === key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label, slug: label, catId: "", description: "", count: 1 });
      }
    }

    return [...map.values()];
  }, [apiCategories, vehicles]);

  const activeCategoryObj = useMemo(() => {
    if (!decodedRouteCategory) return null;
    const needle = decodedRouteCategory.toLowerCase();
    const needleSlug = slugify(decodedRouteCategory);
    return (
      categoryOptions.find(
        (cat) =>
          cat.label.toLowerCase() === needle
          || String(cat.slug || "").toLowerCase() === needle
          || String(cat.catId || "").toLowerCase() === needle
          || (needleSlug && slugify(cat.label) === needleSlug),
      ) || { label: decodedRouteCategory, slug: decodedRouteCategory, catId: "", description: "", count: 0 }
    );
  }, [decodedRouteCategory, categoryOptions]);

  const fuelOptions = useMemo(() => {
    const values = new Set();
    for (const vehicle of vehicles) {
      const fuel = typeof vehicle?.fuel_type === "string" ? vehicle.fuel_type.trim() : "";
      if (fuel) values.add(fuel);
    }
    return ["All", ...values];
  }, [vehicles]);

  const transmissionOptions = useMemo(() => {
    const values = new Set();
    for (const vehicle of vehicles) {
      const trans = typeof vehicle?.transmission === "string" ? vehicle.transmission.trim() : "";
      if (trans) values.add(trans);
    }
    return ["All", ...values];
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const query = normalize(searchQuery);

    const matched = vehicles.filter((vehicle) => {
      if (activeCategoryObj) {
        const activeKeys = new Set(
          [
            normalize(activeCategoryObj.label),
            normalize(activeCategoryObj.slug),
            normalize(activeCategoryObj.catId),
            slugify(activeCategoryObj.label),
            slugify(activeCategoryObj.slug),
          ].filter(Boolean),
        );
        const vehicleCat = normalize(vehicle.category);
        const vehicleType = normalize(vehicle.vehicle_type);
        const matchesCat =
          activeKeys.has(vehicleCat)
          || activeKeys.has(vehicleType)
          || activeKeys.has(slugify(vehicle.category))
          || activeKeys.has(slugify(vehicle.vehicle_type));
        if (!matchesCat) return false;
      }

      if (fuelFilter !== "All" && normalize(vehicle.fuel_type) !== normalize(fuelFilter)) {
        return false;
      }

      if (transmissionFilter !== "All" && normalize(vehicle.transmission) !== normalize(transmissionFilter)) {
        return false;
      }

      if (offersOnly && !(Number(vehicle.discount_percentage) > 0)) {
        return false;
      }

      if (destinationQuery.trim()) {
        const destNeedle = normalize(destinationQuery);
        const locationFields = [
          vehicle.vehicle_location,
          vehicle.pickup_location,
          vehicle.dropoff_location,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!locationFields.includes(destNeedle)) return false;
      }

      if (query) {
        const haystack = [
          vehicle.name,
          vehicle.brand,
          vehicle.model,
          vehicle.variant,
          vehicle.category,
          vehicle.vehicle_type,
          vehicle.fuel_type,
          vehicle.transmission,
          vehicle.vehicle_location,
          vehicle.pickup_location,
          vehicle.dropoff_location,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "price-asc") {
        return (Number(a.price_per_day) || 0) - (Number(b.price_per_day) || 0);
      }
      if (sortBy === "price-desc") {
        return (Number(b.price_per_day) || 0) - (Number(a.price_per_day) || 0);
      }
      if (sortBy === "rating") {
        return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      }
      if (sortBy === "discount") {
        return (Number(b.discount_percentage) || 0) - (Number(a.discount_percentage) || 0);
      }
      return (
        Number(Boolean(b.featured)) - Number(Boolean(a.featured))
        || Number(Boolean(b.popular)) - Number(Boolean(a.popular))
        || Number(b.booking_count || 0) - Number(a.booking_count || 0)
      );
    });
  }, [vehicles, activeCategoryObj, fuelFilter, transmissionFilter, offersOnly, destinationQuery, searchQuery, sortBy]);

  const hasActiveFilters = Boolean(
    activeCategoryObj
    || destinationQuery.trim()
    || searchQuery.trim()
    || fuelFilter !== "All"
    || transmissionFilter !== "All"
    || offersOnly,
  );

  const updateSearch = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set("search", value);
    } else {
      next.delete("search");
    }
    setSearchParams(next, { replace: true });
  };

  const selectCategory = (cat) => {
    const query = searchParams.toString();
    const suffix = query ? `?${query}` : "";
    if (!cat) {
      navigate(`/shop${suffix}`);
    } else {
      navigate(`/category/${encodeURIComponent(cat.slug || cat.label)}${suffix}`);
    }
  };

  const clearAllFilters = () => {
    setFuelFilter("All");
    setTransmissionFilter("All");
    setOffersOnly(false);
    setSortBy("featured");
    navigate("/shop");
  };

  const pageTitle = activeCategoryObj
    ? activeCategoryObj.label
    : destinationQuery.trim()
      ? `Cars in ${destinationQuery.trim()}`
      : "Cars & Rides";
  const breadcrumbs = activeCategoryObj
    ? [
        { label: "Home", to: "/" },
        { label: "Cars & Rides", to: "/shop" },
        { label: activeCategoryObj.label },
      ]
    : destinationQuery.trim()
      ? [
          { label: "Home", to: "/" },
          { label: "Cars & Rides", to: "/shop" },
          { label: destinationQuery.trim() },
        ]
    : [
        { label: "Home", to: "/" },
        { label: "Cars & Rides" },
      ];

  return (
    <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageHeader
        title={pageTitle}
        badge={
          activeCategoryObj
            ? "Category Fleet"
            : destinationQuery.trim()
              ? "Destination Fleet"
              : "Complete DriveNow Fleet"
        }
        subtitle={
          activeCategoryObj
            ? activeCategoryObj.description
              || `Explore all available ${activeCategoryObj.label} vehicles with transparent daily rates and instant booking.`
            : destinationQuery.trim()
              ? `Explore verified cars and taxi rides available around ${destinationQuery.trim()}.`
              : "Browse every available car, SUV, luxury sedan, and city ride—filter by category, fuel type, or transmission."
        }
        breadcrumbs={breadcrumbs}
        meta={[
          { label: `${vehicles.length} Available Rides`, icon: CarFront },
          { label: `${categoryOptions.length} Categories`, icon: SlidersHorizontal },
          { label: "Instant Booking", icon: Sparkles },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      />

      <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
        {/* Search & Filter Studio */}
        <section
          aria-label="Filter cars and rides"
          className="mb-8 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-6"
        >
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
            {/* Search Input */}
            <div className="relative flex items-center rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 transition focus-within:border-primary focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10">
              <Search size={18} className="mr-2.5 shrink-0 text-primary" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => updateSearch(event.target.value)}
                placeholder="Search model, brand, city or category…"
                aria-label="Search cars and rides"
                className="w-full min-w-0 bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:font-medium placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => updateSearch("")}
                  aria-label="Clear search"
                  className="ml-2 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Fuel Filter */}
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 transition focus-within:border-primary focus-within:bg-white">
              <Fuel size={17} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="sr-only">Fuel type</span>
              <select
                value={fuelFilter}
                onChange={(event) => setFuelFilter(event.target.value)}
                aria-label="Filter by fuel type"
                className="w-full cursor-pointer bg-transparent text-sm font-bold text-slate-700 outline-none"
              >
                {fuelOptions.map((fuel) => (
                  <option key={fuel} value={fuel}>
                    {fuel === "All" ? "All Fuel Types" : fuel}
                  </option>
                ))}
              </select>
            </label>

            {/* Transmission Filter */}
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 transition focus-within:border-primary focus-within:bg-white">
              <CarFront size={17} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="sr-only">Transmission</span>
              <select
                value={transmissionFilter}
                onChange={(event) => setTransmissionFilter(event.target.value)}
                aria-label="Filter by transmission"
                className="w-full cursor-pointer bg-transparent text-sm font-bold text-slate-700 outline-none"
              >
                {transmissionOptions.map((trans) => (
                  <option key={trans} value={trans}>
                    {trans === "All" ? "All Transmissions" : trans}
                  </option>
                ))}
              </select>
            </label>

            {/* Sort */}
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 transition focus-within:border-primary focus-within:bg-white">
              <SlidersHorizontal size={17} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="sr-only">Sort vehicles</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort vehicles"
                className="w-full cursor-pointer bg-transparent text-sm font-bold text-slate-700 outline-none"
              >
                <option value="featured">Recommended</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
                <option value="discount">Biggest Discount</option>
              </select>
            </label>
          </div>

          {/* Category Pills & Results Summary */}
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => selectCategory(null)}
                aria-pressed={!activeCategoryObj}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  !activeCategoryObj
                    ? "bg-primary text-white shadow-sm shadow-primary/25"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/40 hover:text-primary"
                }`}
              >
                All ({vehicles.length})
              </button>

              {categoryOptions.map((cat) => {
                const selected = activeCategoryObj?.label.toLowerCase() === cat.label.toLowerCase();
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => selectCategory(cat)}
                    aria-pressed={selected}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      selected
                        ? "bg-primary text-white shadow-sm shadow-primary/25"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/40 hover:text-primary"
                    }`}
                  >
                    {cat.label}
                    {cat.count > 0 ? ` (${cat.count})` : ""}
                  </button>
                );
              })}

              {destinationQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete("destination");
                    setSearchParams(next, { replace: true });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-green-light px-3 py-1.5 text-xs font-bold text-primary-dark transition hover:bg-primary hover:text-white"
                >
                  <span>Destination: {destinationQuery.trim()}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOffersOnly((current) => !current)}
                aria-pressed={offersOnly}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  offersOnly
                    ? "bg-rose-500 text-white shadow-sm shadow-rose-500/25"
                    : "border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                }`}
              >
                <Flame size={13} aria-hidden="true" />
                Offers Only
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-3 text-xs font-semibold text-slate-500">
              <span>
                Showing <strong className="font-extrabold text-slate-800">{filteredVehicles.length}</strong>{" "}
                {filteredVehicles.length === 1 ? "vehicle" : "vehicles"}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="font-bold text-primary hover:underline"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Vehicles Grid */}
        {loading ? (
          <div role="status" aria-label="Loading vehicles" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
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
          <div role="status" className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <CarFront size={42} className="mx-auto text-slate-300" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-black text-[#101b36]">Vehicles temporarily unavailable</h2>
            <p className="mt-2 text-sm text-slate-600">
              We couldn’t load the vehicle fleet right now. Please try again shortly.
            </p>
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <CarFront size={42} className="mx-auto text-slate-300" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-black text-[#101b36]">No vehicles match your filters</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              Try clearing a filter or searching a different brand, model, or category.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark"
              >
                Show all vehicles
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                badgeLabel={vehicle.category || vehicle.vehicle_type || "Rental car"}
              />
            ))}
          </div>
        )}
      </PageContainer>
    </main>
  );
}

export default CarsAndRides;
