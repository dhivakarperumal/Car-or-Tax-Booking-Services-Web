import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CarFront,
  ChevronDown,
  Clock3,
  ExternalLink,
  Headset,
  LoaderCircle,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import toast from "react-hot-toast";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";

const topics = [
  "General Inquiry",
  "Booking Help",
  "Airport Transfer",
  "Corporate Fleet",
  "Feedback",
];

const contactChannels = [
  {
    title: "24/7 Booking Helpline",
    value: "+91 98765 43210",
    caption: "Call anytime for instant trip or pickup support",
    href: "tel:+919876543210",
    icon: Phone,
  },
  {
    title: "Email Support",
    value: "support@carbooking.com",
    caption: "Replies typically within 2 hours",
    href: "mailto:support@carbooking.com",
    icon: Mail,
  },
  {
    title: "WhatsApp Assistance",
    value: "Chat with DriveNow",
    caption: "Share your booking ID for fast live updates",
    href: "https://wa.me/919876543210",
    external: true,
    icon: FaWhatsapp,
  },
  {
    title: "Service Hub",
    value: "Chennai, Tamil Nadu, India",
    caption: "City taxis, airport pickups & outstation rentals",
    icon: MapPin,
  },
];

const mapHubs = [
  {
    label: "Central Chennai",
    address: "Anna Salai, Chennai, Tamil Nadu, India",
    query: "Anna Salai, Chennai, Tamil Nadu, India",
  },
  {
    label: "Chennai Airport",
    address: "Chennai International Airport, Meenambakkam, Chennai",
    query: "Chennai International Airport, Tamil Nadu, India",
  },
  {
    label: "OMR IT Corridor",
    address: "Old Mahabalipuram Road (OMR), Chennai, Tamil Nadu",
    query: "OMR IT Corridor, Chennai, Tamil Nadu, India",
  },
];

const faqs = [
  {
    question: "What documents do I need for a self-drive car rental?",
    answer:
      "You only need a valid driving licence and a government-issued photo ID. Upload your licence photos during booking and bring the original documents at pickup.",
  },
  {
    question: "Can I modify or cancel my reservation after booking?",
    answer:
      "Yes. Share your booking reference with our 24/7 helpline or send us a message using the form above and our team will help reschedule or adjust your pickup details.",
  },
  {
    question: "Do you offer airport pickup and chauffeur-driven rides?",
    answer:
      "Yes! Choose the 'With driver' option during booking or select Airport Transfer above to arrange punctual terminal pickups and experienced chauffeurs.",
  },
  {
    question: "How does payment work for car bookings?",
    answer:
      "Reservations confirm immediately and payment is collected securely at pickup, along with any applicable refundable security deposit shown in your price breakdown.",
  },
];

const initialForm = {
  name: "",
  email: "",
  phone: "",
  topic: "General Inquiry",
  bookingId: "",
  subject: "",
  message: "",
};

