import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";
import PageContainer from "./PageContainer";

const PageHeader = ({
  title,
  background,
  badge,
  subtitle,
  breadcrumbs,
  meta = [],
  className = "",
  children,
}) => {
  const bgImage = background || "/images/pagehead.png";
  const trail = Array.isArray(breadcrumbs) && breadcrumbs.length > 0
    ? breadcrumbs
    : [
        { label: "Home", to: "/" },
        { label: title },
      ];

  return (
    <header className={`relative isolate flex min-h-[280px] w-full items-center overflow-hidden bg-slate-950 py-12 text-white sm:min-h-[320px] sm:py-14 md:min-h-[360px] lg:min-h-[400px] lg:py-16 ${className}`}>
      {/* Background image */}
      <img
        src={bgImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[72%_center] sm:object-center"
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />

      {/* Directional and depth overlays for crisp contrast while showcasing the vehicle */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/75 to-slate-950/30" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/45" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_28%,_rgba(26,167,40,0.32),_transparent_52%)]" />

      <PageContainer className="relative z-10">
        <div className="max-w-3xl">
          {/* Breadcrumb + optional badge */}
          <div className="mb-5 flex flex-wrap items-center gap-2.5">
            <nav
              aria-label="Breadcrumb"
              className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-200 shadow-sm backdrop-blur-md sm:text-sm"
            >
              {trail.map((item, index) => {
                const isLast = index === trail.length - 1;
                return (
                  <React.Fragment key={`${item.label}-${index}`}>
                    {index > 0 && (
                      <ChevronRight size={14} className="shrink-0 text-white/45" aria-hidden="true" />
                    )}
                    {item.to && !isLast ? (
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1.5 text-slate-200 transition hover:text-primary-light"
                      >
                        {index === 0 && <Home size={13} className="text-primary-light" aria-hidden="true" />}
                        <span>{item.label}</span>
                      </Link>
                    ) : (
                      <span
                        aria-current={isLast ? "page" : undefined}
                        className="max-w-[220px] truncate font-bold text-white sm:max-w-xs"
                      >
                        {item.label}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>

            {badge && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-light/35 bg-primary/25 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-200 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-primary-light" aria-hidden="true" />
                {badge}
              </span>
            )}
          </div>

          {/* Main page title */}
          <h1 className="text-3xl font-black leading-[1.12] tracking-tight text-white drop-shadow-sm sm:text-4xl md:text-5xl">
            {title}
          </h1>

          {/* Optional subtitle */}
          {subtitle && (
            <p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-slate-200/95 sm:mt-4 sm:text-base sm:leading-7">
              {subtitle}
            </p>
          )}

          {/* Optional quick metadata pills */}
          {Array.isArray(meta) && meta.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {meta.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/55 px-3.5 py-2 text-xs font-semibold text-slate-100 backdrop-blur-md sm:text-sm"
                  >
                    {Icon && <Icon size={15} className="text-primary-light" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
        {children}
      </PageContainer>

      {/* Subtle bottom accent divider */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-primary via-primary-light/70 to-transparent"
      />
    </header>
  );
};

export default PageHeader;