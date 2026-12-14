import { useState } from "react";
import { CalendarDays, CarFront, MapPin, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

function getToday() {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function BookingSearchBar() {
  const navigate = useNavigate();
  const [pickupDate, setPickupDate] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const searchParams = new URLSearchParams();

    for (const [key, value] of formData.entries()) {
      if (typeof value === "string" && value.trim()) {
        searchParams.set(key, value.trim());
      }
    }

    const query = searchParams.toString();
    navigate(`/shop${query ? `?${query}` : ""}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-2 gap-2 rounded-3xl border border-white/80 bg-white/95 p-2.5 text-slate-900 shadow-[0_20px_60px_rgba(2,20,16,0.28)] backdrop-blur-xl xl:grid-cols-[1.05fr_1.3fr_1fr_1fr_1.05fr_1.12fr] xl:items-center xl:gap-0 xl:rounded-[1.4rem] xl:p-2"
    >
      <div className="col-span-2 flex items-center gap-3 px-4 py-2.5 xl:col-span-1 xl:border-r xl:border-slate-200">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F4EF] text-[#0F766E]">
          <CalendarDays size={20} aria-hidden="true" />
        </span>
        <span className="text-sm font-bold text-slate-900">Book Your Car</span>
      </div>

      <label className="col-span-2 flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 transition hover:bg-slate-50 xl:col-span-1 xl:rounded-none xl:border-r xl:border-slate-200">
        <MapPin className="shrink-0 text-[#0F766E]" size={20} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-500">Pickup Location</span>
          <input
            type="text"
            name="location"
            placeholder="Select Location"
            autoComplete="address-level2"
            className="mt-1 w-full min-w-0 truncate bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-500"
          />
        </span>
      </label>

      <label className="col-span-1 flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 transition hover:bg-slate-50 sm:gap-3 sm:px-4 xl:col-span-1 xl:rounded-none xl:border-r xl:border-slate-200">
        <CalendarDays className="shrink-0 text-[#0F766E]" size={19} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-500">Pickup Date</span>
          <input
            type="date"
            name="pickupDate"
            min={getToday()}
            value={pickupDate}
            onChange={(event) => setPickupDate(event.target.value)}
            aria-label="Pickup date"
            className="mt-1 w-full min-w-0 bg-transparent text-sm font-semibold text-slate-900 outline-none"
          />
        </span>
      </label>

      <label className="col-span-1 flex min-w-0 items-center gap-2 rounded-xl px-2 py-2.5 transition hover:bg-slate-50 sm:gap-3 sm:px-4 xl:col-span-1 xl:rounded-none xl:border-r xl:border-slate-200">
        <CalendarDays className="shrink-0 text-[#0F766E]" size={19} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-500">Return Date</span>
          <input
            type="date"
            name="returnDate"
            min={pickupDate || getToday()}
            aria-label="Return date"
            className="mt-1 w-full min-w-0 bg-transparent text-sm font-semibold text-slate-900 outline-none"
          />
        </span>
      </label>

      <label className="col-span-2 flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5 transition hover:bg-slate-50 xl:col-span-1 xl:rounded-none xl:border-r xl:border-slate-200">
        <CarFront className="shrink-0 text-[#0F766E]" size={20} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-500">Car Type</span>
          <select
            name="carType"
            defaultValue=""
            className="mt-1 w-full min-w-0 cursor-pointer bg-transparent text-sm font-semibold text-slate-900 outline-none"
          >
            <option value="">All Types</option>
            <option value="Hatchback">Hatchback</option>
            <option value="Sedan">Sedan</option>
            <option value="SUV">SUV</option>
            <option value="Luxury">Luxury</option>
          </select>
        </span>
      </label>

      <button
        type="submit"
        className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#0F766E]/20 transition hover:-translate-y-0.5 hover:bg-[#004D40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] motion-reduce:transition-none xl:col-span-1"
      >
        <Search size={18} aria-hidden="true" />
        Search Cars
      </button>
    </form>
  );
}

export default BookingSearchBar;
