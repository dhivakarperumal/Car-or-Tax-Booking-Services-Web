import { Headphones, ShieldCheck, Tag } from "lucide-react";

function AuthHero() {
  return (
    <section className="relative h-[250px] shrink-0 overflow-hidden bg-dark sm:h-[290px] lg:h-screen lg:w-[64%]">
      <img
        src="/images/loginbanner.png"
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-[18%_center] lg:object-[18%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-dark/75 via-dark/35 to-dark/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-dark/70 via-transparent to-dark/25" />

      <div className="absolute left-5 top-5 flex items-center gap-4 sm:left-8 sm:top-7 lg:left-10 lg:top-8">
        <div className="h-14 w-14 overflow-hidden rounded-full border-2 border-primary-light bg-dark shadow-lg shadow-primary/30 sm:h-[76px] sm:w-[76px]">
          <img src="/images/logo.png" alt="" className="h-full w-full object-cover object-left" />
        </div>
        <div className="leading-tight">
          <p className="text-2xl font-black italic tracking-tight text-white sm:text-4xl">
            Drive<span className="text-primary-light">Now</span>
          </p>
          <p className="mt-1 text-[10px] font-medium tracking-[0.16em] text-white/85 sm:text-sm">
            CAR BOOKING PLATFORM
          </p>
        </div>
      </div>

      <div className="absolute bottom-7 left-6 right-5 text-white sm:bottom-9 sm:left-8 lg:bottom-[15%] lg:left-[10%] lg:right-[8%]">
        <h1 className="max-w-3xl text-3xl font-extrabold italic leading-[1.05] tracking-tight sm:text-4xl lg:text-5xl xl:text-6xl">
          Drive Your <span className="text-primary-light">Dream</span>
          <br />
          <span className="text-primary-light">Anywhere,</span> Anytime
        </h1>
        <p className="mt-3 text-sm font-semibold text-white/90 sm:text-base lg:mt-5 lg:text-xl">
          Rent <span className="px-1 text-primary-light">•</span> Book{" "}
          <span className="px-1 text-primary-light">•</span> Travel with Confidence
        </p>

        <div className="mt-4 hidden items-center gap-5 text-sm font-semibold text-white/90 sm:flex lg:mt-7 lg:gap-7">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary-light" />
            Safe &amp; Secure
          </span>
          <span className="h-7 w-px bg-white/50" />
          <span className="flex items-center gap-2">
            <Headphones className="h-5 w-5 text-primary-light" />
            24/7 Support
          </span>
          <span className="h-7 w-px bg-white/50" />
          <span className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-primary-light" />
            Best Prices
          </span>
        </div>
        <p className="mt-4 hidden text-xl font-semibold italic text-white sm:block lg:mt-9 lg:text-3xl">
          Explore <span className="font-bold text-primary-light">More...</span>
        </p>
      </div>
    </section>
  );
}

export default AuthHero;
