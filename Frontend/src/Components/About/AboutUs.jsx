import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  Clock3,
  Compass,
  Headset,
  MapPin,
  PlaneLanding,
  ShieldCheck,
  Sparkles,
  Star,
  UsersRound,
  Wrench,
} from "lucide-react";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import VehicleCarousel from "../Vehicles/VehicleCarousel";

const storyTabs = [
  {
    id: "story",
    label: "Our Story",
    eyebrow: "Built for modern travellers",
    title: "Making every mile simple, comfortable, and reliable",
    description:
      "DriveNow was created to remove the guesswork from booking a car or taxi. Instead of juggling hidden fees and last-minute availability surprises, we bring inspected vehicles, transparent daily pricing, and fast booking into one clean platform.",
    points: [
      "Instant online reservations with clear price breakdowns",
      "Carefully maintained hatchbacks, sedans, SUVs, and luxury cars",
      "Flexible pickup and drop-off schedules across city & airport hubs",
    ],
  },
  {
    id: "mission",
    label: "Our Mission",
    eyebrow: "Customer-first mobility",
    title: "Right vehicle, right price, right on schedule",
    description:
      "Whether you are heading to an important business meeting, picking up family from the airport, or planning a weekend hill-station escape, our mission is to get you on the road in minutes with zero friction.",
    points: [
      "Switch effortlessly between self-drive and chauffeur-driven trips",
      "Pay securely at pickup with transparent GST and deposit terms",
      "Dedicated 24/7 assistance before, during, and after your trip",
    ],
  },
  {
    id: "safety",
    label: "Safety & Care",
    eyebrow: "Inspected before every handover",
    title: "Every vehicle passes our multi-point road readiness check",
    description:
      "Comfort means nothing without trust. Every DriveNow vehicle undergoes routine mechanical servicing, tyre and brake checks, and thorough cabin sanitization before your keys are handed over.",
    points: [
      "Sanitized interiors and verified safety equipment in every car",
      "Background-verified, courteous chauffeurs for driven rides",
      "24/7 roadside assistance ready whenever you need support",
    ],
  },
];

const travelModes = [
  {
    id: "self-drive",
    label: "Self-Drive Rentals",
    badge: "Total Freedom",
    headline: "Take the wheel and explore at your own pace",
    description:
      "Ideal for weekend getaways, family road trips, and flexible city errands. Choose your preferred transmission, fuel type, and optional accessories like GPS or child seats.",
    perks: [
      "Unlimited itinerary flexibility with daily rate clarity",
      "Optional child seat, GPS navigation, and portable Wi-Fi",
      "Quick driving licence verification during booking",
    ],
    ctaLabel: "Book a Self-Drive Car",
    ctaTo: "/booking",
  },
  {
    id: "chauffeur",
    label: "Chauffeur & Taxi",
    badge: "Stress-Free Travel",
    headline: "Relax in the back seat while our drivers handle the road",
    description:
      "Perfect for executive meetings, outstation family comfort, and daily urban commutes where you want punctual pickup without worrying about traffic or parking.",
    perks: [
      "Experienced, route-savvy drivers for city and highway trips",
      "Clean, air-conditioned sedans and spacious 7-seater SUVs",
      "Doorstep pickup and coordinated drop-off timing",
    ],
    ctaLabel: "Book With a Driver",
    ctaTo: "/booking",
  },
  {
    id: "airport",
    label: "Airport & Corporate",
    badge: "Always On Time",
    headline: "Punctual terminal pickups & executive fleet plans",
    description:
      "Built for early-morning flights, visiting clients, and corporate teams who count on dependable scheduling, luggage room, and responsive 24/7 dispatch support.",
    perks: [
      "Coordinated Chennai Airport and city hub transfers",
      "Invoice-ready booking records saved in My Bookings",
      "Priority support via phone, email, and WhatsApp",
    ],
    ctaLabel: "Arrange Airport Transfer",
    ctaTo: "/booking",
  },
];

