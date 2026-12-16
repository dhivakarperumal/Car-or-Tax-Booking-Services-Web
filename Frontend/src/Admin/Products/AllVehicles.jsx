import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { ArrowRight, CarFront, CirclePlus, LoaderCircle, MapPin, Pencil, Search, Trash2, Upload } from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { sampleVehicles } from "./sampleVehicles";

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(Number(value) || 0);

export default function AllVehicles() {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState(null);
  const [search, setSearch] = useState("");
  const [importingSamples, setImportingSamples] = useState(false);
  const inventory = vehicles || [];
  const existingRegistrations = new Set(inventory.map((vehicle) => vehicle.registration_number));
  const missingSampleVehicles = sampleVehicles.filter((vehicle) => !existingRegistrations.has(vehicle.registration_number));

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

  const query = search.trim().toLowerCase();
  const filteredVehicles = inventory.filter((vehicle) =>
    [vehicle.vehicle_code, vehicle.name, vehicle.brand, vehicle.model, vehicle.registration_number, vehicle.category]
      .some((value) => String(value || "").toLowerCase().includes(query)),
  );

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
    <div className="mx-auto max-w-[1480px] pb-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-slate-400"><span>Dashboard</span><span>/</span><span className="text-[#159323]">Vehicles</span></div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#11161D] sm:text-[28px]">Your fleet</h1>
          <p className="mt-1 text-sm text-slate-500">Manage vehicle details, availability and rental pricing.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button onClick={importSampleVehicles} disabled={importingSamples || vehicles === null || missingSampleVehicles.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1AA728]/25 bg-white px-4 py-2.5 text-xs font-bold text-[#168522] transition hover:bg-[#F0FBF2] disabled:cursor-wait disabled:opacity-60">
            {importingSamples ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />}
            {importingSamples ? `Importing ${missingSampleVehicles.length} cars…` : vehicles === null ? "Checking fleet…" : missingSampleVehicles.length ? `Import ${missingSampleVehicles.length} sample cars` : "25 sample cars added"}
          </button>
          <button onClick={() => navigate("/admin/products/add")} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_14px_rgba(26,167,40,.2)] transition hover:bg-[#168F23]">
            <CirclePlus size={17} /> Add vehicle
          </button>
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><p className="text-sm font-bold text-slate-800">{inventory.length} {inventory.length === 1 ? "vehicle" : "vehicles"}</p><p className="mt-0.5 text-xs text-slate-500">in your rental inventory</p></div>
        <label className="relative block w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search vehicles…" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs outline-none transition focus:border-[#1AA728] focus:bg-white focus:ring-4 focus:ring-[#1AA728]/10" />
        </label>
      </div>

      {vehicles === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
        </div>
      ) : filteredVehicles.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredVehicles.map((vehicle) => {
            const mainImage = (vehicle.images || []).find((image) => image.isMain) || vehicle.images?.[0];
            return (
              <article key={vehicle.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_24px_rgba(16,24,40,.035)] transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative aspect-[16/9] bg-slate-100">
                  {mainImage ? <img src={resolveMediaUrl(mainImage.url)} alt={vehicle.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><CarFront size={42} /></div>}
                  <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${vehicle.status === "Available" ? "bg-[#EAF8EC] text-[#168522]" : "bg-white/90 text-slate-600"}`}>{vehicle.status || "Available"}</span>
                  {vehicle.publish_status === "Draft" && <span className="absolute right-3 top-3 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">Draft</span>}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="truncate text-sm font-bold text-slate-900">{vehicle.name || `${vehicle.brand || ""} ${vehicle.model || ""}` || "Untitled vehicle"}</h2><p className="mt-1 truncate text-xs text-slate-500">{[vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" · ") || "Vehicle details pending"}</p></div>
                    <p className="shrink-0 text-sm font-extrabold text-[#168522]">{money(vehicle.price_per_day)}<span className="text-[10px] font-medium text-slate-400"> / day</span></p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500">
                    {vehicle.vehicle_code && <span className="font-bold text-[#0F766E]">{vehicle.vehicle_code}</span>}
                    {vehicle.registration_number && <span>{vehicle.registration_number}</span>}
                    {vehicle.category && <span className="rounded-full bg-slate-100 px-2 py-1">{vehicle.category}</span>}
                    {vehicle.vehicle_location && <span className="inline-flex items-center gap-1"><MapPin size={11} />{vehicle.vehicle_location}</span>}
                  </div>
                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                    <button onClick={() => navigate(`/admin/products/add/${vehicle.id}`)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#F0FBF2] px-3 py-2 text-xs font-bold text-[#168522] transition hover:bg-[#E2F7E5]"><Pencil size={14} /> Edit vehicle</button>
                    <button onClick={() => deleteVehicle(vehicle)} className="flex h-9 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${vehicle.name}`}><Trash2 size={15} /></button>
                    <button onClick={() => navigate(`/admin/products/add/${vehicle.id}`)} className="flex h-9 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-slate-300 hover:text-slate-700" aria-label={`View ${vehicle.name}`}><ArrowRight size={15} /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0FBF2] text-[#159323]"><CarFront size={25} /></span>
          <h2 className="mt-4 text-base font-bold text-slate-800">{search ? "No matching vehicles" : "Your fleet is ready to grow"}</h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{search ? "Try another search term." : "Add your first vehicle to start building your rental inventory."}</p>
          {!search && <button onClick={() => navigate("/admin/products/add")} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#168F23]"><CirclePlus size={15} /> Add first vehicle</button>}
        </div>
      )}
    </div>
  );
}
