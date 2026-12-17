import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, UsersRound } from "lucide-react";
import api from "../../api";
import { driversData } from "../../data/driversData";
import PageContainer from "../CommenComponents/PageContainer";
import DriverCard from "./DriverCard";
import DriverProfileModal from "./DriverProfileModal";

function MeetOurDriversSection({ drivers: propDrivers, loading = false }) {
  const [liveDrivers, setLiveDrivers] = useState([]);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const carouselRef = useRef(null);

  useEffect(() => {
    if (propDrivers) return undefined;
    let active = true;
    api.get("/drivers/public")
      .then(({ data }) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setLiveDrivers(data);
        }
      })
      .catch(() => {
        // Fall back to sample driversData when API is unavailable
      });
    return () => {
      active = false;
    };
  }, [propDrivers]);

  const drivers = propDrivers || (liveDrivers.length > 0 ? liveDrivers : driversData);

  const visibleDrivers =
    availabilityFilter === "Available"
      ? drivers.filter((driver) => driver.availability === "Available")
      : drivers;

  const handleScroll = () => {
    const carousel = carouselRef.current;
    const firstCard = carousel?.firstElementChild;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    if (step > 0) {
      const nextIndex = Math.max(
        0,
        Math.min(visibleDrivers.length - 1, Math.round(carousel.scrollLeft / step)),
      );
      setActiveIndex(nextIndex);
    }
  };

  const scrollToIndex = (index) => {
    const carousel = carouselRef.current;
    const firstCard = carousel?.firstElementChild;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    const maxScroll = carousel.scrollWidth - carousel.clientWidth;
    carousel.scrollTo({
      left: Math.max(0, Math.min(maxScroll, index * step)),
      behavior: "smooth",
    });
  };

  const scrollByCard = (direction) => {
    const carousel = carouselRef.current;
    const firstCard = carousel?.firstElementChild;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    const distance = firstCard.getBoundingClientRect().width + gap;
    const maxScroll = carousel.scrollWidth - carousel.clientWidth;
    const atStart = carousel.scrollLeft <= 1;
    const atEnd = maxScroll - carousel.scrollLeft <= 1;

    if (direction > 0 && atEnd) {
      carousel.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    if (direction < 0 && atStart) {
      carousel.scrollTo({ left: maxScroll, behavior: "smooth" });
      return;
    }
    carousel.scrollTo({
      left: Math.max(0, Math.min(maxScroll, carousel.scrollLeft + direction * distance)),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    if (loading || paused || visibleDrivers.length < 2) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const intervalId = window.setInterval(() => {
      const carousel = carouselRef.current;
      if (carousel && carousel.scrollWidth > carousel.clientWidth) {
        scrollByCard(1);
      }
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loading, paused, visibleDrivers.length]);

  const handleFilterChange = (filter) => {
    setAvailabilityFilter(filter);
    setActiveIndex(0);
    carouselRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

  return (
    <section
      id="professional-drivers"
      aria-labelledby="meet-drivers-heading"
      className="relative overflow-hidden bg-[#F8FAF9] py-16 sm:py-20 lg:py-24"
    >
      {/* Subtle Ambient Background Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-14 h-72 w-72 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 h-80 w-80 rounded-full bg-[#D4A017]/[0.07] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Section Header */}
        <div className="mb-8 flex flex-col gap-5 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#004D40]/15 bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
              <ShieldCheck size={14} className="text-[#D4A017]" aria-hidden="true" />
              MEET OUR PROFESSIONAL DRIVERS
            </p>
            <h2
              id="meet-drivers-heading"
              className="mt-3 text-3xl font-extrabold tracking-tight text-[#002F28] sm:text-4xl"
            >
              Meet Our <span className="text-[#004D40]">Expert Driving Team</span>
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#64748B] sm:text-base">
              Your journey deserves the best. Meet our experienced, verified and friendly drivers
              who are committed to providing safe, reliable and comfortable travel experiences.
            </p>
          </div>

          {/* Availability Filter + Single-Row Scroll Arrows */}
          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <div className="flex flex-wrap items-center gap-2">
              {["All", "Available"].map((filter) => {
                const isActive = availabilityFilter === filter;
                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => handleFilterChange(filter)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                      isActive
                        ? "border-[#004D40] bg-[#004D40] text-white shadow-sm"
                        : "border-[#E2E8E5] bg-white text-[#64748B] hover:border-[#008577]/45 hover:text-[#002F28]"
                    }`}
                  >
                    <UsersRound size={13} aria-hidden="true" />
                    {filter === "All" ? `All Chauffeurs (${drivers.length})` : "Available Now"}
                  </button>
                );
              })}
            </div>

            {!loading && visibleDrivers.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8E5] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B] sm:hidden">
                  <span className="text-[#002F28]">
                    {Math.min(activeIndex + 1, visibleDrivers.length)}
                  </span>
                  <span>/</span>
                  <span>{visibleDrivers.length}</span>
                </span>
                <button
                  type="button"
                  onClick={() => scrollByCard(-1)}
                  aria-label="Previous drivers"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8E5] bg-white text-[#002F28] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white sm:h-10 sm:w-10"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCard(1)}
                  aria-label="Next drivers"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8E5] bg-white text-[#002F28] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white sm:h-10 sm:w-10"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Single-Row Horizontal Scroll Container (4 cards visible on desktop) */}
        {loading ? (
          <div
            role="status"
            aria-label="Loading professional drivers"
            className="hide-scrollbar flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:gap-5"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="w-full shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs sm:w-[calc(50%-10px)] sm:rounded-3xl lg:w-[calc(25%-15px)]"
              >
                <div className="aspect-[4/3] animate-pulse rounded-xl bg-slate-200 sm:aspect-[4/4] sm:rounded-2xl" />
                <div className="mt-4 space-y-3">
                  <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleDrivers.length === 0 ? (
          <div
            role="status"
            className="rounded-2xl border border-[#E2E8E5] bg-white p-6 text-center text-sm font-medium text-[#64748B] shadow-xs sm:rounded-3xl"
          >
            No chauffeurs are currently marked as available. Switch to &ldquo;All Chauffeurs&rdquo;
            to view our full driving team.
          </div>
        ) : (
          <div
            className="w-full min-w-0"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
          >
            <div
              ref={carouselRef}
              onScroll={handleScroll}
              className="hide-scrollbar flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-3 pt-1 sm:gap-5"
            >
              {visibleDrivers.map((driver) => (
                <DriverCard
                  key={driver.id}
                  driver={driver}
                  onViewProfile={setSelectedDriver}
                  className="w-full shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)]"
                />
              ))}
            </div>

            {visibleDrivers.length > 1 && (
              <div
                className="mt-2 flex items-center justify-center gap-1.5 sm:hidden"
                aria-label="Driver carousel pagination"
              >
                {visibleDrivers.map((driver, index) => (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => scrollToIndex(index)}
                    aria-label={`View driver ${index + 1} of ${visibleDrivers.length}`}
                    aria-current={activeIndex === index ? "true" : undefined}
                    className={`h-1.5 rounded-full transition-all ${
                      activeIndex === index
                        ? "w-5 bg-[#004D40]"
                        : "w-1.5 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* View All Drivers CTA */}
        <div className="mt-10 flex justify-center">
          <Link
            to="/drivers"
            className="inline-flex items-center gap-2.5 rounded-2xl bg-[#004D40] px-7 py-3.5 text-sm font-extrabold text-white shadow-[0_14px_30px_rgba(0,77,64,0.2)] transition hover:-translate-y-0.5 hover:bg-[#002F28]"
          >
            View All Drivers
            <ArrowRight size={17} className="text-[#F5C45E]" aria-hidden="true" />
          </Link>
        </div>
      </PageContainer>

      <DriverProfileModal
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </section>
  );
}

export default MeetOurDriversSection;
