import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CarFront,
  Headset,
  IndianRupee,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";
import WhyChooseUsCard from "./WhyChooseUsCard";

const features = [
  {
    title: "Affordable Pricing",
    description:
      "Enjoy competitive rental prices with no hidden charges or unexpected fees.",
    icon: IndianRupee,
  },
  {
    title: "24/7 Customer Support",
    description:
      "Our dedicated support team is always available to help you whenever you need assistance.",
    icon: Headset,
  },
  {
    title: "Verified & Safe Vehicles",
    description:
      "Every vehicle is inspected and maintained to ensure a safe and comfortable journey.",
    icon: ShieldCheck,
  },
  {
    title: "Easy Online Booking",
    description:
      "Book your preferred vehicle quickly and easily with our simple online booking process.",
    icon: CalendarCheck,
  },
  {
    title: "Flexible Pickup & Drop",
    description:
      "Enjoy convenient pickup and drop-off options at locations that work best for you.",
    icon: MapPin,
  },
  {
    title: "Wide Range of Vehicles",
    description:
      "Choose from our extensive collection of hatchbacks, sedans, SUVs and luxury cars.",
    icon: CarFront,
  },
];

function shouldStartVisible() {
  if (typeof window === "undefined") return true;
  if (!("IntersectionObserver" in window)) return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function WhyChooseUsSection() {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(shouldStartVisible);

  useEffect(() => {
    if (visible) return undefined;
    const node = sectionRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <section
      ref={sectionRef}
      id="why-choose-us"
      aria-labelledby="why-choose-us-heading"
      className="relative overflow-hidden border-t border-[#E2E8E5] bg-[#F8FAF9] py-16 sm:py-20 lg:py-24"
    >
      {/* Subtle decorative gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 bottom-10 h-96 w-96 rounded-full bg-[#D4A017]/[0.07] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Top Row: Heading + CTA on Left, Luxury Automotive Visual on Right */}
        <div
          className={`grid items-center gap-10 transition-all duration-700 motion-reduce:transform-none motion-reduce:transition-none lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E2E8E5] bg-[#FFFFFF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
              <span className="h-2 w-2 rounded-full bg-[#D4A017]" aria-hidden="true" />
              WHY CHOOSE US
            </p>

            <h2
              id="why-choose-us-heading"
              className="mt-4 text-3xl font-black leading-[1.15] tracking-tight text-[#002F28] sm:text-4xl lg:text-[2.75rem]"
            >
              Why Choose Us for{" "}
              <span className="bg-gradient-to-r from-[#004D40] via-[#008577] to-[#0F766E] bg-clip-text text-transparent">
                Your Next Journey?
              </span>
            </h2>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#64748B] sm:text-base sm:leading-7">
              Experience hassle-free car rentals with{" "}
              <span className="font-semibold text-[#004D40]">reliable vehicles</span>,{" "}
              <span className="font-semibold text-[#004D40]">transparent pricing</span> and{" "}
              <span className="font-semibold text-[#004D40]">exceptional customer service</span>.
              We make every journey comfortable, safe and memorable.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#004D40] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#004D40]/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#002F28] hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
              >
                <span>Explore Our Fleet</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>

              <span className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8E5] bg-[#FFFFFF] px-4 py-3 text-xs font-bold text-[#004D40] shadow-xs">
                <BadgeCheck size={16} className="text-[#D4A017]" aria-hidden="true" />
                Zero Hidden Charges
              </span>
            </div>
          </div>

          {/* Right Side Car Visual */}
          <div className="relative">
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-[#E2E8E5] bg-[#002F28] shadow-[0_24px_60px_rgba(0,47,40,0.16)]">
              <img
                src="/images/dwelcome.png"
                alt="Luxury SUV ready for your next journey"
                loading="lazy"
                className="h-full w-full object-cover object-[72%_center] transition-transform duration-700 hover:scale-105 sm:object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#002F28]/85 via-[#002F28]/15 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/15"
              />

              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/15 bg-[#002F28]/75 px-4 py-3 text-white backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D4A017]/20 text-[#D4A017]">
                    <Sparkles size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Luxury &amp; Comfort Fleet</p>
                    <p className="text-[11px] text-slate-200/80">Inspected · Sanitized · Ready</p>
                  </div>
                </div>
                <span className="rounded-full border border-[#D4A017]/40 bg-[#D4A017]/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDE68A]">
                  24/7 Ready
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3-column x 2-row Feature Cards Grid */}
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-6">
          {features.map((feature, index) => (
            <WhyChooseUsCard
              key={feature.title}
              feature={feature}
              index={index}
              visible={visible}
            />
          ))}
        </div>
      </PageContainer>
    </section>
  );
}

export default WhyChooseUsSection;
