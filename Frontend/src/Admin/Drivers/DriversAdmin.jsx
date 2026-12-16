import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  BadgeCheck,
  CarFront,
  Edit2,
  Eye,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UsersRound,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const AVAILABILITY_STYLES = {
  Available: "bg-emerald-50 text-[#004D40] border-emerald-200",
  "On Trip": "bg-amber-50 text-amber-800 border-amber-200",
  Busy: "bg-amber-50 text-amber-800 border-amber-200",
  "Off Duty": "bg-slate-100 text-slate-600 border-slate-200",
  "On Leave": "bg-slate-100 text-slate-600 border-slate-200",
};

const VERIFICATION_STYLES = {
  Verified: "bg-emerald-50 text-[#004D40]",
  Pending: "bg-amber-50 text-amber-700",
  Rejected: "bg-rose-50 text-rose-700",
};

function DriversAdmin() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/drivers");
      setDrivers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load drivers:", error);
      toast.error(error.response?.data?.message || "Could not load drivers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/drivers")
      .then(({ data }) => {
        if (active) setDrivers(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Failed to load drivers:", error);
        if (active) toast.error(error.response?.data?.message || "Could not load drivers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (driver) => {
    if (!window.confirm(`Remove ${driver.name} (${driver.driverCode}) from drivers?`)) return;
    try {
      await api.delete(`/drivers/${driver.id}`);
      toast.success("Driver removed.");
      await loadDrivers();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete driver.");
    }
  };

  const filteredDrivers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return drivers.filter((driver) => {
      if (availabilityFilter !== "All" && driver.availability !== availabilityFilter) {
        return false;
      }
      if (!query) return true;
      return [
        driver.name,
        driver.driverCode,
        driver.designation,
        driver.city,
        driver.phone,
        driver.assignedVehicleName,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(query));
    });
  }, [availabilityFilter, drivers, search]);

  return (
    <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Employees &amp; Chauffeurs
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Drivers &amp; Employees
          </h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage verified drivers, vehicle assignments, KYC status, and availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadDrivers()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <Link
            to="/admin/drivers/add"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Plus size={15} />
            Add New Driver
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#004D40] text-white">
            <UsersRound size={20} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Drivers</p>
            <p className="text-2xl font-black text-slate-800">{drivers.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1AA728] text-white">
            <BadgeCheck size={20} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Available Now</p>
            <p className="text-2xl font-black text-slate-800">
              {drivers.filter((d) => d.availability === "Available").length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D4A017] text-[#002F28]">
            <CarFront size={20} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">On Trip / Busy</p>
            <p className="text-2xl font-black text-slate-800">
              {drivers.filter((d) => d.availability === "On Trip" || d.availability === "Busy").length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F766E] text-white">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Verified Drivers</p>
            <p className="text-2xl font-black text-slate-800">
              {drivers.filter((d) => d.verificationStatus === "Verified" || d.licenseVerified).length}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-80">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search driver name, ID, city, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:border-[#004D40] focus:bg-white"
          />
        </div>

        <select
          value={availabilityFilter}
          onChange={(event) => setAvailabilityFilter(event.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
        >
          <option value="All">All Availability</option>
          <option value="Available">Available</option>
          <option value="Busy">Busy</option>
          <option value="On Trip">On Trip</option>
          <option value="On Leave">On Leave</option>
          <option value="Off Duty">Off Duty</option>
        </select>
      </div>

      {/* Drivers Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Driver
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Role &amp; Vehicle
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  City &amp; Phone
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Verification
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Availability
                </th>
                <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm font-semibold text-slate-400">
                    Loading drivers...
                  </td>
                </tr>
              ) : filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-sm font-bold text-slate-600">No drivers added yet.</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Click &ldquo;Add New Driver&rdquo; above to register a chauffeur.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => {
                  const portraitSrc = driver.portrait ? resolveMediaUrl(driver.portrait) : "";
                  const verifyLabel = driver.verificationStatus || (driver.licenseVerified ? "Verified" : "Pending");
                  return (
                    <tr key={driver.id} className="hover:bg-[#F8FAF9]">
                      <td className="px-5 py-4">
                        <Link
                          to={`/admin/drivers/view/${driver.id}`}
                          className="group flex items-center gap-3"
                        >
                          {portraitSrc ? (
                            <img
                              src={portraitSrc}
                              alt={driver.name}
                              className="h-11 w-11 rounded-xl border border-slate-200 object-cover object-top transition group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xs font-extrabold text-[#004D40]">
                              {driver.name.charAt(0)}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-800 transition group-hover:text-[#004D40]">
                              {driver.name}
                            </p>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-[#0F766E]">{driver.driverCode}</span>
                              <span className="inline-flex items-center gap-0.5 font-bold text-amber-700">
                                <Star size={11} className="fill-[#D4A017] text-[#D4A017]" />
                                {Number(driver.rating || 4.8).toFixed(1)}
                              </span>
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <p className="font-semibold text-slate-700">{driver.designation}</p>
                        <p className="text-xs text-slate-400">
                          {driver.experienceYears} Yrs Exp
                          {driver.assignedVehicleName ? ` · ${driver.assignedVehicleName}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">{driver.city}</p>
                        <p className="text-slate-400">{driver.phone || "—"}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            VERIFICATION_STYLES[verifyLabel] || VERIFICATION_STYLES.Pending
                          }`}
                        >
                          {verifyLabel}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${
                            AVAILABILITY_STYLES[driver.availability] || AVAILABILITY_STYLES.Available
                          }`}
                        >
                          {driver.availability}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/drivers/view/${driver.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#004D40]/20 bg-[#F8FAF9] px-2.5 py-1.5 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                          >
                            <Eye size={13} />
                            View
                          </Link>
                          <Link
                            to={`/admin/drivers/add/${driver.id}`}
                            aria-label={`Edit ${driver.name}`}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#004D40] hover:text-[#004D40]"
                          >
                            <Edit2 size={14} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleDelete(driver)}
                            aria-label={`Delete ${driver.name}`}
                            className="rounded-lg border border-slate-200 p-2 text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DriversAdmin;
