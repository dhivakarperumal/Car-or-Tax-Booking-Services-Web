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
      className="relative overflow-hidden bg-gradient-to-b from-[#F8FAF9] via-[#F8FAF9] to-white py-16 sm:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-6 h-72 w-72 rounded-full bg-primary/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-emerald-500/[0.05] blur-3xl"
      />

      <PageContainer className="relative">
        <div className="mb-10 flex flex-col gap-4 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-primary-dark shadow-xs">
              <Sparkles size={14} className="text-primary" aria-hidden="true" />
              Find your kind of drive
            </p>
            <h2
              id="home-categories-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl"
            >
              Choose the ride that fits
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
              From easy city drives to spacious family journeys, explore our fleet by category.
            </p>
          </div>

          {!loading && categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white px-4 py-2 text-xs font-bold text-primary-dark shadow-xs">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                {categories.length} {categories.length === 1 ? "category" : "categories"} to explore
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div
            role="status"
            aria-label="Loading vehicle categories"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-6"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs"
              >
                <div className="aspect-[16/10] animate-pulse bg-slate-200" />
                <div className="space-y-3 p-5 sm:p-6">
                  <div className="h-5 w-2/3 animate-pulse rounded-md bg-slate-200" />
                  <div className="h-3.5 w-full animate-pulse rounded-md bg-slate-100" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded-md bg-slate-100" />
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
                    <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="status"
            className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:p-7"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <CarFront size={22} aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-heading">
                  Categories are temporarily unavailable
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  We couldn&apos;t load vehicle categories right now. Please try again.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div
            role="status"
            className="flex items-center gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-green-light text-primary-dark">
              <CarFront size={22} aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-600">
              Categories will appear here when they are available.
            </p>
          </div>
        ) : (
          <div className={`grid gap-5 lg:gap-6 ${getGridColumnsClass(categories.length)}`}>
            {categories.map((category) => {
              const cardKey = String(category.catId || category.id || category.name);
              const image = Array.isArray(category.images) ? category.images[0] : category.images;
              const imageUrl = typeof image === "string" ? image : image?.url;
              const showImage = Boolean(imageUrl) && !failedImages[cardKey];
              const subcategories = Array.isArray(category.subcategory)
                ? category.subcategory.filter((item) => typeof item === "string" && item.trim())
                : [];
              const vehicleCount = Number(category.totalProducts) || 0;

              return (
                <Link
                  key={cardKey}
                  to={`/booking?category=${encodeURIComponent(category.name)}`}
                  className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)] transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[0_22px_48px_rgba(16,41,37,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-[#102925] to-slate-900">
                    {showImage ? (
                      <>
                        <img
                          src={resolveMediaUrl(imageUrl)}
                          alt={category.name}
                          loading="lazy"
                          onError={() => markImageFailed(cardKey)}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/5 to-transparent"
                        />
                      </>
                    ) : (
                      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(42,219,121,0.22),transparent_55%)]"
                        />
                        <CarFront
                          className="relative h-20 w-20 text-emerald-200/40 transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none"
                          strokeWidth={1.25}
                          aria-hidden="true"
                        />
                      </div>
                    )}

                    {vehicleCount > 0 && (
                      <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/95 px-3 py-1 text-[11px] font-bold text-primary-dark shadow-sm backdrop-blur-md">
                        <CarFront size={13} className="text-primary" aria-hidden="true" />
                        {vehicleCount} {vehicleCount === 1 ? "ride" : "rides"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <h3 className="truncate text-xl font-extrabold tracking-tight text-heading transition-colors group-hover:text-primary">
                      {category.name}
                    </h3>

                    <p className="mt-2 line-clamp-2 min-h-[2.75rem] text-sm leading-6 text-slate-600">
                      {category.description?.trim()
                        ? category.description
                        : `Explore well-maintained ${category.name.toLowerCase()} options ready for your next journey.`}
                    </p>

                    {subcategories.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {subcategories.slice(0, 3).map((item) => (
                          <span
                            key={item}
                            className="rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                          >
                            {item}
                          </span>
                        ))}
                        {subcategories.length > 3 && (
                          <span className="rounded-full bg-green-light px-2.5 py-0.5 text-[11px] font-bold text-primary-dark">
                            +{subcategories.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-dark transition-colors group-hover:text-primary">
                        Explore category
                      </span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-light text-primary-dark transition-all duration-300 group-hover:rotate-45 group-hover:bg-primary group-hover:text-white motion-reduce:transition-none">
                        <ArrowUpRight size={17} aria-hidden="true" />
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
