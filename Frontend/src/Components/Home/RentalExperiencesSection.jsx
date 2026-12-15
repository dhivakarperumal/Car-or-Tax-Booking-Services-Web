import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  KeyRound,
  Navigation,
  Plane,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";

const rideModes = [
  {
    id: "self-drive",
    title: "Self-Drive Freedom",
    shortTitle: "Self-Drive Rentals",
    badge: "Most Popular",
    rate: "From ₹1,399 / day",
    headline: "Take the Wheel on Your Own Schedule",
    description:
      "Pick up a spotless hatchback, sedan, or SUV with flexible daily or weekly plans, doorstep delivery, and zero-hassle digital KYC.",
    image: "/images/pagehead.png",
    ctaLabel: "Browse Self-Drive Cars",
    ctaTo: "/vehicles",
    icon: KeyRound,
    perks: [
      "Flexible 12hr, daily & weekly rental plans",
      "Doorstep pickup & drop across city zones",
      "Transparent pricing with zero hidden fees",
    ],
  },
  {
    id: "chauffeur",
    title: "Chauffeur & City Taxi",
    shortTitle: "Chauffeur Rides",
    badge: "Zero Stress",
    rate: "From ₹18 / km",
    headline: "Relax While Verified Chauffeurs Drive",
    description:
      "Ideal for business meetings, family shopping, and VIP city commutes with punctual, uniformed drivers who know every route.",
    image: "/images/dwelcome.png",
    ctaLabel: "Book a Chauffeur Ride",
    ctaTo: "/booking",
    icon: UserCheck,
    perks: [
      "Background-verified, courteous chauffeurs",
      "Hourly packages for multi-stop city errands",
      "Executive sedans & spacious 7-seater MPVs",
    ],
  },
  {
    id: "airport",
    title: "Airport Express Pickup",
    shortTitle: "Airport Transfers",
    badge: "Flight Tracked",
    rate: "Fixed Terminal Fares",
    headline: "On-Time Terminal Pickups, Day or Night",
    description:
      "Skip the cab queues with real-time flight monitoring, terminal meet-and-greet service, and generous luggage space for every traveler.",
    image: "/images/destinations/chennai.jpg",
    ctaLabel: "Schedule Airport Pickup",
    ctaTo: "/booking",
    icon: Plane,
    perks: [
      "45 mins complimentary airport wait time",
      "24/7 early morning & red-eye availability",
      "Fixed upfront fares with toll transparency",
    ],
  },
  {
    id: "outstation",
    title: "Outstation & Weekend Tours",
    shortTitle: "Outstation Trips",
    badge: "Weekend Favorite",
    rate: "All-India Permits",
    headline: "Highway-Ready SUVs for Long Getaways",
    description:
      "Plan seamless hill-station escapes, coastal drives, or multi-city family tours with highway-inspected cars and 24/7 roadside backup.",
    image: "/images/destinations/ooty.jpg",
    ctaLabel: "Explore Outstation Fleet",
    ctaTo: "/vehicles",
    icon: Compass,
    perks: [
      "One-way drops & multi-day round trips",
      "24/7 highway breakdown & replacement support",
      "Generous luggage boot & comfortable seating",
    ],
  },
];

const tripGuarantees = [
  {
    label: "Instant Digital KYC",
    detail: "Verified approval in under 3 minutes",
    icon: Zap,
  },
  {
    label: "Sanitized & Inspected",
    detail: "40-point safety check before every trip",
    icon: ShieldCheck,
  },
  {
    label: "GPS & Live Support",
    detail: "Round-the-clock trip monitoring",
    icon: Navigation,
  },
  {
    label: "Flexible Reschedule",
    detail: "Easy date updates up to 24 hrs prior",
    icon: CalendarClock,
  },
];

