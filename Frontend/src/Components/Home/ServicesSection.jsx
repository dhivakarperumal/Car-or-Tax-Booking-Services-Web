import { CarFront, Clock3, Headset, ShieldCheck } from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";

const services = [
  {
    title: "24/7 Customer Support",
    description: "Get instant assistance anytime, anywhere. Our support team is always ready to help.",
    icon: Headset,
  },
  {
    title: "Instant Booking",
    description: "Book your favourite car anytime with our quick and easy booking system.",
    icon: Clock3,
  },
  {
    title: "Safe & Secure",
    description: "Enjoy secure payments, trusted bookings and reliable vehicle rental services.",
    icon: ShieldCheck,
  },
  {
    title: "Roadside Assistance",
    description: "Get reliable roadside support whenever you need help during your journey.",
    icon: CarFront,
  },
];

function ServicesSection() {
  return (
    <section
      aria-labelledby="services-heading"
      className="relative overflow-hidden bg-[#F8FAF9] py-16 sm:py-20 lg:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <PageContainer className="relative">
        <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-14">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#0F766E]/15 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#0F766E] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#D4A017]" />
            Your Journey, Our Priority
          </p>
          <h2
            id="services-heading"
            className="text-3xl font-extrabold tracking-tight text-[#004D40] sm:text-4xl lg:text-5xl"
          >
            We&apos;re Here for You, 24/7
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Enjoy a smooth and stress-free car booking experience with our round-the-clock services. Our dedicated team is always ready to support you.
          </p>
          <div className="mx-auto mt-6 h-1 w-14 rounded-full bg-[#D4A017]" />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {services.map(({ title, description, icon: Icon }) => (
            <article
              key={title}
              className="group relative overflow-hidden rounded-3xl border border-[#DDE8E4] bg-white p-6 shadow-[0_8px_24px_rgba(0,77,64,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#0F766E]/35 hover:shadow-[0_22px_48px_rgba(0,77,64,0.14)] motion-reduce:transform-none motion-reduce:transition-none sm:p-7"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#D4A017]/[0.06] transition-transform duration-300 group-hover:scale-125 motion-reduce:transition-none"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4F1] text-[#004D40] transition duration-300 group-hover:scale-105 group-hover:bg-[#004D40] group-hover:text-white motion-reduce:transition-none">
                <Icon size={25} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <h3 className="relative mt-6 text-lg font-bold leading-snug text-[#004D40] sm:text-xl">
                {title}
              </h3>
              <p className="relative mt-3 text-sm leading-7 text-slate-600 sm:text-base">
                {description}
              </p>
              <div
                aria-hidden="true"
                className="mt-6 h-px w-full bg-gradient-to-r from-[#0F766E]/20 via-[#D4A017]/40 to-transparent"
              />
            </article>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}

export default ServicesSection;
