import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import VehicleCard from "./VehicleCard";

function VehicleCarousel({ vehicles, loading, error, emptyMessage, sectionLabel, expanded, badgeLabel, limit = 8 }) {
  const carouselRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const shownVehicles = expanded || !limit ? vehicles : vehicles.slice(0, limit);

  const handleScroll = () => {
    const carousel = carouselRef.current;
    const firstCard = carousel?.firstElementChild;
    if (!carousel || !firstCard) return;
    const gap = Number.parseFloat(window.getComputedStyle(carousel).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    if (step > 0) {
      const nextIndex = Math.max(0, Math.min(shownVehicles.length - 1, Math.round(carousel.scrollLeft / step)));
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

  const scroll = (direction) => {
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
    if (loading || error || expanded || paused || shownVehicles.length < 2) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const intervalId = window.setInterval(() => {
      const carousel = carouselRef.current;
      if (carousel && carousel.scrollWidth > carousel.clientWidth) scroll(1);
    }, 4500);

    return () => window.clearInterval(intervalId);
  }, [error, expanded, loading, paused, shownVehicles.length]);

  if (loading) {
    return (
      <div role="status" aria-label={`Loading ${sectionLabel}`} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
            <div className="aspect-[16/10] animate-pulse bg-slate-200" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
              <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Vehicles are temporarily unavailable. Please try again later.</p>;
  }

  if (vehicles.length === 0) {
    return <p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">{emptyMessage}</p>;
  }

  return (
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
      {!expanded && (
        <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4 sm:justify-end">
          {shownVehicles.length > 1 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600 sm:hidden">
              <span>{Math.min(activeIndex + 1, shownVehicles.length)}</span>
              <span className="text-slate-400">/</span>
              <span className="text-slate-400">{shownVehicles.length}</span>
            </span>
          ) : (
            <span className="sm:hidden" />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => scroll(-1)} aria-label={`Previous ${sectionLabel}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-2xs transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-10 sm:w-10">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={() => scroll(1)} aria-label={`Next ${sectionLabel}`} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-2xs transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-10 sm:w-10">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
      <div
        ref={carouselRef}
        onScroll={handleScroll}
        className={`hide-scrollbar ${expanded ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" : "flex w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2"}`}
      >
        {shownVehicles.map((vehicle) => (
          <VehicleCard
            key={vehicle.id}
            vehicle={vehicle}
            badgeLabel={typeof badgeLabel === "function" ? badgeLabel(vehicle) : badgeLabel}
            className={expanded ? "w-full" : "w-full shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)]"}
          />
        ))}
      </div>
      {!expanded && shownVehicles.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5 sm:hidden" aria-label={`${sectionLabel} pagination`}>
          {shownVehicles.map((vehicle, index) => (
            <button
              key={vehicle.id}
              type="button"
              onClick={() => scrollToIndex(index)}
              aria-label={`View vehicle ${index + 1} of ${shownVehicles.length}`}
              aria-current={activeIndex === index ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all ${
                activeIndex === index ? "w-5 bg-primary" : "w-1.5 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default VehicleCarousel;
