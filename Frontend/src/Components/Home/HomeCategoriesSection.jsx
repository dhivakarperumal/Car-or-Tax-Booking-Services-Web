import { useEffect, useState } from "react";
import { ArrowUpRight, CarFront, Sparkles } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

function HomeCategoriesSection() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;

    api.get("/categories")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The category API returned an invalid response.");
        }

        if (active) {
          setCategories(data.filter((category) => (
            category?.status !== "Inactive" && typeof category?.name === "string" && category.name.trim()
          )));
        }
      })
      .catch((error) => {
        console.error("Could not load homepage categories:", error);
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
    <section aria-labelledby="home-categories-heading" className="overflow-hidden bg-gradient-to-b from-slate-50 to-white py-16 sm:py-20">
      <PageContainer>
        <div className="mb-9 flex flex-col gap-3 sm:mb-11 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              <Sparkles size={14} /> Find your kind of drive
            </p>
            <h2 id="home-categories-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
              Choose the ride that fits
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              From easy city drives to spacious family journeys, explore the fleet by category.
            </p>
          </div>
          {!loading && categories.length > 0 && (
            <span className="w-fit rounded-full border border-emerald-100 bg-white px-4 py-2 text-xs font-bold text-primary-dark shadow-sm">
              {categories.length} {categories.length === 1 ? "category" : "categories"} to explore
            </span>
          )}
        </div>

        {loading ? (
          <div role="status" aria-label="Loading vehicle categories" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
                <div className="aspect-[4/3] animate-pulse bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
            Categories are temporarily unavailable. Please try again later.
          </p>
        ) : categories.length === 0 ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
            Categories will appear here when they are available.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map((category) => {
              const image = Array.isArray(category.images) ? category.images[0] : category.images;
              const imageUrl = typeof image === "string" ? image : image?.url;
              const vehicleCount = Number(category.totalProducts) || 0;

              return (
                <article
                  key={category.catId || category.id || category.name}
                  className="group relative isolate flex min-h-[310px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#10251d] shadow-sm transition duration-500 hover:-translate-y-1 hover:shadow-2xl hover:shadow-emerald-950/15 motion-reduce:transition-none"
                >
                  <div className="absolute inset-0 z-0 overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900">
                    {imageUrl ? (
                      <img
                        src={resolveMediaUrl(imageUrl)}
                        alt={category.name}
                        loading="lazy"
                        className="h-full w-full object-cover opacity-85 transition duration-700 group-hover:scale-110 group-hover:opacity-70 motion-reduce:transition-none"
                      />
                    ) : (
                      <CarFront className="absolute -bottom-8 -right-7 h-48 w-48 text-white/10 transition duration-500 group-hover:scale-110" strokeWidth={0.8} aria-hidden="true" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />
                  </div>
                  <div className="relative z-10 flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <span className="w-fit rounded-full border border-white/25 bg-black/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur">
                      {category.catId || "DriveNow fleet"}
                    </span>
                    <div className="mt-16 rounded-2xl border border-white/20 bg-slate-950/55 p-4 shadow-xl backdrop-blur-sm sm:p-5">
                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-xl font-black text-white drop-shadow-md sm:text-2xl">{category.name}</h3>
                          {category.description && (
                            <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-white drop-shadow-md">
                              {category.description}
                            </p>
                          )}
                        </div>
                        <span className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-900 shadow-lg transition duration-300 group-hover:rotate-45 group-hover:bg-amber-300">
                          <ArrowUpRight size={19} aria-hidden="true" />
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2 border-t border-white/20 pt-3 text-xs font-semibold text-white/80">
                        <CarFront size={14} aria-hidden="true" />
                        {vehicleCount} {vehicleCount === 1 ? "vehicle" : "vehicles"}
                      </div>
                    </div>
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

export default HomeCategoriesSection;
