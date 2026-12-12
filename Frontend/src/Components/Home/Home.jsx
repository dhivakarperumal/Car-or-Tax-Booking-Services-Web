import { ArrowRight, CarFront, Check, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const services = [
  {
    title: "Taxi rides",
    description: "Get where you need to go with convenient city and airport rides.",
    icon: MapPin,
  },
  {
    title: "Self-drive rentals",
    description: "Choose a car for your own plans, from quick trips to weekend escapes.",
    icon: CarFront,
  },
  {
    title: "Chauffeur-driven cars",
    description: "Travel comfortably with a professional driver for your journey.",
    icon: ShieldCheck,
  },
];

const benefits = [
  "Cars for everyday trips and special journeys",
  "Flexible ride and rental options",
  "Simple booking support when you need it",
];

const Home = () => {
  return (
    <main className="bg-background text-heading">
      <section className="relative overflow-hidden bg-dark text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/25 via-dark to-dark" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-2 lg:py-28">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary-light">
              <CarFront size={17} />
              Taxi rides and car rentals, all in one place
            </p>
            <h1 className="max-w-2xl text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Your next journey
              <span className="block text-primary-light">starts with the right car.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
              Book a taxi for the ride ahead or rent a car for the freedom to explore.
              Choose the way you travel and get moving with confidence.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-bold text-white transition hover:bg-primary-light"
              >
                Get started <ArrowRight size={18} />
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-white/20 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="relative mx-auto flex aspect-[4/3] w-full max-w-xl items-center justify-center rounded-[2rem] border border-white/10 bg-gradient-to-br from-dark-secondary to-dark p-8 shadow-2xl shadow-black/30">
            <div className="absolute inset-4 rounded-[1.5rem] border border-dashed border-primary/30" />
            <div className="relative flex h-36 w-36 items-center justify-center rounded-full bg-primary text-white shadow-xl shadow-primary/20">
              <CarFront size={76} strokeWidth={1.4} />
            </div>
            <div className="absolute bottom-6 left-6 rounded-xl border border-white/10 bg-slate-950/80 px-4 py-3 backdrop-blur">
              <p className="text-sm font-bold">Ride or rent</p>
              <p className="mt-1 text-xs text-slate-400">Choose what works for you</p>
            </div>
            <div className="absolute right-6 top-6 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-bold text-slate-900">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Your journey, your choice
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Travel your way</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">One place for every kind of trip</h2>
          <p className="mt-4 leading-7 text-slate-600">
            Whether you need a quick pickup or a car for the whole weekend, choose a service that fits your plans.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {services.map(({ title, description, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-section bg-white p-7 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-light text-primary-dark">
                <Icon size={24} />
              </div>
              <h3 className="mt-5 text-xl font-bold">{title}</h3>
              <p className="mt-3 leading-7 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 sm:px-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Made for the road</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight">A smoother way to plan your travel</h2>
          </div>
          <ul className="space-y-4">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-start gap-3 text-slate-700">
                <Check className="mt-0.5 shrink-0 text-primary" size={20} />
                <span>{benefit}</span>
              </li>
            ))}
            <li className="flex items-start gap-3 text-slate-700">
              <Clock3 className="mt-0.5 shrink-0 text-primary-light" size={20} />
              <span>Pick a ride or rental option that matches your schedule.</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 text-center sm:px-10">
        <h2 className="text-3xl font-black tracking-tight">Ready to plan your next trip?</h2>
        <p className="mx-auto mt-3 max-w-xl leading-7 text-slate-600">
          Create an account to get started with taxi rides and car rentals.
        </p>
        <Link
          to="/register"
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary-dark px-6 py-3.5 font-bold text-white transition hover:bg-dark"
        >
          Create your account <ArrowRight size={18} />
        </Link>
      </section>
    </main>
  );
};

export default Home;