function RentalExperiencesSection() {
  const [activeId, setActiveId] = useState(rideModes[0].id);
  const activeMode = rideModes.find((mode) => mode.id === activeId) || rideModes[0];
  const ActiveIcon = activeMode.icon;

  return (
    <section
      aria-labelledby="rental-experiences-heading"
      className="relative overflow-hidden bg-gradient-to-b from-white via-[#F8FAF9] to-white py-14 sm:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-16 h-72 w-72 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 h-72 w-72 rounded-full bg-[#D4A017]/[0.08] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Section Header */}
        <div className="mb-10 flex flex-col gap-4 sm:mb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#004D40]/15 bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
              <Sparkles size={13} className="text-[#D4A017]" aria-hidden="true" />
              Tailored Ride Experiences
            </p>
            <h2
              id="rental-experiences-heading"
              className="mt-3 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl"
            >
              Drive Your Way,{" "}
              <span className="text-[#004D40]">For Every Occasion</span>
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#64748B] sm:text-base">
              Pick the rental style that matches your trip—from independent self-drive cars to
              chauffeur-driven airport pickups and weekend outstation tours.
            </p>
          </div>

          <Link
            to="/vehicles"
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#E2E8E5] bg-white px-5 py-3 text-sm font-bold text-[#002F28] shadow-xs transition hover:border-[#004D40]/35 hover:bg-[#F8FAF9]"
          >
            Explore Full Fleet
            <ArrowRight size={16} className="text-[#004D40]" aria-hidden="true" />
          </Link>
        </div>

        {/* Main Interactive Split Grid */}
        <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-7">
          {/* Left Spotlight Panel */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E] text-white shadow-[0_24px_60px_rgba(0,47,40,0.18)] lg:col-span-5">
            {/* Image Header */}
            <div className="relative h-52 overflow-hidden sm:h-56">
              <img
                src={activeMode.image}
                alt={activeMode.title}
                className="h-full w-full object-cover transition-transform duration-700"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#002F28] via-[#002F28]/55 to-black/25" />

              <div className="absolute left-5 right-5 top-5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C45E]/40 bg-[#002F28]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E] backdrop-blur-md">
                  <ActiveIcon size={13} aria-hidden="true" />
                  {activeMode.badge}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                  {activeMode.rate}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="relative flex flex-1 flex-col justify-between p-6 pt-3 sm:p-7 sm:pt-4">
              <div>
                <h3 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
                  {activeMode.headline}
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-emerald-100/90">
                  {activeMode.description}
                </p>

                <ul className="mt-5 space-y-2.5">
                  {activeMode.perks.map((perk) => (
                    <li
                      key={perk}
                      className="flex items-start gap-2.5 text-sm text-white/95"
                    >
                      <CheckCircle2
                        size={17}
                        className="mt-0.5 shrink-0 text-[#F5C45E]"
                        aria-hidden="true"
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-white/15 pt-5">
                <Link
                  to={activeMode.ctaTo}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4A017] px-5 py-3 text-sm font-extrabold text-[#002F28] shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#F5C45E]"
                >
                  {activeMode.ctaLabel}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  to="/rental-offers"
                  className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  View Deals
                </Link>
              </div>
            </div>
          </div>

          {/* Right Interactive Mode Selector Grid */}
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7"
            role="listbox"
            aria-label="Choose a rental experience"
          >
            {rideModes.map((mode) => {
              const Icon = mode.icon;
              const isSelected = mode.id === activeMode.id;

              return (
                <button
                  key={mode.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setActiveId(mode.id)}
                  className={`group flex h-full flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-300 sm:p-6 ${
                    isSelected
                      ? "border-[#004D40] bg-white shadow-[0_18px_40px_rgba(0,77,64,0.12)] ring-2 ring-[#004D40]/15"
                      : "border-[#E2E8E5] bg-white hover:-translate-y-0.5 hover:border-[#008577]/45 hover:shadow-md"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${
                          isSelected
                            ? "bg-[#004D40] text-[#F5C45E] shadow-md shadow-[#004D40]/20"
                            : "bg-[#F8FAF9] text-[#004D40] group-hover:bg-[#004D40] group-hover:text-white"
                        }`}
                      >
                        <Icon size={22} aria-hidden="true" />
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          isSelected
                            ? "bg-[#D4A017]/15 text-[#9A6E04]"
                            : "bg-slate-100 text-[#64748B]"
                        }`}
                      >
                        {mode.badge}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-extrabold text-heading group-hover:text-[#004D40]">
                      {mode.shortTitle}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#64748B]">
                      {mode.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#E2E8E5]/80 pt-3.5">
                    <span className="text-xs font-bold text-[#0F766E]">
                      {mode.rate}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold transition-transform ${
                        isSelected
                          ? "text-[#004D40]"
                          : "text-[#64748B] group-hover:translate-x-0.5 group-hover:text-[#004D40]"
                      }`}
                    >
                      {isSelected ? "Selected" : "Inspect"}
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Fleet Guarantee Bar */}
        <div className="mt-7 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          {tripGuarantees.map((item) => {
            const GuaranteeIcon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3.5 rounded-xl px-2 py-1.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#004D40]/10 text-[#004D40]">
                  <GuaranteeIcon size={18} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-heading">{item.label}</p>
                  <p className="text-xs text-[#64748B]">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </PageContainer>
    </section>
  );
}

export default RentalExperiencesSection;
