import { useEffect, useState } from "react";
import { ArrowRight, MapPin, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";
import BookingSearchBar from "./BookingSearchBar";

const fallbackBanner = {
  title: "Find the right ride for every road.",
  subtitle: "Your journey, your way",
  description: "Book a taxi for today or choose a car rental for the next adventure.",
};

function Hero() {
  const [banners, setBanners] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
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
    if (banners.length < 2 || paused) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % banners.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [banners.length, paused]);

  const currentIndex = banners.length > 0 ? activeIndex % banners.length : 0;
  const banner = banners[currentIndex] || fallbackBanner;
  const image = banner.image ? resolveMediaUrl(banner.image) : "";
  const mobileImage = banner.mobile_image ? resolveMediaUrl(banner.mobile_image) : "";
  const rawLink = typeof banner.link === "string" ? banner.link.trim() : "";
  const bannerLink = !rawLink || rawLink === "/offers" ? "/rental-offers" : rawLink;
  const externalLink = /^https?:\/\//i.test(bannerLink);

  return (
    <section
      aria-label="Featured travel offers"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative z-30 isolate flex min-h-[820px] flex-col bg-slate-950 text-white sm:min-h-[700px] lg:min-h-[640px]"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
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
      </div>

      <PageContainer className="relative z-20 flex min-h-[460px] flex-1 items-center py-8 sm:min-h-[470px] lg:min-h-[480px]">
        <div className="max-w-3xl pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md">
            <Sparkles size={16} className="text-emerald-300" />
            {banner.subtitle || fallbackBanner.subtitle}
          </div>
          <h1 className="max-w-3xl text-3xl font-black leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl">
            {banner.title || fallbackBanner.title}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
            {banner.description || fallbackBanner.description}
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            {externalLink ? (
              <a
                href={bannerLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light"
              >
                Explore this offer
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            ) : (
              <Link
                to={bannerLink}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light"
              >
                Explore this offer
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-bold text-white shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:border-primary-light/60 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <MapPin size={17} className="text-primary-light" aria-hidden="true" />
              <span>Browse Cars &amp; Taxis</span>
            </Link>
          </div>
          {loadError && (
            <p role="status" className="mt-5 text-sm text-slate-300">
              Featured banners are temporarily unavailable. Showing our standard travel introduction.
            </p>
          )}
        </div>
      </PageContainer>

      <PageContainer className="relative z-20 w-full pb-8">
        <BookingSearchBar />
      </PageContainer>

    </section>
  );
}

export default Hero;