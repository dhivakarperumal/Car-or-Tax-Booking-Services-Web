import { useMemo, useState } from "react";
import PageContainer from "../CommenComponents/PageContainer";
import VehicleCarousel from "./VehicleCarousel";
import VehicleSectionHeader from "./VehicleSectionHeader";

const premiumBrands = ["audi", "bmw", "bentley", "jaguar", "land rover", "lexus", "mercedes", "porsche", "rolls-royce", "volvo"];

function isLuxuryVehicle(vehicle) {
  const category = `${vehicle.category || ""} ${vehicle.vehicle_type || ""}`.toLowerCase();
  const brand = String(vehicle.brand || "").toLowerCase();
  const name = `${vehicle.name || ""} ${vehicle.model || ""}`.toLowerCase();
  return category.includes("luxury") || category.includes("premium")
    || premiumBrands.some((premiumBrand) => brand.includes(premiumBrand))
    || /\bfortuner\b/.test(name)
    || Number(vehicle.price_per_day) >= 7000;
}

function LuxuryCars({ vehicles, loading, error }) {
  const [expanded, setExpanded] = useState(false);
  const luxuryVehicles = useMemo(() => {
    const unique = new Map(vehicles.map((vehicle) => [String(vehicle.id), vehicle]));
    return [...unique.values()].filter(isLuxuryVehicle);
  }, [vehicles]);

  return (
    <section id="luxury-cars" aria-labelledby="luxury-cars-heading" className="bg-slate-50 py-14 sm:py-16">
      <PageContainer>
        <VehicleSectionHeader
          sectionId="luxury-cars-heading"
          eyebrow="The premium collection"
          heading="Experience Luxury on Every Journey"
          subheading="Premium Cars for Extraordinary Moments"
          description="Travel in elegance with our exclusive premium car collection. Enjoy superior comfort, advanced technology and exceptional driving experiences."
          viewAllLabel="View All Luxury Cars"
          expanded={expanded}
          onViewAll={() => setExpanded((current) => !current)}
        />
        <div id="luxury-cars-list">
          <VehicleCarousel vehicles={luxuryVehicles} loading={loading} error={error} sectionLabel="luxury cars" emptyMessage="No premium vehicles are available right now." expanded={expanded} badgeLabel="Luxury" />
        </div>
      </PageContainer>
    </section>
  );
}

export default LuxuryCars;
