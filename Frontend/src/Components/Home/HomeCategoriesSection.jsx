import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, CarFront, RefreshCw, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

function getGridColumnsClass(count) {
  if (count === 1) return "grid-cols-1 max-w-md";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2 max-w-4xl";
  if (count === 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
}

function HomeCategoriesSection() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [failedImages, setFailedImages] = useState({});
  const mountedRef = useRef(true);

  const loadCategories = useCallback(async () => {
    try {
      const { data } = await api.get("/categories");
      if (!Array.isArray(data)) {
        throw new Error("The category API returned an invalid response.");
      }

      if (mountedRef.current) {
        setCategories(
          data.filter(
            (category) =>
              category?.status !== "Inactive" &&
              typeof category?.name === "string" &&
              category.name.trim()
          )
        );
        setFailedImages({});
        setLoadError(false);
      }
    } catch (error) {
      console.error("Could not load homepage categories:", error);
      if (mountedRef.current) setLoadError(true);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadCategories();

    return () => {
      mountedRef.current = false;
    };
  }, [loadCategories]);

  const markImageFailed = (key) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const handleRetry = () => {
    setLoading(true);
    setLoadError(false);
    void loadCategories();
  };

  return (
    <section
      aria-labelledby="home-categories-heading"
      className="overflow-hidden bg-gradient-to-b from-slate-50 to-white py-16 sm:py-20"
    >
      <PageContainer>
        <div className="mb-9 flex flex-col gap-3 sm:mb-11 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              <Sparkles size={14} aria-hidden="true" /> Find your kind of drive
            </p>
            <h2
              id="home-categories-heading"
              className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl"
            >
              Choose the ride that fits
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              From easy city drives to spacious family journeys, explore the fleet by category.
            </p>
          </div>
          {!loading && categories.length > 0 && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-100 bg-white px-4 py-2 text-xs font-bold text-primary-dark shadow-sm">
              <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              {categories.length} {categories.length === 1 ? "category" : "categories"} to explore
            </span>
          )}
        </div>

        {loading ? (
          <div
            role="status"
            aria-label="Loading vehicle categories"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="relative flex h-[320px] flex-col justify-end overflow-hidden rounded-3xl bg-slate-200 p-6"
              >
                <div className="space-y-3">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-300" />
                  <div className="flex items-center justify-between pt-2">
                    <div className="h-7 w-1/2 animate-pulse rounded bg-slate-300" />
                    <div className="h-11 w-11 animate-pulse rounded-full bg-slate-300" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="status"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center"
          >
            <p className="text-sm text-slate-600">
              Categories are temporarily unavailable. Please try again later.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : categories.length === 0 ? (
          <p
            role="status"
            className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm"
          >
            Categories will appear here when they are available.
          </p>
        ) : (
          <div className={`grid gap-5 ${getGridColumnsClass(categories.length)}`}>
            {categories.map((category) => {
              const cardKey = String(category.catId || category.id || category.name);
              const image = Array.isArray(category.images) ? category.images[0] : category.images;
              const imageUrl = typeof image === "string" ? image : image?.url;
              const showImage = Boolean(imageUrl) && !failedImages[cardKey];
              const vehicleCount = Number(category.totalProducts) || 0;

              return (
                <Link
                  key={cardKey}
                  to={`/booking?category=${encodeURIComponent(category.name)}`}
                  className="group relative isolate flex h-[320px] flex-col justify-between overflow-hidden rounded-3xl bg-[#071a14] p-5 shadow-md shadow-emerald-950/10 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-emerald-950/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-6 motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="absolute inset-0 z-0 overflow-hidden bg-gradient-to-br from-emerald-950 via-[#0b271e] to-slate-950">
                    {showImage ? (
                      <img
                        src={resolveMediaUrl(imageUrl)}
                        alt={category.name}
                        loading="lazy"
                        onError={() => markImageFailed(cardKey)}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110 motion-reduce:transition-none"
                      />
                    ) : (
                      <div className="relative flex h-full w-full items-center justify-center">
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(42,219,121,0.2),transparent_55%)]"
                        />
                        <CarFront
                          className="h-36 w-36 text-white/10 transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none"
                          strokeWidth={0.9}
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#04110d] via-[#04110d]/45 to-[#04110d]/10"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-tr from-emerald-950/25 via-transparent to-amber-400/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
                    />
                  </div>

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 rounded-3xl ring-1 ring-inset ring-white/10 transition group-hover:ring-white/25"
                  />

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    {vehicleCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-md">
                        <CarFront size={13} className="text-amber-400" aria-hidden="true" />
                        {vehicleCount} {vehicleCount === 1 ? "ride" : "rides"}
                      </span>
                    ) : (
                      <span />
                    )}
                  </div>

                  <div className="relative z-10 mt-auto">
                    {category.description?.trim() && (
                      <p className="mb-3 line-clamp-2 text-sm leading-5 text-white/80 drop-shadow-sm">
                        {category.description}
                      </p>
                    )}
                    <div className="flex items-end justify-between gap-3 border-t border-white/15 pt-3.5">
                      <div className="min-w-0">
                        <h3 className="truncate text-2xl font-black tracking-tight text-white drop-shadow-sm">
                          {category.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-semibold text-amber-300/90 opacity-90 transition group-hover:text-amber-300">
                          Explore rides
                        </p>
                      </div>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 transition-all duration-300 group-hover:scale-105 group-hover:rotate-45 group-hover:bg-amber-300 motion-reduce:transition-none">
                        <ArrowUpRight size={20} strokeWidth={2.4} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

export default HomeCategoriesSection;
