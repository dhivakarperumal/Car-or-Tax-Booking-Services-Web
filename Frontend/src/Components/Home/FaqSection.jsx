import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Headset, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";
import FaqAccordionItem from "./FaqAccordionItem";

const faqItems = [
  {
    question: "How can I book a car?",
    answer:
      "Select your pickup location, trip dates, and preferred vehicle from our Cars & Rides or Booking page. Review the transparent price breakdown, upload your driving licence details, and confirm your booking in just a few clicks.",
  },
  {
    question: "What documents are required to rent a car?",
    answer:
      "For self-drive rentals, you need a valid original driving licence and a government-issued photo ID (such as Aadhaar, Passport, or PAN). Upload clear photos of your licence during checkout and carry the originals at vehicle pickup.",
  },
  {
    question: "Can I cancel my car booking?",
    answer:
      "Yes, you can request a cancellation or reschedule ahead of your pickup time by contacting our 24/7 support desk with your Booking ID. Applicable cancellation terms for each vehicle are shown clearly before confirmation.",
  },
  {
    question: "Are there any hidden charges?",
    answer:
      "No. All daily rental rates, optional driver or insurance add-ons, GST, included daily kilometers, and any refundable security deposit are displayed transparently upfront before you confirm your trip.",
  },
  {
    question: "Can I extend my rental period?",
    answer:
      "Yes, subject to vehicle availability. Simply contact our support team via phone, email, or WhatsApp before your scheduled return time so we can check availability and extend your reservation smoothly.",
  },
  {
    question: "Is fuel included in the rental price?",
    answer:
      "For self-drive rentals, fuel is not included—vehicles are handed over with an agreed fuel level and should be returned at the same level. For chauffeur-driven or point-to-point taxi packages, fuel terms are clearly noted at booking.",
  },
  {
    question: "Do you provide doorstep delivery?",
    answer:
      "Yes, doorstep pickup and delivery are available on eligible vehicles across supported city zones and airport hubs. You can check delivery availability on each vehicle's Pickup & Hours tab or specify your address during booking.",
  },
  {
    question: "What happens if the car breaks down?",
    answer:
      "Every vehicle is inspected before handover, and 24/7 roadside assistance is included with every trip. In the rare event of a mechanical issue, call our helpline immediately for priority support or a replacement vehicle.",
  },
  {
    question: "Can I choose a specific car model?",
    answer:
      "Yes! Browse our fleet by category, fuel type, or brand, view the exact vehicle specifications and photos on its detail page, and reserve that specific model directly.",
  },
  {
    question: "How can I contact customer support?",
    answer:
      "Our support desk is open 24/7. You can call +91 98765 43210, email support@carbooking.com, message us on WhatsApp, or send an inquiry anytime through our Contact Us page.",
  },
];

function FaqSection() {
  const [activeIndex, setActiveIndex] = useState(0);

  const handleToggle = (index) => {
    setActiveIndex((current) => (current === index ? -1 : index));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="relative overflow-hidden border-t border-[#E2E8E5] bg-[#F8FAF9] py-16 sm:py-20 lg:py-24"
    >
      {/* Subtle decorative gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-12 h-80 w-80 rounded-full bg-[#0F766E]/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 h-80 w-80 rounded-full bg-[#D4A017]/[0.07] blur-3xl"
      />

      <PageContainer className="relative">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E2E8E5] bg-[#FFFFFF] px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#004D40] shadow-xs">
            <HelpCircle size={14} className="text-[#D4A017]" aria-hidden="true" />
            GOT QUESTIONS?
          </p>
          <h2
            id="faq-heading"
            className="mt-4 text-3xl font-black tracking-tight text-[#004D40] sm:text-4xl lg:text-5xl"
          >
            Frequently Asked Questions
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#64748B] sm:text-base">
            Find answers to common questions about our car rental services. We&apos;re here to make your booking experience simple and hassle-free.
          </p>
        </div>

        {/* Left Automotive Visual + Right FAQ Accordion */}
        <div className="mt-12 grid items-start gap-8 lg:mt-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
          {/* Left Sticky Automotive Card */}
          <aside className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-3xl border border-[#E2E8E5] bg-[#FFFFFF] shadow-[0_20px_50px_rgba(0,77,64,0.08)]">
              <div className="relative aspect-[4/3] overflow-hidden bg-[#004D40]">
                <img
                  src="/images/loginbanner.png"
                  alt="DriveNow luxury rental car"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#004D40]/90 via-[#004D40]/20 to-transparent"
                />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#004D40]/75 px-4 py-3 text-white backdrop-blur-md">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D4A017]/20 text-[#D4A017]">
                      <ShieldCheck size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-white">Verified Fleet &amp; Clear Terms</p>
                      <p className="text-[11px] text-emerald-100/80">Transparent pricing on every ride</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#0F766E]">
                  <Sparkles size={14} className="text-[#D4A017]" aria-hidden="true" />
                  Smooth Booking Promise
                </p>
                <h3 className="mt-2 text-xl font-black text-[#004D40]">
                  Everything clear before you drive
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#64748B]">
                  From licence verification to doorstep pickup and 24/7 roadside help, every reservation is backed by responsive customer care.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5">
                    <p className="text-lg font-black text-[#004D40]">24/7</p>
                    <p className="text-xs font-semibold text-[#64748B]">Helpline &amp; Roadside</p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5">
                    <p className="text-lg font-black text-[#008577]">Zero</p>
                    <p className="text-xs font-semibold text-[#64748B]">Hidden Charges</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Accordion List */}
          <div className="space-y-3.5">
            {faqItems.map((item, index) => (
              <FaqAccordionItem
                key={item.question}
                item={item}
                index={index}
                isOpen={activeIndex === index}
                onToggle={() => handleToggle(index)}
              />
            ))}
          </div>
        </div>

        {/* Bottom Contact Support CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#E2E8E5] bg-[#FFFFFF] p-6 shadow-[0_14px_38px_rgba(0,77,64,0.06)] sm:flex-row sm:items-center sm:p-8 lg:mt-14">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#004D40] text-white shadow-md shadow-[#004D40]/20">
              <Headset size={22} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xl font-black text-[#004D40] sm:text-2xl">
                Still Have Questions?
              </h3>
              <p className="mt-1 text-sm text-[#64748B] sm:text-base">
                Our support team is ready to help you.
              </p>
            </div>
          </div>

          <Link
            to="/contactus"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#004D40] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#004D40]/20 transition hover:-translate-y-0.5 hover:bg-[#008577] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
          >
            <span>Contact Support</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </PageContainer>
    </section>
  );
}

export default FaqSection;
