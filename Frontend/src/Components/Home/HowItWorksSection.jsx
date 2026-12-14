import { ArrowRight, CalendarCheck, CarFront, MapPinCheck } from "lucide-react";
import { Link } from "react-router-dom";
import PageContainer from "../CommenComponents/PageContainer";

const steps = [
  {
    number: "01",
    title: "Choose your ride",
    description: "Explore cars by category, trip type or budget to find the perfect vehicle.",
    icon: CarFront,
  },
  {
    number: "02",
    title: "Pick your trip details",
    description: "Select your pickup location, date and return time in a few simple steps.",
    icon: CalendarCheck,
  },
  {
    number: "03",
    title: "Confirm and travel",
    description: "Review your booking details, confirm the ride and enjoy a smooth journey.",
    icon: MapPinCheck,
  },
];

function HowItWorksSection() {
  return (
    <section aria-labelledby="how-it-works-heading" className="border-y border-slate-200/80 bg-white py-16 sm:py-20 lg:py-24">
      <PageContainer>
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Simple booking
          </p>
          <h2 id="how-it-works-heading" className="mt-3 text-3xl font-black tracking-tight text-heading sm:text-4xl lg:text-5xl">
            How it works
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
            From choosing a vehicle to confirming your journey, booking with DriveNow takes only a few minutes.
          </p>
        </div>

        <div className="relative mt-10 grid gap-5 lg:mt-12 lg:grid-cols-3">
          <div aria-hidden="true" className="absolute left-[16.66%] right-[16.66%] top-10 hidden border-t border-dashed border-slate-300 lg:block" />
          {steps.map(({ number, title, description, icon: Icon }, index) => (
            <article
              key={number}
              className="relative rounded-3xl border border-slate-200 bg-slate-50/70 p-6 text-center transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:bg-white hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] sm:p-8"
            >
              <div className="relative z-10 mx-auto flex h-20 w-20 items-center justify-center rounded-full border-8 border-white bg-primary-dark text-white shadow-lg shadow-slate-900/10">
                <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span className="mt-6 inline-flex rounded-full bg-green-light px-3 py-1 text-xs font-black tracking-wider text-primary-dark">
                STEP {number}
              </span>
              <h3 className="mt-4 text-xl font-black text-heading">{title}</h3>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-slate-600">{description}</p>
              {index < steps.length - 1 && (
                <ArrowRight
                  size={22}
                  aria-hidden="true"
                  className="absolute -right-3 top-1/2 hidden -translate-y-1/2 rounded-full border border-slate-200 bg-white p-1 text-primary lg:block"
                />
              )}
            </article>
          ))}
        </div>

        <div className="mt-9 text-center">
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-primary-dark"
          >
            Start booking <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </PageContainer>
    </section>
  );
}

export default HowItWorksSection;
