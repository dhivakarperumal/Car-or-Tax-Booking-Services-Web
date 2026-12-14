import { useMemo, useState } from "react";
import PageContainer from "../CommenComponents/PageContainer";
import VehicleCarousel from "./VehicleCarousel";
import VehicleSectionHeader from "./VehicleSectionHeader";

function PopularCars({ vehicles, loading, error }) {
  const [expanded, setExpanded] = useState(false);
  const popularVehicles = useMemo(() => {
    const unique = new Map(vehicles.map((vehicle) => [String(vehicle.id), vehicle]));
    return [...unique.values()]
      .filter((vehicle) => vehicle.popular || vehicle.featured || Number(vehicle.booking_count) > 0)
      .sort((first, second) => (
        Number(second.booking_count || 0) - Number(first.booking_count || 0)
        || Number(second.featured) - Number(first.featured)
        || Number(second.popular) - Number(first.popular)
      ));
  }, [vehicles]);

  return (
    <section id="popular-cars" aria-labelledby="popular-cars-heading" className="bg-white py-14 sm:py-16">
      <PageContainer>
        <VehicleSectionHeader
          sectionId="popular-cars-heading"
          eyebrow="Guest favourites"
          heading="Our Most Popular Cars"
          subheading="Explore the Cars Everyone Loves"
          description="Discover our most frequently booked vehicles, offering the perfect combination of comfort, performance and affordability for every journey."
          viewAllLabel="View All Popular Cars"
          expanded={expanded}
          onViewAll={() => setExpanded((current) => !current)}
        />
        <div id="popular-cars-list">
          <VehicleCarousel vehicles={popularVehicles} loading={loading} error={error} sectionLabel="popular cars" emptyMessage="No popular or featured vehicles are available right now." expanded={expanded} badgeLabel={(vehicle) => (vehicle.featured ? "Featured" : "Popular")} />
        </div>
      </PageContainer>
    </section>
  );
}

export default PopularCars;
