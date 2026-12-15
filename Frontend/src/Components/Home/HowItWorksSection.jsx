import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarCheck, CarFront, MapPinCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import PageContainer from "../CommenComponents/PageContainer";
import HowItWorksStepCard from "./HowItWorksStepCard";

const steps = [
  {
    number: "01",
    badge: "Select Fleet",
    title: "Choose Your Car",
    description:
      "Explore our wide range of vehicles and select the perfect car according to your budget and travel needs.",
    icon: CarFront,
    image: "/images/loginbanner.png",
    imageAlt: "Choose from DriveNow sedans, SUVs, and luxury cars",
  },
  {
    number: "02",
    badge: "Quick Checkout",
    title: "Book Your Ride",
    description:
      "Select your pickup location, rental dates and complete your booking securely in just a few clicks.",
    icon: CalendarCheck,
    image: "/images/pagehead.png",
    imageAlt: "Reserve pickup dates and location securely online",
  },
  {
    number: "03",
    badge: "Hit The Road",
    title: "Enjoy Your Journey",
    description:
      "Pick up your confirmed vehicle and enjoy a safe, comfortable and memorable journey.",
    icon: MapPinCheck,
    image: "/images/dwelcome.png",
    imageAlt: "Pick up your confirmed vehicle and enjoy a comfortable trip",
  },
];

function shouldStartVisible() {
  if (typeof window === "undefined") return true;
  if (!("IntersectionObserver" in window)) return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function HowItWorksSection() {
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
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative overflow-hidden border-y border-[#E2E8E5] bg-[#F8FAF9] py-16 sm:py-20 lg:py-24"
    >
      {/* Subtle decorative gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-12 h-80 w-80 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 h-80 w-80 rounded-full bg-[#D4A017]/[0.07] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Section Header */}
        <div
          className={`mx-auto max-w-3xl text-center transition-all duration-700 motion-reduce:transform-none motion-reduce:transition-none ${
            visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E2E8E5] bg-[#FFFFFF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
            <Sparkles size={13} className="text-[#D4A017]" aria-hidden="true" />
            SIMPLE BOOKING PROCESS
          </p>

          <h2
            id="how-it-works-heading"
            className="mt-4 text-3xl font-black leading-[1.15] tracking-tight text-[#002F28] sm:text-4xl lg:text-5xl"
          >
            Book Your Perfect Ride in{" "}
            <span className="text-[#008577]">3 Easy Steps</span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#64748B] sm:text-base">
            Getting your dream ride has never been easier.{" "}
            <span className="font-semibold text-[#004D40]">Choose your car</span>,{" "}
            <span className="font-semibold text-[#004D40]">complete your booking</span>{" "}
            and enjoy a{" "}
            <span className="font-semibold text-[#004D40]">comfortable journey</span>{" "}
            with us.
          </p>
        </div>

        {/* 3 Process Steps with Horizontal (Desktop) & Vertical (Mobile) Dotted Connectors */}
        <div className="relative mt-12 lg:mt-14">
          {/* Desktop curved/dotted horizontal connector behind cards */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 80"
            preserveAspectRatio="none"
            className="pointer-events-none absolute left-[16%] right-[16%] top-20 hidden h-16 w-[68%] text-[#008577]/45 lg:block"
          >
            <path
              d="M 0 40 Q 250 -10 500 40 T 1000 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray="8 8"
            />
          </svg>

          {/* Mobile vertical dotted connector */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-14 left-1/2 top-14 -translate-x-1/2 border-l-2 border-dashed border-[#008577]/35 md:hidden"
          />

          <div className="relative z-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {steps.map((step, index) => (
              <HowItWorksStepCard
                key={step.number}
                step={step}
                index={index}
                visible={visible}
              />
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div
          className={`mt-11 flex flex-col items-center justify-center gap-3 text-center transition-all duration-700 delay-200 motion-reduce:transform-none motion-reduce:transition-none sm:mt-12 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
          }`}
        >
          <Link
            to="/shop"
            className="inline-flex items-center gap-2.5 rounded-xl bg-[#004D40] px-7 py-4 text-sm font-extrabold text-white shadow-lg shadow-[#004D40]/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#008577] hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
          >
            <span>Browse Available Cars</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <p className="text-xs font-medium text-[#64748B]">
            Instant confirmation · Transparent pricing · 24/7 support
          </p>
        </div>
      </PageContainer>
    </section>
  );
}

export default HowItWorksSection;
