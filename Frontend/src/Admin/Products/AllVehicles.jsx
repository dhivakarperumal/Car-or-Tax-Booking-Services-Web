import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  CarFront,
  CheckCircle2,
  CirclePlus,
  Eye,
  Grid3X3,
  Layers,
  List,
  LoaderCircle,
  MapPin,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import { displayUserScopedCode } from "../../utils/recordCodes";
import { sampleVehicles } from "./sampleVehicles";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(Number(value) || 0);

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case "Available":
      return "bg-[#EAF8EC] text-[#168522] border-emerald-200";
    case "Booked":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Maintenance":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
};

const isVehicleActive = (vehicle) =>
  (vehicle.publish_status || "Published") === "Published" &&
  (vehicle.status || "Available") !== "Maintenance";

export default function AllVehicles() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);
  const [vehicles, setVehicles] = useState(null);
  const [search, setSearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [publishFilter, setPublishFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [refreshing, setRefreshing] = useState(false);
  const [importingSamples, setImportingSamples] = useState(false);

  const allVehicles = useMemo(() => vehicles || [], [vehicles]);
  const inventory = useMemo(
    () =>
      currentUserId
        ? allVehicles.filter(
            (vehicle) =>
              vehicle.created_by != null &&
              String(vehicle.created_by) === currentUserId,
          )
        : [],
    [allVehicles, currentUserId],
  );
  const existingRegistrations = new Set(allVehicles.map((vehicle) => vehicle.registration_number));
  const missingSampleVehicles = sampleVehicles.filter((vehicle) => !existingRegistrations.has(vehicle.registration_number));

  const refreshVehicles = useCallback(async () => {
    setRefreshing(true);
    try {
      const { data } = await api.get("/vehicles");
      if (!Array.isArray(data)) throw new Error("Vehicle API returned an invalid response.");
      setVehicles(data);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Could not load vehicles.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadVehicles = async () => {
      try {
        const { data } = await api.get("/vehicles");
        if (!Array.isArray(data)) throw new Error("Vehicle API returned an invalid response.");
        if (active) setVehicles(data);
      } catch (error) {
        if (active) {
          toast.error(error.response?.data?.message || error.message || "Could not load vehicles.");
          setVehicles([]);
        }
      }
    };
    loadVehicles();
    return () => { active = false; };
  }, []);

  const categoryOptions = useMemo(() => {
    const unique = new Set();
    for (const vehicle of inventory) {
      if (vehicle.category) unique.add(vehicle.category);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [inventory]);

  const statusOptions = useMemo(() => {
    const defaults = ["Available", "Booked", "Maintenance"];
    const unique = new Set(defaults);
    for (const vehicle of inventory) {
      if (vehicle.status) unique.add(vehicle.status);
    }
    return Array.from(unique);
  }, [inventory]);

  const summaryCounts = useMemo(() => {
    const active = inventory.filter(isVehicleActive).length;
    return {
      total: inventory.length,
      active,
      inactive: inventory.length - active,
    };
  }, [inventory]);

  const summaryCards = [
    {
      key: "All",
      label: "My Vehicles",
      count: summaryCounts.total,
      note: "Created by your account",
      icon: CarFront,
      accent: "from-[#002F28] to-[#004D40]",
    },
    {
      key: "Active",
      label: "Active",
      count: summaryCounts.active,
      note: "Published & ready for booking",
      icon: CheckCircle2,
      accent: "from-[#1AA728] to-emerald-600",
    },
    {
      key: "Inactive",
      label: "Inactive",
      count: summaryCounts.inactive,
      note: "Draft, unpublished or maintenance",
      icon: XCircle,
      accent: "from-rose-500 to-red-600",
    },
  ];

  const query = search.trim().toLowerCase();
  const filteredVehicles = useMemo(
    () =>
      inventory.filter((vehicle) => {
        if (activityFilter === "Active" && !isVehicleActive(vehicle)) return false;
        if (activityFilter === "Inactive" && isVehicleActive(vehicle)) return false;
        if (categoryFilter !== "All" && vehicle.category !== categoryFilter) return false;
        if (statusFilter !== "All" && (vehicle.status || "Available") !== statusFilter) return false;
        if (publishFilter !== "All" && (vehicle.publish_status || "Published") !== publishFilter) {
          return false;
        }
        if (!query) return true;
        return [
          vehicle.vehicle_code,
          vehicle.name,
          vehicle.brand,
          vehicle.model,
          vehicle.variant,
          vehicle.registration_number,
          vehicle.category,
          vehicle.vehicle_location,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      }),
    [activityFilter, categoryFilter, inventory, publishFilter, query, statusFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentVehicles = filteredVehicles.slice(startIndex, startIndex + itemsPerPage);

  const hasActiveFilters =
    Boolean(query) ||
    activityFilter !== "All" ||
    categoryFilter !== "All" ||
    statusFilter !== "All" ||
    publishFilter !== "All";

  const resetFilters = () => {
    setSearch("");
    setActivityFilter("All");
    setCategoryFilter("All");
    setStatusFilter("All");
    setPublishFilter("All");
    setCurrentPage(1);
  };

  const deleteVehicle = async (vehicle) => {
    if (!window.confirm(`Delete ${vehicle.name || "this vehicle"} from your fleet?`)) return;
    try {
      await api.delete(`/vehicles/${vehicle.id}`);
      setVehicles((current) => current.filter((item) => item.id !== vehicle.id));
      toast.success("Vehicle deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Vehicle could not be deleted.");
    }
  };

  const importSampleVehicles = async () => {
    if (!missingSampleVehicles.length) return;
    const confirmed = window.confirm(
      `Import the ${missingSampleVehicles.length} supplied sample vehicles as Published listings? Their sample registration numbers will be visible, and images will be left empty.`,
    );
    if (!confirmed) return;

    setImportingSamples(true);
    try {
      const { data } = await api.post("/vehicles/bulk", { vehicles: missingSampleVehicles });
      toast.success(`${data.created} sample vehicles published.`);
      try {
        const { data: refreshedVehicles } = await api.get("/vehicles");
        if (!Array.isArray(refreshedVehicles)) throw new Error("Vehicle API returned an invalid response.");
        setVehicles(refreshedVehicles);
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Imported successfully, but the fleet list could not refresh.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Sample vehicles could not be imported.");
    } finally {
      setImportingSamples(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1480px] space-y-5 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Intro Banner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Fleet Management
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">My Vehicles</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage vehicles created by your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshVehicles()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={refreshing || vehicles === null ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/products/category")}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Layers size={14} />
            Vehicle Types
          </button>
        </div>
      </div>

      {/* Summary KPI Cards: Total / Active / Inactive */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isSelected = activityFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setActivityFilter((prev) =>
                  prev === card.key && card.key !== "All" ? "All" : card.key,
                );
                setCurrentPage(1);
              }}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:shadow-md ${
                isSelected
                  ? "border-[#004D40] ring-2 ring-[#004D40]/15"
                  : "border-[#E2E8E5]"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${card.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                <h2 className="my-0.5 text-2xl font-black leading-none text-slate-800">
                  {vehicles === null ? "—" : card.count}
                </h2>
                <p className="text-[11px] text-slate-400">{card.note}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Left: Search | Right: Filters + Card/Table Mode Toggle */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <label className="relative block w-full">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search vehicle, code, brand, reg no..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white focus:ring-4 focus:ring-[#004D40]/10"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <select
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter vehicles by category"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="All">All Categories</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter vehicles by availability status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="All">All Status</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={publishFilter}
            onChange={(event) => {
              setPublishFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter vehicles by publish status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="All">All Listings</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
            <option value="Unpublished">Unpublished</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              title="Table mode"
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "table"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <List size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-label="Card view"
              title="Card mode"
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "card"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <Grid3X3 size={16} />
            </button>
          </div>

          {vehicles !== null && missingSampleVehicles.length > 0 && (
            <button
              type="button"
              onClick={importSampleVehicles}
              disabled={importingSamples}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1AA728]/25 bg-white px-3 py-2.5 text-xs font-bold text-[#168522] transition hover:bg-[#F0FBF2] disabled:cursor-wait disabled:opacity-60"
            >
              {importingSamples ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
              {importingSamples ? `Importing…` : `Import ${missingSampleVehicles.length}`}
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate("/admin/products/add")}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-xs font-bold text-white shadow-[0_6px_14px_rgba(26,167,40,.2)] transition hover:bg-[#168F23]"
          >
            <CirclePlus size={16} />
            Add vehicle
          </button>
        </div>
      </div>

      {vehicles === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
        </div>
      ) : filteredVehicles.length ? (
        viewMode === "card" ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {currentVehicles.map((vehicle) => {
              const mainImage = (vehicle.images || []).find((image) => image.isMain) || vehicle.images?.[0];
              const vehicleCode = displayUserScopedCode(vehicle.vehicle_code);
              return (
                <article key={vehicle.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_rgba(16,24,40,.035)] transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative aspect-[16/9] bg-slate-100">
                    {mainImage ? <img src={resolveMediaUrl(mainImage.url)} alt={vehicle.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><CarFront size={42} /></div>}
                    <span className={`absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusBadgeClasses(vehicle.status || "Available")}`}>{vehicle.status || "Available"}</span>
                    {vehicle.publish_status === "Draft" && <span className="absolute right-3 top-3 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">Draft</span>}
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><h2 className="truncate text-sm font-bold text-slate-900">{vehicle.name || `${vehicle.brand || ""} ${vehicle.model || ""}` || "Untitled vehicle"}</h2><p className="mt-1 truncate text-xs text-slate-500">{[vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ") || "Vehicle details pending"}</p></div>
                      <p className="shrink-0 text-sm font-extrabold text-[#168522]">{money(vehicle.price_per_day)}<span className="text-[10px] font-medium text-slate-400"> / day</span></p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500">
                      {vehicleCode && <span className="font-bold text-[#0F766E]">{vehicleCode}</span>}
                      {vehicle.registration_number && <span>{vehicle.registration_number}</span>}
                      {vehicle.category && <span className="rounded-full bg-slate-100 px-2 py-1">{vehicle.category}</span>}
                      {vehicle.vehicle_location && <span className="inline-flex items-center gap-1"><MapPin size={11} />{vehicle.vehicle_location}</span>}
                    </div>
                    <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                      <button onClick={() => navigate(`/admin/products/view/${vehicle.id}`)} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#004D40] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#002F28]"><Eye size={14} /> View details</button>
                      <button onClick={() => navigate(`/admin/products/add/${vehicle.id}`)} className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#F0FBF2] px-3 py-2 text-xs font-bold text-[#168522] transition hover:bg-[#E2F7E5]" aria-label={`Edit ${vehicle.name}`}><Pencil size={14} /> Edit</button>
                      <button onClick={() => deleteVehicle(vehicle)} className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${vehicle.name}`}><Trash2 size={15} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>

            {/* Card Mode Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-white px-5 py-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">
                Showing {filteredVehicles.length === 0 ? 0 : startIndex + 1} to{" "}
                {Math.min(startIndex + itemsPerPage, filteredVehicles.length)} of{" "}
                {filteredVehicles.length} vehicles
              </p>
              <div className="flex items-center gap-3">
                <select
                  value={itemsPerPage}
                  onChange={(event) => {
                    setItemsPerPage(Number(event.target.value));
                    setCurrentPage(1);
                  }}
                  aria-label="Vehicles per page"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={safePage === 1}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="px-2 text-xs font-bold text-slate-700">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={safePage >= totalPages}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40] text-left">
                    <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Vehicle
                    </th>
                    <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Code &amp; Reg No.
                    </th>
                    <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Category &amp; Specs
                    </th>
                    <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Location
                    </th>
                    <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Daily Rate
                    </th>
                    <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Status
                    </th>
                    <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentVehicles.map((vehicle) => {
                    const mainImage = (vehicle.images || []).find((image) => image.isMain) || vehicle.images?.[0];
                    return (
                      <tr key={vehicle.id} className="transition-colors hover:bg-[#F8FAF9]">
                        <td className="px-5 py-4 align-middle">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/products/view/${vehicle.id}`)}
                            className="group flex w-full cursor-pointer items-center gap-3 text-left"
                          >
                            {mainImage ? (
                              <img
                                src={resolveMediaUrl(mainImage.url)}
                                alt={vehicle.name}
                                className="h-11 w-16 shrink-0 rounded-lg border border-slate-200 object-cover transition group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                                <CarFront size={20} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800 transition group-hover:text-[#004D40]">
                                {vehicle.name || `${vehicle.brand || ""} ${vehicle.model || ""}` || "Untitled vehicle"}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {[vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ") || "—"}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 align-middle">
                          <p className="text-xs font-extrabold text-[#004D40]">
                            {displayUserScopedCode(vehicle.vehicle_code) || `VEH-${vehicle.id}`}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-500">
                            {vehicle.registration_number || "—"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 align-middle text-xs">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700">
                            {vehicle.category || "Uncategorized"}
                          </span>
                          <p className="mt-1 text-slate-500">
                            {[
                              vehicle.fuel_type,
                              vehicle.transmission,
                              vehicle.seating_capacity ? `${vehicle.seating_capacity} Seats` : "",
                            ]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-middle text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} className="shrink-0 text-[#0F766E]" />
                            {vehicle.vehicle_location || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 align-middle">
                          <p className="text-sm font-black text-[#168522]">
                            {money(vehicle.price_per_day)}
                          </p>
                          <p className="text-[11px] text-slate-400">per day</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 align-middle">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex rounded-lg border px-2.5 py-1 text-[11px] font-bold ${getStatusBadgeClasses(
                                vehicle.status || "Available",
                              )}`}
                            >
                              {vehicle.status || "Available"}
                            </span>
                            {vehicle.publish_status === "Draft" && (
                              <span className="inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                Draft
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right align-middle">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/products/view/${vehicle.id}`)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#004D40]/20 bg-[#F8FAF9] px-3 py-2 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                            >
                              <Eye size={13} />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/products/add/${vehicle.id}`)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-[#004D40] hover:text-[#004D40]"
                            >
                              <Pencil size={13} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteVehicle(vehicle)}
                              aria-label={`Delete ${vehicle.name}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Mode Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-5 py-4">
              <p className="text-xs font-semibold text-slate-500">
                Showing {filteredVehicles.length === 0 ? 0 : startIndex + 1} to{" "}
                {Math.min(startIndex + itemsPerPage, filteredVehicles.length)} of{" "}
                {filteredVehicles.length} vehicles
              </p>
              <div className="flex items-center gap-3">
                <select
                  value={itemsPerPage}
                  onChange={(event) => {
                    setItemsPerPage(Number(event.target.value));
                    setCurrentPage(1);
                  }}
                  aria-label="Vehicles per page"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={safePage === 1}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="px-2 text-xs font-bold text-slate-700">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={safePage >= totalPages}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0FBF2] text-[#159323]"><CarFront size={25} /></span>
          <h2 className="mt-4 text-base font-bold text-slate-800">
            {hasActiveFilters ? "No matching vehicles" : "No vehicles created by your account yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            {hasActiveFilters
              ? "Try another search term or reset your filters."
              : "Only vehicles with your user ID recorded as creator are included. Older vehicles without a recorded creator are not shown."}
          </p>
          {hasActiveFilters ? (
            <button type="button" onClick={resetFilters} className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100">
              <RotateCcw size={14} /> Reset filters
            </button>
          ) : (
            <button onClick={() => navigate("/admin/products/add")} className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#168F23]"><CirclePlus size={15} /> Add first vehicle</button>
          )}
        </div>
      )}
    </div>
  );
}
