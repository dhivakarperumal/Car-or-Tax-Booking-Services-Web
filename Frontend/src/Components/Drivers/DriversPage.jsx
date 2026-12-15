import { useEffect, useMemo, useState } from "react";
import { Search, ShieldCheck, UsersRound } from "lucide-react";
import api from "../../api";
import { driversData } from "../../data/driversData";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import DriverCard from "../Home/DriverCard";
import DriverProfileModal from "../Home/DriverProfileModal";

function DriversPage() {
  const [liveDrivers, setLiveDrivers] = useState([]);
  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [selectedDriver, setSelectedDriver] = useState(null);

  useEffect(() => {
    let active = true;
    api.get("/drivers/public")
      .then(({ data }) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setLiveDrivers(data);
        }
      })
      .catch(() => {
        // Fall back to sample driversData
      });
    return () => {
      active = false;
    };
  }, []);

  const allDrivers = liveDrivers.length > 0 ? liveDrivers : driversData;

  const filteredDrivers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allDrivers.filter((driver) => {
      if (availabilityFilter === "Available" && driver.availability !== "Available") {
        return false;
      }
      if (!query) return true;
      return [
        driver.name,
        driver.driverCode,
        driver.designation,
        driver.city,
        ...driver.languages,
        ...driver.vehicleExpertise,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [allDrivers, availabilityFilter, search]);

  return (
    <main className="min-h-screen bg-[#F8FAF9]">
      <PageHeader
        eyebrow="Verified Chauffeur Team"
        title="Our Professional Drivers"
        subtitle="Browse experienced, background-checked drivers and book a chauffeur tailored to your route, language, and vehicle preference."
      />

      <PageContainer className="py-12 sm:py-16">
        {/* Search & Filter Toolbar */}
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-md">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by driver name, language, city, or car type..."
              className="w-full rounded-xl border border-[#E2E8E5] bg-[#F8FAF9] py-2.5 pl-10 pr-4 text-sm font-medium text-[#002F28] outline-none transition focus:border-[#004D40] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {["All", "Available"].map((filter) => {
              const active = availabilityFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setAvailabilityFilter(filter)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition ${
                    active
                      ? "border-[#004D40] bg-[#004D40] text-white"
                      : "border-[#E2E8E5] bg-[#F8FAF9] text-[#64748B] hover:text-[#002F28]"
                  }`}
                >
                  <UsersRound size={13} aria-hidden="true" />
                  {filter === "All" ? `All Drivers (${allDrivers.length})` : "Available Now"}
                </button>
              );
            })}
          </div>
        </div>

        {/* Drivers Grid */}
        {filteredDrivers.length === 0 ? (
          <div className="rounded-3xl border border-[#E2E8E5] bg-white p-12 text-center shadow-xs">
            <ShieldCheck size={32} className="mx-auto text-[#004D40]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-extrabold text-[#002F28]">No matching drivers found</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Try adjusting your search keywords or availability filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredDrivers.map((driver) => (
              <DriverCard
                key={driver.id}
                driver={driver}
                onViewProfile={setSelectedDriver}
              />
            ))}
          </div>
        )}
      </PageContainer>

      <DriverProfileModal
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </main>
  );
}

export default DriversPage;
