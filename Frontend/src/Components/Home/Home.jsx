import { useEffect, useState } from "react";
import api from "../../api";
import Hero from "./Hero";
import HomeVehicleShowcase from "./HomeVehicleShowcase";
import HomeCategoriesSection from "./HomeCategoriesSection";
import RentalExperiencesSection from "./RentalExperiencesSection";
import HomeVideoSection from "./HomeVideoSection";
import OfferBanner from "./OfferBanner";
import PopularDestinations from "./PopularDestinations";
import WhyChooseUsSection from "./WhyChooseUsSection";
import ServicesSection from "./ServicesSection";
import MeetOurDriversSection from "./MeetOurDriversSection";
import HowItWorksSection from "./HowItWorksSection";
import CustomerReviews from "../Reviews/CustomerReviews";
import FaqSection from "./FaqSection";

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
      <RentalExperiencesSection />
      <OfferBanner
        banners={offerBanners.slice(0, 2)}
        loading={bannersLoading}
        fallbackWhenEmpty
        layout="grid"
        sectionLabel="Featured rental offers"
        className="bg-white py-6 sm:py-10"
      />
      <HomeVehicleShowcase offerBanners={offerBanners.slice(2)} bannersLoading={bannersLoading} />
      <PopularDestinations />
      <WhyChooseUsSection />
      <HowItWorksSection />
      <ServicesSection />
      <MeetOurDriversSection />
      <OfferBanner
        banners={offerBanners.slice(3)}
        loading={bannersLoading}
        sectionLabel="More DriveNow offers"
        className="bg-[#F8FAF9] pb-14 pt-2 sm:pb-16 sm:pt-4"
      />
      <CustomerReviews />
      <FaqSection />

      <HomeVideoSection />
    </main>
  );
};

export default Home;
