function HowItWorksStepCard({ step, index, visible }) {
  const Icon = step.icon;

  return (
    <article
      style={{ transitionDelay: visible ? `${index * 110}ms` : "0ms" }}
      className={`group relative flex flex-col overflow-hidden rounded-3xl border border-[#E2E8E5] bg-[#FFFFFF] shadow-[0_12px_36px_rgba(0,47,40,0.05)] transition-all duration-500 hover:-translate-y-1.5 hover:border-[#008577]/50 hover:shadow-[0_24px_54px_rgba(0,47,40,0.12)] motion-reduce:transform-none motion-reduce:transition-none ${
        visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      }`}
    >
      {/* Top car visual */}
      <div className="relative aspect-[16/10] overflow-hidden bg-[#002F28]">
        <img
          src={step.image}
          alt={step.imageAlt}
          loading="lazy"
          className="h-full w-full object-cover object-[72%_center] transition-transform duration-700 group-hover:scale-110 sm:object-center motion-reduce:transition-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#002F28]/85 via-[#002F28]/25 to-transparent"
        />

        {/* Large Numbered Badge with Gold Accent */}
        <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#F5C45E]/40 bg-[#002F28]/80 px-3.5 py-1 font-mono text-xs font-black tracking-widest text-[#F5C45E] shadow-md backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-[#D4A017]" aria-hidden="true" />
          STEP {step.number}
        </span>

        {/* Big decorative step number watermark */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-5 font-mono text-5xl font-black leading-none tracking-tighter text-white/20 transition-colors duration-300 group-hover:text-[#F5C45E]/35"
        >
          {step.number}
        </span>
      </div>

      {/* Overlapping Emerald Circular Icon Medallion */}
      <div className="relative px-6 pb-7 pt-0 sm:px-7">
        <div className="-mt-8 mb-5 flex items-center justify-between gap-3">
          <span className="relative z-10 inline-flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#FFFFFF] bg-[#004D40] text-white shadow-lg shadow-[#004D40]/25 transition-all duration-300 group-hover:scale-105 group-hover:bg-[#008577]">
            <Icon size={26} strokeWidth={2} aria-hidden="true" />
          </span>

          <span className="mt-6 rounded-full border border-[#E2E8E5] bg-[#F8FAF9] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
            {step.badge}
          </span>
        </div>

        <h3 className="text-xl font-black tracking-tight text-[#002F28] transition-colors group-hover:text-[#004D40]">
          {step.title}
        </h3>

        <p className="mt-2.5 text-sm leading-6 text-[#64748B]">
          {step.description}
        </p>

        {/* Bottom gold-to-emerald accent bar */}
        <div
          aria-hidden="true"
          className="mt-6 h-[3px] w-12 rounded-full bg-[#E2E8E5] transition-all duration-300 group-hover:w-24 group-hover:bg-gradient-to-r group-hover:from-[#004D40] group-hover:via-[#008577] group-hover:to-[#D4A017]"
        />
      </div>
    </article>
  );
}

export default HowItWorksStepCard;
