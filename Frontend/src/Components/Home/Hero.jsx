import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

const fallbackBanner = {
  title: "Find the right ride for every road.",
  subtitle: "Your journey, your way",
  description: "Book a taxi for today or choose a car rental for the next adventure.",
};

function Hero() {
  const [banners, setBanners] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isMounted = true;

    api.get("/banners")
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The banner API returned an invalid response.");
        }

        if (isMounted) {
          setBanners(data.filter((banner) => banner?.active && banner.type === "hero" && banner.image));
        }
      })
      .catch((error) => {
        console.error("Could not load homepage banners:", error);
        if (isMounted) setLoadError(true);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (banners.length < 2) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % banners.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [banners.length]);

  const banner = banners[activeIndex] || fallbackBanner;
  const image = banner.image ? resolveMediaUrl(banner.image) : "";
  const mobileImage = banner.mobile_image ? resolveMediaUrl(banner.mobile_image) : "";
  const bannerLink = banner.link || "/register";
  const externalLink = /^https?:\/\//i.test(bannerLink);

  const changeBanner = (direction) => {
    setActiveIndex((index) => (index + direction + banners.length) % banners.length);
  };

  return (
    <section
      aria-label="Featured travel offers"
      aria-roledescription="carousel"
      className="relative isolate min-h-[540px] overflow-hidden bg-slate-950 text-white sm:min-h-[590px] lg:min-h-[650px]"
    >
      {image ? (
        <picture className="absolute inset-0 z-0">
          {mobileImage && <source media="(max-width: 767px)" srcSet={mobileImage} />}
          <img
            src={image}
            alt=""
            className="h-full w-full object-cover"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        </picture>
      ) : null}
      <div className="absolute inset-0 z-10 bg-gradient-to-r from-slate-950 via-slate-950/80 to-slate-950/25" />
      <div className="absolute inset-0 z-10 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/10" />
      {!image && (
        <div className="absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_75%_35%,_rgba(26,167,40,0.28),_transparent_38%)]" />
      )}

      <PageContainer className="relative z-20 flex min-h-[540px] items-center py-20 sm:min-h-[590px] lg:min-h-[650px]">
        <div className="max-w-3xl pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md">
            <Sparkles size={16} className="text-emerald-300" />
            {banner.subtitle || fallbackBanner.subtitle}
          </div>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-7xl">
            {banner.title || fallbackBanner.title}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
            {banner.description || fallbackBanner.description}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            {externalLink ? (
              <a
                href={bannerLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-bold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:bg-primary-light"
              >
                Explore this offer <ArrowRight size={18} />
              </a>
            ) : (
              <Link
                to={bannerLink}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-bold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:bg-primary-light"
              >
                Explore this offer <ArrowRight size={18} />
              </Link>
            )}
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-200">
              <MapPin size={17} className="text-emerald-300" />
              Taxi rides and car rentals
            </span>
          </div>
          {loadError && (
            <p role="status" className="mt-5 text-sm text-slate-300">
              Featured banners are temporarily unavailable. Showing our standard travel introduction.
            </p>
          )}
        </div>
      </PageContainer>

      {banners.length > 1 && (
        <div className="absolute bottom-7 right-6 z-20 flex items-center gap-3 sm:bottom-10 sm:right-10 lg:right-[max(2.5rem,calc((100vw-80rem)/2))]">
          <span className="mr-1 text-sm font-medium tabular-nums text-white/80">
            {String(activeIndex + 1).padStart(2, "0")} / {String(banners.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={() => changeBanner(-1)}
            aria-label="Previous banner"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => changeBanner(1)}
            aria-label="Next banner"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </section>
  );
}

export default Hero;