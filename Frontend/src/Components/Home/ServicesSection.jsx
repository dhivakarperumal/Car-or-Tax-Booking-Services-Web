import { Link } from "react-router-dom";
import {
  ArrowRight,
  CarFront,
  Clock3,
  Headset,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";

const services = [
  {
    title: "24/7 Customer Support",
    tag: "Always On",
    description:
      "Get instant assistance anytime, anywhere. Our support team is always ready to help.",
    icon: Headset,
  },
  {
    title: "Instant Booking",
    tag: "Fast Reserve",
    description:
      "Book your favourite car anytime with our quick and easy booking system.",
    icon: Clock3,
  },
  {
    title: "Safe & Secure",
    tag: "Verified Fleet",
    description:
      "Enjoy secure payments, trusted bookings and reliable vehicle rental services.",
    icon: ShieldCheck,
  },
  {
    title: "Roadside Assistance",
    tag: "On Every Trip",
    description:
      "Get reliable roadside support whenever you need help during your journey.",
    icon: CarFront,
  },
];

function ServicesSection() {
  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="relative overflow-hidden bg-[#FFFFFF] py-16 sm:py-20 lg:py-24"
    >
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#0F766E]/[0.05] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-[#D4A017]/[0.06] blur-3xl"
      />

      <PageContainer className="relative">
        <div className="grid items-stretch gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Left Dark Emerald Concierge Panel */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E] p-7 text-white shadow-[0_24px_60px_rgba(0,47,40,0.18)] sm:p-9 lg:col-span-5 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#D4A017]/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#008577]/30 blur-3xl"
            />

            <div className="relative">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F5C45E] backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#D4A017]" aria-hidden="true" />
                Your Journey, Our Priority
              </p>

              <h2
                id="services-heading"
                className="mt-5 text-3xl font-black leading-[1.12] tracking-tight text-white sm:text-4xl"
              >
                We&apos;re Here for You,{" "}
                <span className="text-[#F5C45E]">24/7</span>
              </h2>

              <p className="mt-4 text-sm leading-7 text-emerald-50/85 sm:text-base">
                Enjoy a smooth and stress-free car booking experience with our round-the-clock services. Our dedicated team is always ready to support you.
              </p>

              {/* Quick Trust Chips */}
              <div className="mt-6 flex flex-wrap gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm">
                  <Sparkles size={14} className="text-[#F5C45E]" aria-hidden="true" />
                  365 Days Active
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm">
                  <ShieldCheck size={14} className="text-[#F5C45E]" aria-hidden="true" />
                  Verified Drivers &amp; Fleet
                </span>
              </div>
            </div>

            {/* Bottom Support Actions */}
            <div className="relative mt-8 space-y-4 border-t border-white/15 pt-6">
              <a
                href="tel:+919876543210"
                className="group flex items-center gap-3.5 rounded-2xl border border-white/15 bg-white/[0.07] p-3.5 transition hover:border-[#F5C45E]/50 hover:bg-white/[0.12]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D4A017] text-[#002F28] shadow-md">
                  <Phone size={19} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/75">
                    24/7 Direct Helpline
                  </p>
                  <p className="truncate text-base font-black text-white">+91 98765 43210</p>
                </div>
              </a>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/booking"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4A017] px-5 py-3 text-sm font-extrabold text-[#002F28] shadow-lg shadow-[#002F28]/25 transition hover:-translate-y-0.5 hover:bg-[#F5C45E]"
                >
                  Book Now
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  to="/contactus"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  Contact Support
                </Link>
              </div>
            </div>
          </div>

          {/* Right 2x2 Service Cards Grid */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7 lg:gap-6">
            {services.map(({ title, tag, description, icon: Icon }, index) => (
              <article
                key={title}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#E2E8E5] bg-[#F8FAF9]/65 p-6 shadow-[0_8px_24px_rgba(0,47,40,0.04)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#008577]/45 hover:bg-[#FFFFFF] hover:shadow-[0_22px_48px_rgba(0,47,40,0.10)] motion-reduce:transform-none motion-reduce:transition-none sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#0F766E]/[0.05] transition-transform duration-500 group-hover:scale-150 group-hover:bg-[#D4A017]/10"
                />

                <div>
                  <div className="relative flex items-center justify-between gap-3">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E8E5] bg-[#FFFFFF] text-[#004D40] shadow-xs transition duration-300 group-hover:border-[#004D40] group-hover:bg-[#004D40] group-hover:text-white">
                      <Icon size={25} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="rounded-full border border-[#E2E8E5] bg-[#FFFFFF] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0F766E]">
                      {tag}
                    </span>
                  </div>

                  <h3 className="relative mt-6 text-xl font-black tracking-tight text-[#002F28] transition-colors group-hover:text-[#004D40]">
                    {title}
                  </h3>
                  <p className="relative mt-2.5 text-sm leading-6 text-[#64748B]">
                    {description}
                  </p>
                </div>

                <div className="relative mt-6 flex items-center justify-between pt-4">
                  <span className="h-[3px] w-12 rounded-full bg-[#E2E8E5] transition-all duration-300 group-hover:w-20 group-hover:bg-gradient-to-r group-hover:from-[#004D40] group-hover:to-[#D4A017]" />
                  <span className="font-mono text-xs font-extrabold tracking-widest text-[#64748B]/70 group-hover:text-[#D4A017]">
                    0{index + 1}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

export default ServicesSection;
