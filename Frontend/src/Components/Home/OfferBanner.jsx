import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Tag } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";

const fallbackOfferBanners = [
  {
    id: "fallback-offer-1",
    title: "Save on Weekend Rentals & SUV Getaways",
    subtitle: "Hot Rental Deals",
    description:
      "Unlock special daily discounts on verified hatchbacks, sedans, and family SUVs with instant booking.",
    image: "/images/pagehead.png",
    link: "/rental-offers",
  },
  {
    id: "fallback-offer-2",
    title: "Airport Transfers & Chauffeur Specials",
    subtitle: "Priority Ride Offer",
    description:
      "Reserve punctual terminal pickups and executive chauffeur-driven cars with transparent pricing.",
    image: "/images/dwelcome.png",
    link: "/booking",
  },
];

function OfferBannerCard({ banner, isFallback = false, compact = false, variant = "emerald" }) {
  const desktopImage = isFallback ? banner.image : resolveMediaUrl(banner.image);
  const mobileImage = !isFallback && banner.mobile_image ? resolveMediaUrl(banner.mobile_image) : "";
  const rawLink = typeof banner.link === "string" ? banner.link.trim() : "";
  const bannerLink = !rawLink || rawLink === "/offers" ? "/rental-offers" : rawLink;
  const isExternalLink = /^https?:\/\//i.test(bannerLink);
  const isGold = variant === "gold";

  return (
    <div
      className={`relative isolate flex items-center overflow-hidden rounded-[26px] border bg-slate-950 text-white shadow-[0_20px_50px_rgba(7,18,16,0.14)] sm:rounded-[30px] ${
        isGold ? "border-[#D4A017]/25" : "border-emerald-900/20"
      } ${
        compact
          ? "min-h-[250px] sm:min-h-[280px] lg:min-h-[300px]"
          : "min-h-[280px] sm:min-h-[320px] lg:min-h-[350px]"
      }`}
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

      {/* Contrast overlays */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/78 to-slate-950/25" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/30" />
      <div
        className={`absolute inset-0 -z-10 ${
          isGold
            ? "bg-[radial-gradient(ellipse_at_16%_28%,_rgba(212,160,23,0.30),_transparent_54%)]"
            : "bg-[radial-gradient(ellipse_at_16%_28%,_rgba(26,167,40,0.34),_transparent_54%)]"
        }`}
      />

      <div className={`relative z-10 w-full ${compact ? "px-6 py-8 sm:px-8 sm:py-10" : "px-6 py-10 sm:px-10 sm:py-12 lg:px-14"}`}>
        <div className={compact ? "max-w-lg" : "max-w-2xl"}>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-md ${
              isGold
                ? "border-[#F5C45E]/40 bg-[#D4A017]/20 text-[#FDE68A]"
                : "border-primary-light/35 bg-primary/25 text-emerald-200"
            }`}
          >
            <Tag size={12} className={isGold ? "text-[#F5C45E]" : "text-primary-light"} aria-hidden="true" />
            <span>{banner.subtitle || "Special Offer"}</span>
          </div>

          <h2
            className={`mt-3.5 font-black leading-[1.15] tracking-tight text-white ${
              compact ? "text-xl sm:text-2xl lg:text-[1.7rem]" : "text-2xl sm:text-3xl lg:text-4xl"
            }`}
          >
            {banner.title}
          </h2>

          {banner.description && (
            <p
              className={`mt-2.5 text-slate-200 ${
                compact
                  ? "line-clamp-2 text-xs leading-5 sm:text-sm sm:leading-6"
                  : "max-w-xl text-sm leading-6 sm:text-base sm:leading-7"
              }`}
            >
              {banner.description}
            </p>
          )}

          <div className={`flex flex-wrap items-center gap-3 ${compact ? "mt-5" : "mt-7 gap-4"}`}>
            {isExternalLink ? (
              <a
                href={bannerLink}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-2 rounded-xl font-extrabold shadow-lg transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isGold
                    ? "bg-[#D4A017] text-[#002F28] shadow-[#D4A017]/25 hover:bg-[#F5C45E] focus-visible:outline-[#F5C45E]"
                    : "bg-primary text-white shadow-primary/30 hover:bg-primary-light focus-visible:outline-primary-light"
                } ${compact ? "px-5 py-2.5 text-xs sm:text-sm" : "px-6 py-3.5 text-sm"}`}
              >
                Claim this offer
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            ) : (
              <Link
                to={bannerLink}
                className={`inline-flex items-center gap-2 rounded-xl font-extrabold shadow-lg transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isGold
                    ? "bg-[#D4A017] text-[#002F28] shadow-[#D4A017]/25 hover:bg-[#F5C45E] focus-visible:outline-[#F5C45E]"
                    : "bg-primary text-white shadow-primary/30 hover:bg-primary-light focus-visible:outline-primary-light"
                } ${compact ? "px-5 py-2.5 text-xs sm:text-sm" : "px-6 py-3.5 text-sm"}`}
              >
                {isGold ? "Explore Offer" : "Book with offer"}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}

            {!compact && (
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-100 backdrop-blur-md">
                <Sparkles size={14} className="text-primary-light" aria-hidden="true" />
                Instant confirmation
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 h-[3px] ${
          isGold
            ? "bg-gradient-to-r from-[#D4A017] via-[#F5C45E]/70 to-transparent"
            : "bg-gradient-to-r from-primary via-primary-light/70 to-transparent"
        }`}
      />
    </div>
  );
}

function OfferBanner({
  banners: externalBanners,
  loading: externalLoading = false,
  fallbackWhenEmpty = false,
  layout = "carousel",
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
    if (layout === "grid" || banners.length < 2 || paused) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % banners.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [layout, banners.length, paused]);

  if (loading) {
    if (!fallbackWhenEmpty) return null;
    return (
      <section aria-label={sectionLabel} className={className}>
        <PageContainer>
          {layout === "grid" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
              <div className="min-h-[250px] animate-pulse rounded-[26px] bg-slate-200 sm:min-h-[280px] lg:min-h-[300px]" />
              <div className="min-h-[250px] animate-pulse rounded-[26px] bg-slate-200 sm:min-h-[280px] lg:min-h-[300px]" />
            </div>
          ) : (
            <div className="min-h-[280px] animate-pulse rounded-[28px] bg-slate-200 sm:min-h-[320px] sm:rounded-[32px] lg:min-h-[350px]" />
          )}
        </PageContainer>
      </section>
    );
  }

  if (banners.length === 0 && !fallbackWhenEmpty) {
    return null;
  }

  if (layout === "grid") {
    let items;
    if (banners.length >= 2) {
      items = banners.slice(0, 2).map((item) => ({ banner: item, isFallback: false }));
    } else if (banners.length === 1) {
      items = fallbackWhenEmpty
        ? [
            { banner: banners[0], isFallback: false },
            { banner: fallbackOfferBanners[1], isFallback: true },
          ]
        : [{ banner: banners[0], isFallback: false }];
    } else {
      items = fallbackOfferBanners.map((item) => ({ banner: item, isFallback: true }));
    }

    return (
      <section aria-label={sectionLabel} className={className}>
        <PageContainer>
          <div
            className={`grid grid-cols-1 gap-5 lg:gap-6 ${
              items.length >= 2 ? "md:grid-cols-2" : ""
            }`}
          >
            {items.map((entry, index) => (
              <OfferBannerCard
                key={entry.banner.id || index}
                banner={entry.banner}
                isFallback={entry.isFallback}
                compact={items.length >= 2}
                variant={index === 1 ? "gold" : "emerald"}
              />
            ))}
          </div>
        </PageContainer>
      </section>
    );
  }

  const currentIndex = banners.length > 0 ? activeIndex % banners.length : 0;
  const banner = banners[currentIndex] || fallbackOfferBanners[0];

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
          className="relative"
        >
          <OfferBannerCard banner={banner} isFallback={banners.length === 0} />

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
        </div>
      </PageContainer>
    </section>
  );
}

export default OfferBanner;
