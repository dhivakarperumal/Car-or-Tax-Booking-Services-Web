import { useState } from "react";
import { CarFront } from "lucide-react";

const Loader = () => {
  const [logoError, setLogoError] = useState(false);

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen overflow-hidden bg-gradient-to-br from-[#071210] via-[#0a1b16] to-[#050c0a] text-white px-4">
      {/* Ambient Emerald Glow Orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 left-1/3 w-96 h-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 rounded-full bg-primary-light/15 blur-[110px]" />
      </div>

      {/* Frosted Glass Center Card */}
      <div className="relative flex flex-col items-center rounded-3xl bg-white/[0.04] backdrop-blur-2xl border border-white/10 px-10 py-10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        {/* Orbital Spinner + Logo Badge */}
        <div className="relative flex items-center justify-center w-28 h-28">
          <div className="absolute inset-0 rounded-full border-2 border-white/10 border-t-primary-light border-r-primary animate-spin" />
          <div
            className="absolute inset-2.5 rounded-full border border-primary-light/25 border-b-primary-light animate-spin"
            style={{ animationDirection: "reverse", animationDuration: "1.6s" }}
          />

          <div className="relative w-14 h-14 rounded-2xl bg-[#071510] border border-primary-light/45 shadow-[0_0_24px_rgba(42,219,121,0.3)] flex items-center justify-center overflow-hidden">
            {logoError ? (
              <CarFront className="w-7 h-7 text-primary-light" />
            ) : (
              <img
                src="/images/tab.png"
                alt="DriveNow Logo"
                className="w-full h-full object-cover object-center scale-[1.16]"
                onError={() => setLogoError(true)}
              />
            )}
          </div>
        </div>

        {/* Brand Title */}
        <div className="mt-7 text-center">
          <h1 className="text-3xl sm:text-4xl font-black italic tracking-tight text-white">
            Drive<span className="text-primary-light">Now</span>
          </h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-white/55 mt-2">
            Preparing your journey...
          </p>
        </div>

        {/* Emerald Shimmer Progress Bar */}
        <div className="mt-6 w-52 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-primary via-primary-light to-primary animate-loader-shimmer" />
        </div>
      </div>

      {/* Bottom Status Dots */}
      <div className="mt-8 flex items-center gap-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-2 h-2 rounded-full bg-primary-light/70 animate-bounce"
            style={{ animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </div>
    </div>
  );
};

export default Loader;
