function DriverFormSectionCard({
  stepNumber,
  title,
  subtitle,
  icon: Icon,
  badge,
  children,
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_24px_rgba(0,47,40,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#004D40] text-white shadow-xs">
            {Icon && <Icon size={18} aria-hidden="true" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              {stepNumber && (
                <span className="text-[11px] font-black uppercase tracking-wider text-[#0F766E]">
                  Section {stepNumber}
                </span>
              )}
              <h2 className="text-base font-extrabold text-slate-800 sm:text-lg">{title}</h2>
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>

        {badge && (
          <span className="rounded-full border border-[#D4A017]/35 bg-[#D4A017]/10 px-3 py-1 text-[11px] font-bold text-[#8A6200]">
            {badge}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-2">{children}</div>
    </section>
  );
}

export default DriverFormSectionCard;
