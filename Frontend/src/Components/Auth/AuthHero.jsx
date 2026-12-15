import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck,
  Headphones,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Zap,
} from "lucide-react";

const HERO_CONTENT = {
  login: {
    badge: "Premium Mobility Platform",
    headingStart: "Drive Your",
    headingHighlight: "Dream Ride",
    headingEnd: "Anywhere, Anytime",
    description:
      "Book sanitized self-drive cars, punctual airport pickups, and verified chauffeurs with transparent pricing across South India.",
    pills: [
      { label: "Verified Fleet & Drivers", icon: ShieldCheck },
      { label: "24/7 Road Support", icon: Headphones },
      { label: "Zero Hidden Charges", icon: Tag },
    ],
    footerText: "4.9 / 5 average rating from 10,000+ verified rides",
  },
  register: {
    badge: "Join DriveNow Today",
    headingStart: "Start Your",
    headingHighlight: "Next Journey",
    headingEnd: "In Minutes",
    description:
      "Create your free rider account to unlock instant car bookings, saved trip history, exclusive member deals, and express pickup.",
    pills: [
      { label: "Instant Digital KYC", icon: Zap },
      { label: "Exclusive Member Offers", icon: Tag },
      { label: "Track & Manage Trips", icon: CalendarCheck },
    ],
    footerText: "Trusted by 10,000+ daily commuters & weekend travelers",
  },
};

function AuthHero({ image = "/images/pagehead.png", variant = "login" }) {
  const [imgSrc, setImgSrc] = useState(image);
  const content = HERO_CONTENT[variant] || HERO_CONTENT.login;

  return (
    <section className="relative flex min-h-[280px] shrink-0 flex-col justify-between overflow-hidden bg-[#002F28] p-5 text-white sm:min-h-[330px] sm:p-8 lg:min-h-screen lg:w-[58%] lg:p-12">
      {/* Background Banner Photo */}
      <img
        src={imgSrc}
        alt="DriveNow luxury fleet"
        onError={() => {
          if (imgSrc !== "/images/loginbanner.png") {
            setImgSrc("/images/loginbanner.png");
          }
        }}
        className="absolute inset-0 h-full w-full object-cover object-[22%_center] lg:object-center"
      />

      {/* Luxury Emerald Contrast Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#001D18]/92 via-[#002F28]/72 to-[#002F28]/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#001D18]/90 via-transparent to-[#001D18]/45" />
      <div className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-[#D4A017]/15 blur-3xl" />

      {/* Top Row: Brand Logo + Back to Home */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="group flex items-center gap-3.5">
          <div className="h-12 w-12 overflow-hidden rounded-full border-2 border-[#F5C45E]/70 bg-[#002F28] shadow-lg sm:h-14 sm:w-14">
            <img src="/images/logo.png" alt="DriveNow" className="h-full w-full object-cover object-left" />
          </div>
          <div className="leading-tight">
            <p className="text-xl font-black tracking-tight text-white sm:text-2xl">
              Drive<span className="text-[#F5C45E]">Now</span>
            </p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200/85">
              Car &amp; Taxi Booking
            </p>
          </div>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:border-[#F5C45E]/60 hover:bg-white/20"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Home
        </Link>
      </div>

      {/* Bottom Copy & Highlights */}
      <div className="relative z-10 mt-8 max-w-2xl lg:mt-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5C45E]/40 bg-[#002F28]/75 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5C45E] backdrop-blur-md">
          <Sparkles size={12} aria-hidden="true" />
          {content.badge}
        </span>

        <h1 className="mt-4 text-3xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">
          {content.headingStart}{" "}
          <span className="text-[#F5C45E]">{content.headingHighlight}</span>{" "}
          <span className="block sm:inline">{content.headingEnd}</span>
        </h1>

        <p className="mt-3 max-w-xl text-xs leading-relaxed text-emerald-100/90 sm:text-sm lg:mt-4 lg:text-base">
          {content.description}
        </p>

        {/* Feature Pills */}
        <div className="mt-6 hidden flex-wrap items-center gap-3 sm:flex">
          {content.pills.map((pill) => {
            const PillIcon = pill.icon;
            return (
              <span
                key={pill.label}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md"
              >
                <PillIcon className="h-4 w-4 text-[#F5C45E]" aria-hidden="true" />
                {pill.label}
              </span>
            );
          })}
        </div>

        <div className="mt-6 hidden items-center gap-2 text-xs font-semibold text-emerald-100/85 lg:flex">
          <div className="flex items-center gap-0.5 text-[#F5C45E]">
            {Array.from({ length: 5 }, (_, idx) => (
              <Star key={idx} size={13} className="fill-[#F5C45E]" aria-hidden="true" />
            ))}
          </div>
          <span>{content.footerText}</span>
        </div>
      </div>
    </section>
  );
}

export default AuthHero;
