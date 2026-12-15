import { useEffect, useState } from "react";
import api from "../../api";
import BudgetCars from "../Vehicles/BudgetCars";
import LuxuryCars from "../Vehicles/LuxuryCars";
import PopularCars from "../Vehicles/PopularCars";
import OfferBanner from "./OfferBanner";

function HomeVehicleShowcase({ offerBanners = [], bannersLoading = false }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/vehicles/public")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("The vehicle API returned an invalid response.");
        const uniqueVehicles = new Map(data.filter((vehicle) => vehicle?.id).map((vehicle) => [String(vehicle.id), vehicle]));
        if (active) setVehicles([...uniqueVehicles.values()]);
      })
      .catch((requestError) => {
        console.error("Could not load vehicle sections:", requestError);
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <>
      <PopularCars vehicles={vehicles} loading={loading} error={error} />
      <OfferBanner
        banners={offerBanners.slice(0, 1)}
        loading={bannersLoading}
        fallbackWhenEmpty
        sectionLabel="Featured rental offer"
        className="bg-gradient-to-b from-white to-slate-50 py-6 sm:py-10"
      />
      <LuxuryCars vehicles={vehicles} loading={loading} error={error} />
      <OfferBanner
        banners={offerBanners.slice(1, 2)}
        loading={bannersLoading}
        sectionLabel="Luxury and value rental offer"
        className="bg-gradient-to-b from-slate-50 to-white py-6 sm:py-10"
      />
      <BudgetCars vehicles={vehicles} loading={loading} error={error} />
    </>
  );
}

export default HomeVehicleShowcase;
