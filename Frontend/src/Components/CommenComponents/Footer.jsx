import { Link } from "react-router-dom";
import { ArrowRight, Clock3, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import {
  FaApple,
  FaFacebookF,
  FaGooglePlay,
  FaInstagram,
  FaLinkedinIn,
  FaWhatsapp,
  FaYoutube,
} from "react-icons/fa";
import PageContainer from "./PageContainer";

const exploreLinks = [
  { label: "Home", to: "/" },
  { label: "Cars & Rides", to: "/shop" },
  { label: "About Us", to: "/about" },
  { label: "Rental Offers", to: "/rental-offers" },
  { label: "Book a Ride", to: "/booking" },
  { label: "My Bookings", to: "/my-bookings" },
  { label: "Customer Reviews", to: "/reviews" },
  { label: "Contact Us", to: "/contactus" },
  { label: "Terms & Conditions", to: "/terms" },
];

const legalLinks = [
  { label: "Book a Ride", to: "/booking" },
  { label: "My Bookings", to: "/my-bookings" },
  { label: "Terms & Conditions", to: "/terms" },
  { label: "Sign In", to: "/login" },
];

const socialIcons = [
  { label: "Facebook", icon: FaFacebookF },
  { label: "Instagram", icon: FaInstagram },
  { label: "YouTube", icon: FaYoutube },
  { label: "LinkedIn", icon: FaLinkedinIn },
];

const contactItems = [
  {
    label: "+91 98765 43210",
    sublabel: "24/7 booking support",
    href: "tel:+919876543210",
    icon: Phone,
  },
  {
    label: "support@carbooking.com",
    sublabel: "Email response within 2 hrs",
    href: "mailto:support@carbooking.com",
    icon: Mail,
  },
  {
    label: "WhatsApp Support",
    sublabel: "Instant trip assistance",
    href: "https://wa.me/919876543210",
    external: true,
    icon: FaWhatsapp,
  },
  {
    label: "Chennai, India",
    sublabel: "City & outstation rides",
    icon: MapPin,
  },
];

const copyrightYear = new Date().getFullYear();

function AppBadge({ store, icon: Icon }) {
  return (
    <div
      aria-label={`${store} app coming soon`}
      className="group flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-white transition hover:border-primary/40 hover:bg-white/[0.07]"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-primary-light">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="leading-tight">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Mobile App
          </span>
          <span className="block text-sm font-bold text-white">{store}</span>
        </span>
      </div>
      <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-light">
        Soon
      </span>
    </div>
  );
}

function Footer() {
  return (
    <footer className="no-print relative overflow-hidden border-t border-emerald-500/20 bg-gradient-to-b from-[#071612] via-[#06110e] to-[#040a08] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 bottom-0 h-72 w-72 rounded-full bg-emerald-400/[0.06] blur-3xl"
      />

      <PageContainer className="relative">
        <div className="pt-10 sm:pt-12">
          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-5 backdrop-blur-sm sm:px-7 lg:flex-row lg:items-center">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary-light">
                <span className="h-1.5 w-1.5 rounded-full bg-primary-light" aria-hidden="true" />
                DriveNow Mobility
              </p>
              <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                Ready for your next ride or car rental?
              </h2>
              <p className="mt-1 text-sm text-slate-300/80">
                Reserve city taxis, airport transfers, and self-drive cars with transparent pricing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-primary/25 transition hover:-translate-y-0.5 hover:bg-primary-light"
              >
                Book a Ride <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/my-bookings"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-bold text-white transition hover:border-white/35 hover:bg-white/10"
              >
                My Bookings
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-10 py-11 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:py-12">
          <div className="lg:col-span-4 lg:pr-4">
            <Link
              to="/"
              aria-label="DriveNow home"
              className="inline-flex items-center rounded-2xl border border-white/10 bg-black px-3.5 py-2 shadow-lg shadow-black/40 transition hover:border-primary/40"
            >
              <img
                src="/images/logo.png"
                alt="DriveNow"
                className="h-12 w-auto object-contain"
              />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300/85">
              Your one-stop destination for reliable city taxis, airport pickups, and premium car rentals. Travel smarter, go further.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5" aria-hidden="true">
              {socialIcons.map(({ label, icon: Icon }) => (
                <span
                  key={label}
                  title={label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary-light"
                >
                  <Icon size={15} />
                </span>
              ))}
            </div>
          </div>

          <nav aria-label="Quick links" className="lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
              Quick Links
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {exploreLinks.map(({ label, to }) => (
                <li key={label}>
                  <Link
                    to={to}
                    className="inline-flex items-center gap-1.5 transition hover:translate-x-0.5 hover:text-white"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
              Contact Us
            </h2>
            <address className="mt-4 space-y-3 not-italic">
              {contactItems.map(({ label, sublabel, href, external, icon: Icon }) => {
                const content = (
                  <>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-primary-light transition group-hover:border-primary/40 group-hover:bg-primary/15">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-white">
                        {label}
                      </span>
                      <span className="block text-xs text-slate-400">{sublabel}</span>
                    </span>
                  </>
                );

                return href ? (
                  <a
                    key={label}
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noreferrer" : undefined}
                    className="group flex items-center gap-3 rounded-xl transition hover:text-white"
                  >
                    {content}
                  </a>
                ) : (
                  <div key={label} className="group flex items-center gap-3">
                    {content}
                  </div>
                );
              })}
            </address>
          </div>

          <div className="lg:col-span-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
              Download Our App
            </h2>
            <p className="mt-4 text-xs leading-5 text-slate-400">
              Track rides live, manage bookings, and unlock app-exclusive offers.
            </p>
            <div className="mt-3.5 space-y-2.5">
              <AppBadge store="Google Play" icon={FaGooglePlay} />
              <AppBadge store="App Store" icon={FaApple} />
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-primary-light" aria-hidden="true" />
                Verified Fleet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 size={14} className="text-primary-light" aria-hidden="true" />
                24/7 Dispatch
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 py-5 pr-14 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:pr-16">
          <p>© {copyrightYear} DriveNow Car &amp; Taxi Booking. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {legalLinks.map(({ label, to }) => (
              <Link key={label} to={to} className="transition-colors hover:text-white">
                {label}
              </Link>
            ))}
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}

export default Footer;