function ContactUs() {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [selectedHub, setSelectedHub] = useState(0);

  const activeHub = mapHubs[selectedHub] || mapHubs[0];
  const encodedQuery = encodeURIComponent(activeHub.query);
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodedQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
  const mapDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const { data } = await api.post("/contact", form);
      setSubmitted(true);
      setForm(initialForm);
      toast.success(data?.message || "Message sent! Our support team will reach out soon.");
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ||
        "We couldn't send your message right now. Please email support@carbooking.com or call +91 98765 43210.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass =
    "mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10";
  const labelClass = "block text-xs font-bold uppercase tracking-wider text-slate-500";

  return (
    <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageHeader
        title="Contact Us"
        badge="24/7 Ride & Rental Support"
        subtitle="Questions about bookings, airport transfers, chauffeur services, or fleet availability? Our support team is ready to help."
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "Contact Us" },
        ]}
        meta={[
          { label: "24/7 Support", icon: Clock3 },
          { label: "+91 98765 43210", icon: Phone },
          { label: "Chennai, India", icon: MapPin },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      />

      <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-9">
          {/* Left Column: Direct Support Info */}
          <aside className="flex flex-col justify-between overflow-hidden rounded-3xl border border-emerald-900/20 bg-gradient-to-br from-[#071612] via-[#0b221b] to-[#102925] p-6 text-white shadow-xl shadow-slate-950/15 sm:p-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary-light/30 bg-primary/20 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-widest text-emerald-200">
                <Headset size={14} className="text-primary-light" aria-hidden="true" />
                Always Here For Your Ride
              </span>
              <h2 className="mt-4 text-2xl font-black tracking-tight text-white sm:text-3xl">
                Get in touch with DriveNow
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Need immediate pickup assistance, custom corporate travel plans, or help with a reservation? Reach us directly through any channel below.
              </p>

              <div className="mt-7 space-y-3.5">
                {contactChannels.map(({ title, value, caption, href, external, icon: Icon }) => {
                  const content = (
                    <div className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-primary-light/40 hover:bg-white/[0.08]">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary-light transition group-hover:bg-primary group-hover:text-white">
                        <Icon size={20} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {title}
                        </p>
                        <p className="mt-0.5 truncate text-sm font-extrabold text-white sm:text-base">
                          {value}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-300/80">{caption}</p>
                      </div>
                    </div>
                  );

                  if (!href) return <div key={title}>{content}</div>;
                  return (
                    <a
                      key={title}
                      href={href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noreferrer" : undefined}
                      className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light"
                    >
                      {content}
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                <ShieldCheck size={18} className="text-primary-light" aria-hidden="true" />
                Quick actions
              </div>
              <p className="mt-1.5 text-xs leading-5 text-slate-300">
                Ready to reserve a car or check an existing trip saved on this device?
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-primary-light"
                >
                  <CarFront size={15} aria-hidden="true" />
                  Book a Ride
                </Link>
                <Link
                  to="/my-bookings"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  My Bookings
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Right Column: Contact Form */}
          <section
            aria-labelledby="contact-form-heading"
            className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8 lg:p-10"
          >
            {submitted ? (
              <div className="flex h-full min-h-[420px] flex-col items-center justify-center py-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-light text-primary">
                  <BadgeCheck size={34} aria-hidden="true" />
                </div>
                <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.2em] text-primary">
                  Message Received
                </p>
                <h2 className="mt-2 text-2xl font-black text-[#101b36] sm:text-3xl">
                  Thanks for reaching out!
                </h2>
                <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
                  Our support team has received your inquiry and will reply to your email shortly. For urgent pickup updates, call{" "}
                  <a href="tel:+919876543210" className="font-bold text-primary hover:underline">
                    +91 98765 43210
                  </a>.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-primary/20 transition hover:bg-primary-dark"
                  >
                    Send another message
                  </button>
                  <Link
                    to="/"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Back to home
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
                      <MessageSquareText size={14} aria-hidden="true" />
                      Send us a message
                    </p>
                    <h2
                      id="contact-form-heading"
                      className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
                    >
                      How can we help you?
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Fill in your details below and we’ll respond as quickly as possible.
                    </p>
                  </div>
                </div>

                {/* Inquiry Topic Pills */}
                <div className="mt-6">
                  <p className={labelClass}>Topic</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {topics.map((item) => {
                      const active = form.topic === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => updateField("topic", item)}
                          aria-pressed={active}
                          className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                            active
                              ? "bg-primary text-white shadow-sm shadow-primary/25"
                              : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/40 hover:bg-green-light/50 hover:text-primary-dark"
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                    >
                      {error}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>
                      Full Name <span className="text-rose-500">*</span>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        placeholder="Your full name"
                        value={form.name}
                        onChange={(event) => updateField("name", event.target.value)}
                        className={fieldClass}
                      />
                    </label>
                    <label className={labelClass}>
                      Email Address <span className="text-rose-500">*</span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={(event) => updateField("email", event.target.value)}
                        className={fieldClass}
                      />
                    </label>
                    <label className={labelClass}>
                      Phone Number
                      <input
                        type="tel"
                        autoComplete="tel"
                        placeholder="+91 98765 43210"
                        value={form.phone}
                        onChange={(event) => updateField("phone", event.target.value)}
                        className={fieldClass}
                      />
                    </label>
                    <label className={labelClass}>
                      Booking ID (Optional)
                      <input
                        type="text"
                        placeholder="e.g. BK-1024"
                        value={form.bookingId}
                        onChange={(event) => updateField("bookingId", event.target.value)}
                        className={fieldClass}
                      />
                    </label>
                  </div>

                  <label className={labelClass}>
                    Subject <span className="text-rose-500">*</span>
                    <input
                      type="text"
                      required
                      placeholder="Brief summary of your request"
                      value={form.subject}
                      onChange={(event) => updateField("subject", event.target.value)}
                      className={fieldClass}
                    />
                  </label>

                  <label className={labelClass}>
                    Message <span className="text-rose-500">*</span>
                    <textarea
                      required
                      rows={4}
                      minLength={10}
                      maxLength={3000}
                      placeholder="Tell us about your trip dates, vehicle preference, or question…"
                      value={form.message}
                      onChange={(event) => updateField("message", event.target.value)}
                      className={`${fieldClass} min-h-[120px] resize-y`}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-primary/25 transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                        Sending message…
                      </>
                    ) : (
                      <>
                        <Send size={17} aria-hidden="true" />
                        Send Message
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        {/* Google Map Section */}
        <section
          aria-labelledby="contact-map-heading"
          className="mt-12 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5"
        >
          <div className="flex flex-col gap-4 border-b border-slate-100 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
                <MapPin size={14} aria-hidden="true" />
                Pickup & Service Locations
              </p>
              <h2
                id="contact-map-heading"
                className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
              >
                Find us on Google Maps
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{activeHub.address}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {mapHubs.map((hub, index) => (
                <button
                  key={hub.label}
                  type="button"
                  onClick={() => setSelectedHub(index)}
                  aria-pressed={selectedHub === index}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedHub === index
                      ? "bg-green-light text-primary-dark ring-1 ring-primary/30"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/30 hover:text-primary"
                  }`}
                >
                  {hub.label}
                </button>
              ))}
              <a
                href={mapDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark"
              >
                Get Directions
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="relative h-[320px] w-full bg-slate-100 sm:h-[380px] lg:h-[430px]">
            <iframe
              key={activeHub.label}
              title={`DriveNow map - ${activeHub.label}`}
              src={mapEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-full w-full border-0"
              allowFullScreen
            />
          </div>
        </section>

        {/* FAQ Section */}
        <section
          aria-labelledby="contact-faq-heading"
          className="mt-12 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 lg:p-10"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
              Quick Answers
            </p>
            <h2
              id="contact-faq-heading"
              className="mt-2 text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl"
            >
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Helpful details before you book or contact our support desk.
            </p>
          </div>

          <div className="mt-6 divide-y divide-slate-100">
            {faqs.map((item, index) => {
              const isOpen = openFaq === index;
              return (
                <div key={item.question} className="py-4 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-1 text-left"
                  >
                    <span className="text-sm font-extrabold text-[#101b36] sm:text-base">
                      {item.question}
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={`shrink-0 text-primary transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 pr-8 text-sm leading-6 text-slate-600">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </PageContainer>
    </main>
  );
}

export default ContactUs;