const services = [
  {
    title: "Self-Drive Car Rentals",
    description:
      "Fuel-efficient hatchbacks, executive sedans, and spacious SUVs ready for daily or multi-day journeys.",
    icon: CarFront,
    tag: "Popular",
  },
  {
    title: "Airport Transfers",
    description:
      "Timely terminal pickups and drop-offs with generous boot space and smooth flight coordination.",
    icon: PlaneLanding,
    tag: "On Time",
  },
  {
    title: "Chauffeur-Driven Rides",
    description:
      "Travel comfortably with verified drivers for business schedules, family occasions, and VIP guests.",
    icon: UsersRound,
    tag: "Executive",
  },
  {
    title: "Outstation Road Trips",
    description:
      "Highway-ready vehicles backed by round-the-clock roadside support for long-distance peace of mind.",
    icon: Compass,
    tag: "Outstation",
  },
];

const promises = [
  {
    step: "01",
    title: "Transparent Pricing",
    description:
      "Daily rates, add-on options, GST, and refundable deposits are calculated upfront—no surprise charges at the desk.",
    icon: BadgeCheck,
  },
  {
    step: "02",
    title: "Maintained & Inspected",
    description:
      "Scheduled servicing, tyre checks, and spotless cabin detailing before every single handover.",
    icon: Wrench,
  },
  {
    step: "03",
    title: "24/7 Road Support",
    description:
      "Our dispatch and support desk stays reachable anytime by phone, email, or WhatsApp throughout your trip.",
    icon: Headset,
  },
];

