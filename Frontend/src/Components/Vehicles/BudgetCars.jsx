import { useMemo, useState } from "react";
import PageContainer from "../CommenComponents/PageContainer";
import VehicleCarousel from "./VehicleCarousel";
import VehicleSectionHeader from "./VehicleSectionHeader";

const affordableModels = ["alto", "baleno", "dzire", "i10", "i20", "swift", "tiago", "wagon r"];

function isBudgetVehicle(vehicle) {
  const details = `${vehicle.name || ""} ${vehicle.model || ""}`.toLowerCase();
  const category = String(vehicle.category || "").toLowerCase();
  return Number(vehicle.price_per_day) <= 3000
    || affordableModels.some((model) => details.includes(model))
    || category.includes("budget")
    || category.includes("economy");
}

function BudgetCars({ vehicles, loading, error }) {
  const [expanded, setExpanded] = useState(false);
  const budgetVehicles = useMemo(() => {
    const unique = new Map(vehicles.map((vehicle) => [String(vehicle.id), vehicle]));
    return [...unique.values()]
      .filter(isBudgetVehicle)
      .sort((first, second) => Number(first.price_per_day) - Number(second.price_per_day));
  }, [vehicles]);

  return (
    <section id="budget-cars" aria-labelledby="budget-cars-heading" className="bg-white py-14 sm:py-16">
      <PageContainer>
        <VehicleSectionHeader
          sectionId="budget-cars-heading"
          eyebrow="Smart value"
          heading="Affordable Rides, Endless Adventures"
          subheading="The Best Cars at the Best Prices"
          description="Find reliable and budget-friendly cars for daily commutes, family trips and weekend adventures. Enjoy convenient booking without spending more."
          viewAllLabel="View All Budget Cars"
          expanded={expanded}
          onViewAll={() => setExpanded((current) => !current)}
        />
        <div id="budget-cars-list">
          <VehicleCarousel vehicles={budgetVehicles} loading={loading} error={error} sectionLabel="budget cars" emptyMessage="No budget-friendly vehicles are available right now." expanded={expanded} badgeLabel="Best value" />
        </div>
      </PageContainer>
    </section>
  );
}

export default BudgetCars;
