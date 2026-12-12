import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Phone,
  MapPin,
  Home,
  Info,
  CarFront,
  PhoneCall,
  KeyRound,
  Truck
} from "lucide-react";
import { FaFacebook, FaInstagram, FaWhatsapp } from "react-icons/fa";
import PageContainer from "./PageContainer";

const Footer = () => {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (event) => {
    event.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer className="mt-20 bg-dark text-white">
      <PageContainer>
        <div className="grid grid-cols-1 gap-10 py-12 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <Link to="/" className="mb-4 flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="Car and taxi booking"
                className="h-12 w-auto max-w-[150px] object-contain"
              />
            </Link>
            <p className="text-sm leading-relaxed opacity-90">
              Book taxi rides for everyday trips or rent a car for the freedom to travel on your own schedule.
            </p>
          </div>

          <div>
            <h2 className="relative mb-4 inline-block border-b border-white/30 pb-2 text-xl font-semibold after:absolute after:-bottom-px after:left-0 after:h-0.5 after:w-1/2 after:bg-primary-light">Quick Links</h2>
            <ul className="space-y-3 text-sm">
              <li>
                <Link to="/" className="flex items-center gap-2 transition hover:translate-x-1">
                  <Home size={16} />
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="flex items-center gap-2 transition hover:translate-x-1">
                  <Info size={16} />
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/shop" className="flex items-center gap-2 transition hover:translate-x-1">
                  <CarFront size={16} />
                  Rides &amp; Rentals
                </Link>
              </li>
              <li>
                <Link to="/contactus" className="flex items-center gap-2 transition hover:translate-x-1">
                  <PhoneCall size={16} />
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="relative mb-4 inline-block border-b border-white/30 pb-2 text-xl font-semibold after:absolute after:-bottom-px after:left-0 after:h-0.5 after:w-1/2 after:bg-primary-light">Categories</h2>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2 transition hover:translate-x-1">
                <CarFront size={16} />
                Self-Drive Cars
              </li>
              <li className="flex items-center gap-2 transition hover:translate-x-1">
                <MapPin size={16} />
                City &amp; Airport Taxis
              </li>
              <li className="flex items-center gap-2 transition hover:translate-x-1">
                <KeyRound size={16} />
                Chauffeur-Driven Cars
              </li>
              <li className="flex items-center gap-2 transition hover:translate-x-1">
                <Truck size={16} />
                Flexible Pickup Options
              </li>
            </ul>
          </div>

          <div>
            <h2 className="relative mb-4 inline-block border-b border-white/30 pb-2 text-xl font-semibold after:absolute after:-bottom-px after:left-0 after:h-0.5 after:w-1/2 after:bg-primary-light">Contact Us</h2>
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <Phone size={16} />
                +91 98765 43210
              </p>
              <p className="flex items-center gap-2">
                <Mail size={16} />
                support@carbooking.com
              </p>
              <p className="flex items-center gap-2">
                <MapPin size={16} />
                Chennai, India
              </p>
            </div>
            <div className="mt-5 flex gap-4">
              <FaFacebook className="h-5 w-5 shrink-0 cursor-pointer transition duration-300 hover:scale-110" />
              <FaInstagram className="h-5 w-5 shrink-0 cursor-pointer transition duration-300 hover:scale-110" />
              <a
                href="https://wa.me/919876543210"
                target="_blank"
                rel="noreferrer"
                aria-label="Chat with us on WhatsApp"
                title="WhatsApp"
                className="h-5 w-5 shrink-0 transition duration-300 hover:scale-110"
              >
                <FaWhatsapp className="h-5 w-5" />
              </a>
              <Mail className="h-5 w-5 shrink-0 cursor-pointer transition duration-300 hover:scale-110" />
            </div>
          </div>

          <div>
            <h2 className="relative mb-4 inline-block border-b border-white/30 pb-2 text-xl font-semibold after:absolute after:-bottom-px after:left-0 after:h-0.5 after:w-1/2 after:bg-primary-light">Stay Connected</h2>
            <p className="mb-4 text-sm leading-relaxed opacity-90">
              Get travel updates, rental offers, and useful tips for your next journey.
            </p>
            <form onSubmit={handleSubscribe} className="flex items-stretch gap-2">
              <label htmlFor="footer-subscription-email" className="sr-only">Email address</label>
              <input
                id="footer-subscription-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setSubscribed(false);
                }}
                placeholder="Your email address"
                required
                className="min-w-0 flex-1 rounded-lg border border-white/30 bg-white/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/60 focus:border-white"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-light"
              >
                Subscribe
              </button>
            </form>
            {subscribed && <p className="mt-2 text-xs text-green-soft">Thanks for subscribing!</p>}
          </div>
        </div>

        <div className="border-t border-white/30 py-4 text-center text-sm">
          © {new Date().getFullYear()} Car &amp; Taxi Booking. All Rights Reserved.
        </div>
      </PageContainer>
    </footer>
  );
};

export default Footer;