function AboutUs() {
  const [activeStoryId, setActiveStoryId] = useState("story");
  const [activeModeId, setActiveModeId] = useState("self-drive");
  const [vehicles, setVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehiclesError, setVehiclesError] = useState(false);
  const [reviewStats, setReviewStats] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      api.get("/vehicles/public"),
      api.get("/reviews", { params: { page: 1, limit: 1 } }),
    ])
      .then(([vehiclesResult, reviewsResult]) => {
        if (!active) return;

        if (vehiclesResult.status === "fulfilled" && Array.isArray(vehiclesResult.value?.data)) {
          const unique = new Map(
            vehiclesResult.value.data
              .filter((item) => item && item.id != null)
              .map((item) => [String(item.id), item]),
          );
          setVehicles([...unique.values()]);
          setVehiclesError(false);
        } else {
          setVehiclesError(true);
        }

        if (reviewsResult.status === "fulfilled" && reviewsResult.value?.data?.stats) {
          setReviewStats(reviewsResult.value.data.stats);
        }
      })
      .finally(() => {
        if (active) setVehiclesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeStory = storyTabs.find((tab) => tab.id === activeStoryId) || storyTabs[0];
  const activeMode = travelModes.find((mode) => mode.id === activeModeId) || travelModes[0];
  const averageRating = Number(reviewStats?.average_rating);
  const hasLiveRating = Number.isFinite(averageRating) && averageRating > 0;

  const statCards = [
    {
      value: vehicles.length > 0 ? `${vehicles.length}+` : "Ready",
      label: "Available Vehicles",
      detail: "Hatchbacks, sedans, SUVs & luxury rides ready to book",
      icon: CarFront,
    },
    {
      value: hasLiveRating ? `${averageRating.toFixed(1)}★` : "Top Rated",
      label: "Traveller Rating",
      detail: reviewStats?.total_reviews
        ? `Based on ${reviewStats.total_reviews} verified customer reviews`
        : "Loved by city commuters and weekend travellers",
      icon: Star,
    },
    {
      value: "24/7",
      label: "Live Assistance",
      detail: "Round-the-clock dispatch, pickup & roadside support",
      icon: Headset,
    },
    {
      value: "100%",
      label: "Inspected Fleet",
      detail: "Safety-checked and sanitized before every handover",
      icon: ShieldCheck,
    },
  ];

  return (
    <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageHeader
        title="About DriveNow"
        badge="Our Story, Fleet & Services"
        subtitle="We combine trusted city taxis, punctual airport transfers, and effortless self-drive car rentals—built around comfort, safety, and transparent pricing."
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "About Us" },
        ]}
        meta={[
          { label: "City & Outstation", icon: MapPin },
          { label: "24/7 Support", icon: Clock3 },
          { label: "Verified Fleet", icon: ShieldCheck },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      />

      <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
        {/* Highlight Metric Cards */}
        <section aria-label="DriveNow highlights" className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          {statCards.map(({ value, label, detail, icon: Icon }) => (
            <article
              key={label}
              className="group rounded-3xl border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/5 transition duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-xl hover:shadow-primary/10 sm:p-6"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                <Icon size={21} aria-hidden="true" />
              </span>
              <p className="mt-4 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl">
                {value}
              </p>
              <h2 className="mt-1 text-sm font-extrabold text-primary-dark">{label}</h2>
              <p className="mt-1.5 text-xs leading-5 text-slate-500">{detail}</p>
            </article>
          ))}
        </section>

        {/* Interactive Story / Mission / Safety Split Card */}
        <section
          aria-labelledby="about-story-heading"
          className="mt-10 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"
        >
          <div className="relative min-h-[280px] bg-slate-950 sm:min-h-[380px]">
            <img
              src="/images/loginbanner.png"
              alt="DriveNow flagship rental fleet"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/15" />

            <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/65 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
              <Award size={14} className="text-primary-light" aria-hidden="true" />
              DriveNow Mobility Platform
            </div>

            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-slate-950/75 px-4 py-3.5 text-white backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <MapPin size={17} className="shrink-0 text-primary-light" aria-hidden="true" />
                <span className="text-xs font-bold sm:text-sm">
                  Chennai, Airports &amp; Outstation Highways
                </span>
              </div>
              <span className="rounded-full bg-primary/25 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                Instant Booking
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-11">
            {/* Interactive Tabs */}
            <div
              role="tablist"
              aria-label="About DriveNow sections"
              className="inline-flex w-fit flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5"
            >
              {storyTabs.map((tab) => {
                const selected = tab.id === activeStory.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveStoryId(tab.id)}
                    className={`rounded-xl px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
                      selected
                        ? "bg-primary text-white shadow-sm shadow-primary/25"
                        : "text-slate-600 hover:bg-white hover:text-primary"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              <Sparkles size={14} aria-hidden="true" />
              {activeStory.eyebrow}
            </p>
            <h2
              id="about-story-heading"
              className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
            >
              {activeStory.title}
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
              {activeStory.description}
            </p>

            <ul className="mt-6 space-y-3">
              {activeStory.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm font-semibold text-slate-700">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-primary/25 transition hover:bg-primary-dark"
              >
                Book a Vehicle
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/reviews"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-primary/40 hover:text-primary"
              >
                Read Customer Reviews
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Travel Modes Showcase */}
        <section
          aria-labelledby="about-modes-heading"
          className="mt-12 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        >
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-11">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
              Choose How You Travel
            </p>
            <h2
              id="about-modes-heading"
              className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
            >
              Tailored rides for every occasion
            </h2>

            <div className="mt-5 flex flex-wrap gap-2">
              {travelModes.map((mode) => {
                const selected = mode.id === activeMode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveModeId(mode.id)}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                      selected
                        ? "bg-primary-dark text-white shadow-sm"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/40 hover:text-primary"
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-5 sm:p-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-light px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-dark">
                <BadgeCheck size={13} className="text-primary" aria-hidden="true" />
                {activeMode.badge}
              </span>
              <h3 className="mt-3 text-xl font-black text-[#101b36]">{activeMode.headline}</h3>
              <p className="mt-2.5 text-sm leading-6 text-slate-600">{activeMode.description}</p>

              <ul className="mt-5 space-y-2.5">
                {activeMode.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2 text-sm font-semibold text-slate-700">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={activeMode.ctaTo}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark"
              >
                {activeMode.ctaLabel}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="relative min-h-[280px] bg-slate-950 sm:min-h-[380px]">
            <img
              src="/images/dwelcome.png"
              alt="DriveNow SUV parked at golden hour"
              className="h-full w-full object-cover object-[75%_center] sm:object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: "Verified Drivers", icon: UsersRound },
                { label: "Roadside Help", icon: Wrench },
                { label: "Flexible Dates", icon: Clock3 },
              ].map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2.5 text-xs font-bold text-white backdrop-blur-md"
                >
                  <Icon size={15} className="shrink-0 text-primary-light" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Services Grid */}
        <section aria-labelledby="about-services-heading" className="mt-14">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                Our Services
              </p>
              <h2
                id="about-services-heading"
                className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
              >
                Everything you need for the road
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                Pick the exact travel style you need—from quick city transfers to multi-day road trips.
              </p>
            </div>
            <Link
              to="/booking"
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-primary/25 bg-white px-4 py-2.5 text-sm font-bold text-primary-dark transition hover:border-primary hover:bg-green-light"
            >
              Start a Booking
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {services.map(({ title, description, icon: Icon, tag }) => (
              <article
                key={title}
                className="group flex flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-xl hover:shadow-primary/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                    {tag}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-[#101b36]">{title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Dark Emerald Promise Band */}
        <section
          aria-labelledby="about-promise-heading"
          className="relative mt-14 overflow-hidden rounded-3xl bg-gradient-to-br from-[#071612] via-[#0b231c] to-[#102925] p-7 text-white shadow-xl shadow-slate-950/15 sm:p-10 lg:p-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"
          />

          <div className="relative max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
              The DriveNow Standard
            </p>
            <h2
              id="about-promise-heading"
              className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl"
            >
              Why drivers &amp; families trust us
            </h2>
            <p className="mt-2.5 text-sm leading-6 text-slate-300">
              Every step of our booking flow and fleet inspection is built around peace of mind.
            </p>
          </div>

          <div className="relative mt-8 grid gap-5 lg:grid-cols-3">
            {promises.map(({ step, title, description, icon: Icon }) => (
              <article
                key={title}
                className="rounded-2xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur-sm transition hover:border-primary-light/35 hover:bg-white/[0.08]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/25 text-primary-light">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-extrabold tracking-widest text-primary-light/80">
                    {step}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Live Fleet Slider Preview */}
        {(vehiclesLoading || vehicles.length > 0) && (
          <section aria-labelledby="about-fleet-heading" className="mt-14">
            <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  Ready To Drive
                </p>
                <h2
                  id="about-fleet-heading"
                  className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
                >
                  Explore our available fleet
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Browse real vehicles currently ready for booking and compare daily rates at a glance.
                </p>
              </div>
              <Link
                to="/booking"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-primary-dark"
              >
                Book Any Vehicle
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <VehicleCarousel
              vehicles={vehicles}
              loading={vehiclesLoading}
              error={vehiclesError}
              sectionLabel="available fleet"
              emptyMessage="Explore our latest vehicles from the booking page."
              expanded={false}
              limit={null}
              badgeLabel={(item) => item.category || item.vehicle_type || "Rental car"}
            />
          </section>
        )}

        {/* Premium Visual Bottom CTA */}
        <section className="relative isolate mt-14 overflow-hidden rounded-3xl bg-slate-950 p-7 text-white shadow-2xl shadow-slate-950/20 sm:p-10 lg:p-12">
          <img
            src="/images/pagehead.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover object-[75%_center] sm:object-center"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/35" />
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_30%,_rgba(26,167,40,0.32),_transparent_55%)]" />

          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
                Start Your Trip Today
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
                Ready to hit the road with DriveNow?
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-200 sm:text-base">
                Lock in your pickup dates in minutes, or reach our 24/7 support desk for custom rides and airport pickups.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-light"
              >
                Reserve Now
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                to="/contactus"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </section>
      </PageContainer>
    </main>
  );
}

export default AboutUs;
