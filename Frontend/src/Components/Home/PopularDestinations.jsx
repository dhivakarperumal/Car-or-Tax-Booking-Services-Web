import { Link } from "react-router-dom";
import { ArrowRight, Compass } from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";
import DestinationCard from "./DestinationCard";

const destinations = [
  {
    name: "Chennai",
    state: "Tamil Nadu",
    tag: "Coastal Hub",
    image: "/images/destinations/chennai.jpg",
  },
  {
    name: "Bangalore",
    state: "Karnataka",
    tag: "Garden City",
    image: "/images/destinations/bangalore.jpg",
  },
  {
    name: "Coimbatore",
    state: "Tamil Nadu",
    tag: "Foothills",
    image: "/images/destinations/coimbatore.jpg",
  },
  {
    name: "Madurai",
    state: "Tamil Nadu",
    tag: "Heritage",
    image: "/images/destinations/madurai.jpg",
  },
  {
    name: "Ooty",
    state: "Tamil Nadu",
    tag: "Hill Station",
    image: "/images/destinations/ooty.jpg",
  },
  {
    name: "Pondicherry",
    state: "Puducherry",
    tag: "Beachside",
    image: "/images/destinations/pondicherry.jpg",
  },
  {
    name: "Hyderabad",
    state: "Telangana",
    tag: "Pearl City",
    image: "/images/destinations/hyderabad.jpg",
  },
  {
    name: "Kochi",
    state: "Kerala",
    tag: "Backwaters",
    image: "/images/destinations/kochi.jpg",
  },
];

function PopularDestinations() {
  return (
    <section
      id="popular-destinations"
      aria-labelledby="popular-destinations-heading"
      className="bg-gradient-to-b from-slate-50 to-white py-16 sm:py-20"
    >
      <PageContainer>
        <div className="mb-10 flex flex-col gap-5 sm:mb-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              <Compass size={14} aria-hidden="true" />
              EXPLORE DESTINATIONS
            </p>
            <h2
              id="popular-destinations-heading"
              className="mt-2.5 text-3xl font-black tracking-tight text-heading sm:text-4xl"
            >
              Discover Your Next Destination
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              Explore popular destinations, discover new places and enjoy every journey with our premium car rental services.
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl border border-primary/25 bg-white px-5 py-3 text-sm font-extrabold text-primary-dark shadow-xs transition hover:-translate-y-0.5 hover:border-primary hover:bg-green-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>View All Destinations</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {destinations.map((destination) => (
            <DestinationCard key={destination.name} destination={destination} />
          ))}
        </div>
      </PageContainer>
    </section>
  );
}

export default PopularDestinations;
