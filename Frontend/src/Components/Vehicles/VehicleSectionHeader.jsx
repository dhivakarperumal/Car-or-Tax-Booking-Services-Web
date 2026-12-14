function VehicleSectionHeader({ eyebrow, heading, subheading, description, viewAllLabel, onViewAll, expanded, sectionId }) {
  return (
    <div className="mb-7 flex flex-col gap-5 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h2 id={sectionId} className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">{heading}</h2>
        <p className="mt-2 text-base font-semibold text-primary-dark">{subheading}</p>
        <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">{description}</p>
      </div>
      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          aria-expanded={expanded}
          className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl border border-primary/20 bg-white px-4 py-2.5 text-sm font-bold text-primary-dark transition hover:border-primary hover:bg-green-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {expanded ? "Show featured" : viewAllLabel}
          <span aria-hidden="true">{expanded ? "↑" : "→"}</span>
        </button>
      )}
    </div>
  );
}

export default VehicleSectionHeader;
