import { useEffect, useState } from "react";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api";
import Hero from "./Hero";
import HomeVehicleShowcase from "./HomeVehicleShowcase";
import HomeCategoriesSection from "./HomeCategoriesSection";
import HomeVideoSection from "./HomeVideoSection";
import OfferBanner from "./OfferBanner";
import PopularDestinations from "./PopularDestinations";
import ServicesSection from "./ServicesSection";
import HowItWorksSection from "./HowItWorksSection";
import CustomerReviews from "../Reviews/CustomerReviews";

const benefits = [
  "Cars for everyday trips and special journeys",
  "Flexible ride and rental options",
  "Simple booking support when you need it",
];

const Home = () => {
  const [offerBanners, setOfferBanners] = useState([]);
  const [bannersLoading, setBannersLoading] = useState(true);

  useEffect(() => {
    let active = true;

    api.get("/banners", { params: { type: "offer" } })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The banner API returned an invalid response.");
        }
        if (active) {
          setOfferBanners(data.filter((banner) => banner?.active && banner.type === "offer" && banner.image));
        }
      })
      .catch((error) => {
        console.error("Could not load homepage offer banners:", error);
      })
      .finally(() => {
        if (active) setBannersLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="bg-background text-heading">
      <Hero />
      <HomeCategoriesSection />
      <HomeVehicleShowcase offerBanners={offerBanners} bannersLoading={bannersLoading} />
      <PopularDestinations />
      <HowItWorksSection />
      <ServicesSection />
      <OfferBanner
        banners={offerBanners.slice(2)}
        loading={bannersLoading}
        sectionLabel="More DriveNow offers"
        className="bg-[#F8FAF9] pb-14 pt-2 sm:pb-16 sm:pt-4"
      />
      <CustomerReviews />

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

      <HomeVideoSection />
    </main>
  );
};

export default Home;
