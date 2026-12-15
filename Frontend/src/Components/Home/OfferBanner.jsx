import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Tag } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

const fallbackOfferBanner = {
  title: "Save on Weekend Rentals & Airport Transfers",
  subtitle: "Exclusive DriveNow Offer",
  description: "Unlock special rates on SUVs, luxury sedans, and city taxis with instant booking confirmation and flexible pickup times.",
  image: "/images/pagehead.png",
  link: "/booking",
};

function OfferBanner({
  banners: externalBanners,
  loading: externalLoading = false,
  fallbackWhenEmpty = false,
  className = "bg-gradient-to-b from-white to-slate-50 py-6 sm:py-10",
  sectionLabel = "Special rental offers",
}) {
  const isControlled = Array.isArray(externalBanners);
  const [fetchedBanners, setFetchedBanners] = useState([]);
  const [fetchedLoading, setFetchedLoading] = useState(!isControlled);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (isControlled) return undefined;
    let active = true;

    api.get("/banners", { params: { type: "offer" } })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The banner API returned an invalid response.");
        }
        if (active) {
          setFetchedBanners(data.filter((banner) => banner?.active && banner.type === "offer" && banner.image));
        }
      })
      .catch((error) => {
        console.error("Could not load offer banners:", error);
      })
      .finally(() => {
        if (active) setFetchedLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isControlled]);

  const banners = isControlled ? externalBanners : fetchedBanners;
  const loading = isControlled ? externalLoading : fetchedLoading;

  useEffect(() => {
    if (banners.length < 2 || paused) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % banners.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [banners.length, paused]);

  if (loading) {
    if (!fallbackWhenEmpty) return null;
    return (
      <section aria-label={sectionLabel} className={className}>
        <PageContainer>
          <div className="min-h-[280px] animate-pulse rounded-[28px] bg-slate-200 sm:min-h-[320px] sm:rounded-[32px] lg:min-h-[350px]" />
        </PageContainer>
      </section>
    );
  }

  if (banners.length === 0 && !fallbackWhenEmpty) {
    return null;
  }

  const currentIndex = banners.length > 0 ? activeIndex % banners.length : 0;
  const banner = banners[currentIndex] || fallbackOfferBanner;
  const isFallback = banners.length === 0;
  const desktopImage = isFallback ? banner.image : resolveMediaUrl(banner.image);
  const mobileImage = !isFallback && banner.mobile_image ? resolveMediaUrl(banner.mobile_image) : "";
  const bannerLink = banner.link || "/booking";
  const isExternalLink = /^https?:\/\//i.test(bannerLink);

  const goPrev = () => {
    if (banners.length < 2) return;
    setActiveIndex((index) => (index - 1 + banners.length) % banners.length);
  };

  const goNext = () => {
    if (banners.length < 2) return;
    setActiveIndex((index) => (index + 1) % banners.length);
  };

  return (
    <section aria-label={sectionLabel} className={className}>
      <PageContainer>
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
          }}
          className="relative isolate flex min-h-[280px] items-center overflow-hidden rounded-[28px] border border-emerald-900/15 bg-slate-950 text-white shadow-[0_24px_60px_rgba(7,18,16,0.16)] sm:min-h-[320px] sm:rounded-[32px] lg:min-h-[350px]"
        >
          {desktopImage && (
            <picture className="absolute inset-0 -z-20">
              {mobileImage && <source media="(max-width: 767px)" srcSet={mobileImage} />}
              <img
                src={desktopImage}
                alt={banner.title || "Promotional offer banner"}
                className="h-full w-full object-cover object-[74%_center] transition-transform duration-700 sm:object-center"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </picture>
          )}

          {/* Overlays for high contrast on text while keeping the right-side visual vibrant */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/92 via-slate-950/72 to-slate-950/20" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/30" />
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_16%_28%,_rgba(26,167,40,0.34),_transparent_54%)]" />

          <div className="relative z-10 w-full px-6 py-10 sm:px-10 sm:py-12 lg:px-14">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary-light/35 bg-primary/25 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-200 backdrop-blur-md">
                <Tag size={13} className="text-primary-light" aria-hidden="true" />
                <span>{banner.subtitle || "Special Offer"}</span>
              </div>

              <h2 className="mt-4 text-2xl font-black leading-[1.15] tracking-tight text-white sm:text-3xl lg:text-4xl">
                {banner.title}
              </h2>

              {banner.description && (
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-200 sm:text-base sm:leading-7">
                  {banner.description}
                </p>
              )}

              <div className="mt-7 flex flex-wrap items-center gap-4">
                {isExternalLink ? (
                  <a
                    href={bannerLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light"
                  >
                    Claim this offer
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    to={bannerLink}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light"
                  >
                    Book with offer
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                )}

                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-100 backdrop-blur-md">
                  <Sparkles size={14} className="text-primary-light" aria-hidden="true" />
                  Instant confirmation
                </span>
              </div>
            </div>
          </div>

          {banners.length > 1 && (
            <div className="absolute bottom-5 right-5 z-20 flex items-center gap-3 sm:bottom-6 sm:right-8">
              <div className="flex items-center gap-1.5">
                {banners.map((item, index) => (
                  <button
                    key={item.id || index}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    aria-label={`View offer ${index + 1}`}
                    aria-current={currentIndex === index ? "true" : undefined}
                    className={`h-2 rounded-full transition-all ${
                      currentIndex === index ? "w-6 bg-primary-light" : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous offer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-slate-950/60 text-white backdrop-blur transition hover:border-primary-light hover:bg-primary"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next offer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-slate-950/60 text-white backdrop-blur transition hover:border-primary-light hover:bg-primary"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Subtle bottom emerald highlight */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-primary via-primary-light/70 to-transparent"
          />
        </div>
      </PageContainer>
    </section>
  );
}

export default OfferBanner;
