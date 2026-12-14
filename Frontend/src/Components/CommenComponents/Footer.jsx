import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import {
  FaApple,
  FaFacebookF,
  FaGooglePlay,
  FaInstagram,
  FaLinkedinIn,
  FaTwitter,
  FaYoutube,
} from "react-icons/fa";
import PageContainer from "./PageContainer";

const quickLinks = [
  { label: "Home", to: "/" },
  { label: "About Us", to: "/about" },
  { label: "Our Cars", to: "/shop" },
  { label: "Offers", to: "/offers" },
];

const supportLinks = [
  { label: "FAQ", to: "/faq" },
  { label: "Terms & Conditions", to: "/terms" },
  { label: "Privacy Policy", to: "/privacy-policy" },
  { label: "Contact Us", to: "/contactus" },
];

const copyrightYear = new Date().getFullYear();

const AppBadge = ({ store, icon: Icon }) => (
  <div
    aria-label={`${store} app coming soon`}
    className="flex min-h-10 items-center gap-2.5 rounded-md border border-white/35 bg-black/30 px-3 py-1.5 text-white"
  >
    <Icon size={20} aria-hidden="true" />
    <span className="leading-tight">
      <span className="block text-[8px] uppercase tracking-wide text-white/70">Coming soon</span>
      <span className="block text-xs font-semibold">{store}</span>
    </span>
  </div>
);

function Footer() {
  return (
    <footer className="mt-16 bg-[#0b1117] text-white">
      <PageContainer>
        <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-x-7 gap-y-9 py-9 sm:grid-cols-3 lg:grid-cols-[1.55fr_0.8fr_1.15fr_1.2fr_0.95fr] lg:gap-8 lg:py-10">
          <div className="col-span-2 sm:col-span-1 lg:border-r lg:border-white/10 lg:pr-6">
            <Link to="/" aria-label="DriveNow home" className="inline-flex">
              <img
                src="/images/logo.png"
                alt="DriveNow"
                className="h-10 w-auto max-w-[170px] object-contain object-left"
              />
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/75">
              Your one-stop destination for premium car rentals. Travel smarter, go further!
            </p>
            <div aria-hidden="true" className="mt-4 flex items-center gap-4 text-white/85">
              <FaFacebookF size={15} />
              <FaTwitter size={16} />
              <FaInstagram size={16} />
              <FaYoutube size={17} />
              <FaLinkedinIn size={16} />
            </div>
          </div>

          <nav aria-label="Quick links">
            <h2 className="mb-3 text-sm font-bold">Quick Links</h2>
            <ul className="space-y-1.5 text-xs text-white/75">
              {quickLinks.map(({ label, to }) => (
                <li key={label}>
                  <Link to={to} className="transition-colors hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Support" className="lg:border-r lg:border-white/10 lg:pr-6">
            <h2 className="mb-3 text-sm font-bold">Support</h2>
            <ul className="space-y-1.5 text-xs text-white/75">
              {supportLinks.map(({ label, to }) => (
                <li key={label}>
                  <Link to={to} className="transition-colors hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="mb-3 text-sm font-bold">Contact Us</h2>
            <address className="space-y-2.5 text-xs not-italic text-white/80">
              <a href="tel:+919876543210" className="flex items-center gap-2 hover:text-white">
                <Phone size={15} aria-hidden="true" />
                +91 98765 43210
              </a>
              <a href="mailto:support@carbooking.com" className="flex items-center gap-2 hover:text-white">
                <Mail size={15} aria-hidden="true" />
                support@carbooking.com
              </a>
              <p className="flex items-center gap-2">
                <MapPin size={15} aria-hidden="true" />
                Chennai, India
              </p>
            </address>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-bold">Download Our App</h2>
            <div className="flex flex-col items-start gap-2">
              <AppBadge store="Google Play" icon={FaGooglePlay} />
              <AppBadge store="App Store" icon={FaApple} />
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 border-t border-white/20 py-4 text-[11px] text-white/75 sm:flex-row sm:items-center sm:justify-between">
          <p>© {copyrightYear} DriveNow. All Rights Reserved.</p>
          <div className="flex items-center gap-2">
            <Link to="/privacy-policy" className="transition-colors hover:text-white">Privacy Policy</Link>
            <span aria-hidden="true">|</span>
            <Link to="/terms" className="transition-colors hover:text-white">Terms &amp; Conditions</Link>
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}

export default Footer;
