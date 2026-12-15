function WhyChooseUsCard({ feature, index, visible }) {
  const Icon = feature.icon;

  return (
    <article
      style={{ transitionDelay: visible ? `${Math.min(index * 70, 350)}ms` : "0ms" }}
      className={`group relative overflow-hidden rounded-3xl border border-[#E2E8E5] bg-[#FFFFFF] p-6 shadow-[0_10px_30px_rgba(0,47,40,0.04)] transition-all duration-500 hover:-translate-y-1.5 hover:border-[#008577]/45 hover:shadow-[0_22px_48px_rgba(0,47,40,0.10)] motion-reduce:transform-none motion-reduce:transition-none sm:p-7 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      }`}
    >
      {/* Subtle top-right corner accent on hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#0F766E]/[0.05] transition-transform duration-500 group-hover:scale-150 group-hover:bg-[#D4A017]/10"
      />

      <div className="relative flex items-start justify-between gap-4">
        <span className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] text-[#004D40] shadow-xs transition-all duration-300 group-hover:border-[#004D40] group-hover:bg-[#004D40] group-hover:text-white">
          <Icon size={23} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold tracking-widest text-[#64748B]/70 transition-colors group-hover:text-[#D4A017]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#D4A017]" aria-hidden="true" />
          0{index + 1}
        </span>
      </div>

      <h3 className="relative mt-5 text-lg font-extrabold tracking-tight text-[#002F28] transition-colors group-hover:text-[#004D40] sm:text-xl">
        {feature.title}
      </h3>
      <p className="relative mt-2.5 text-sm leading-6 text-[#64748B]">
        {feature.description}
      </p>

      {/* Bottom hover indicator */}
      <div
        aria-hidden="true"
        className="mt-5 h-[2px] w-10 rounded-full bg-[#E2E8E5] transition-all duration-300 group-hover:w-20 group-hover:bg-gradient-to-r group-hover:from-[#004D40] group-hover:to-[#D4A017]"
      />
    </article>
  );
}

export default WhyChooseUsCard;
