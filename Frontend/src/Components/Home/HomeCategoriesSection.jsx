import { useEffect, useState } from "react";
import { ArrowUpRight, CarFront, LoaderCircle } from "lucide-react";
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
    <section aria-labelledby="home-categories-heading" className="bg-white py-16 sm:py-20">
      <PageContainer>
        <div className="mb-9 flex flex-col gap-3 sm:mb-11 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Find your ride</p>
            <h2 id="home-categories-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
              Explore our categories
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Browse the vehicles that fit your plans, from everyday drives to premium journeys.
            </p>
          </div>
          {!loading && categories.length > 0 && (
            <span className="text-sm font-semibold text-primary-dark">
              {categories.length} {categories.length === 1 ? "category" : "categories"}
            </span>
          )}
        </div>

        {loading ? (
          <div role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm font-medium text-slate-500">
            <LoaderCircle size={18} className="animate-spin text-primary" />
            Loading categories
          </div>
        ) : loadError ? (
          <p role="status" className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            Categories are temporarily unavailable. Please try again later.
          </p>
        ) : categories.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            Categories will appear here when they are available.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {categories.map((category) => {
              const image = Array.isArray(category.images) ? category.images[0] : category.images;

              return (
                <article
                  key={category.catId || category.id || category.name}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 motion-reduce:transition-none"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-green-light to-slate-100">
                    {image ? (
                      <img
                        src={resolveMediaUrl(image)}
                        alt={category.name}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-primary/70">
                        <CarFront size={54} strokeWidth={1.3} aria-hidden="true" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-dark backdrop-blur">
                      {category.catId || "Vehicle"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-5">
                    <h3 className="text-lg font-bold text-heading">{category.name}</h3>
                    <ArrowUpRight size={18} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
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
