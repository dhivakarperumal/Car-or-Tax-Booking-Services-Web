import { ArrowRight, CarFront, Check, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import Hero from "./Hero";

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
      <Hero />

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
