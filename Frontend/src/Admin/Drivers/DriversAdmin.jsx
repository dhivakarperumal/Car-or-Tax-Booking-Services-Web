import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  BadgeCheck,
  CarFront,
  Edit2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UsersRound,
  X,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const emptyForm = {
  driverCode: "",
  name: "",
  designation: "Professional Chauffeur",
  experienceYears: 3,
  rating: 4.8,
  completedTrips: 0,
  reviewsCount: 0,
  languages: "English, Tamil, Hindi",
  vehicleExpertise: "Sedans, SUVs",
  licenseNumber: "",
  licenseVerified: true,
  availability: "Available",
  city: "Chennai & South India",
  phone: "",
  portrait: "",
  bio: "",
  status: "Active",
};

const AVAILABILITY_STYLES = {
  Available: "bg-emerald-50 text-[#004D40] border-emerald-200",
  "On Trip": "bg-amber-50 text-amber-800 border-amber-200",
  "Off Duty": "bg-slate-100 text-slate-600 border-slate-200",
};

function DriversAdmin() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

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

  const openCreateModal = () => {
    setEditingDriver(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (driver) => {
    setEditingDriver(driver);
    setForm({
      driverCode: driver.driverCode || "",
      name: driver.name || "",
      designation: driver.designation || "Professional Chauffeur",
      experienceYears: driver.experienceYears || 1,
      rating: driver.rating || 4.8,
      completedTrips: driver.completedTrips || 0,
      reviewsCount: driver.reviewsCount || 0,
      languages: Array.isArray(driver.languages) ? driver.languages.join(", ") : "",
      vehicleExpertise: Array.isArray(driver.vehicleExpertise)
        ? driver.vehicleExpertise.join(", ")
        : "",
      licenseNumber: driver.licenseNumber || "",
      licenseVerified: Boolean(driver.licenseVerified),
      availability: driver.availability || "Available",
      city: driver.city || "Chennai & South India",
      phone: driver.phone || "",
      portrait: driver.portrait || "",
      bio: driver.bio || "",
      status: driver.status || "Active",
    });
    setModalOpen(true);
  };

  const handlePortraitUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const payload = new FormData();
    payload.append("image", file);
    setUploadingImage(true);
    try {
      const { data } = await api.post("/upload", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploadedUrl = data?.url || data?.filePath || data?.path || "";
      if (uploadedUrl) {
        setForm((prev) => ({ ...prev, portrait: uploadedUrl }));
        toast.success("Portrait uploaded.");
      }
    } catch (error) {
      console.error("Portrait upload error:", error);
      toast.error(error.response?.data?.message || "Could not upload portrait.");
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Driver full name is required.");
      return;
    }

    setSaving(true);
    const payload = {
      ...form,
      name: form.name.trim(),
      designation: form.designation.trim(),
      experienceYears: Number(form.experienceYears) || 1,
      rating: Number(form.rating) || 4.8,
      completedTrips: Number(form.completedTrips) || 0,
      reviewsCount: Number(form.reviewsCount) || 0,
      languages: form.languages
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      vehicleExpertise: form.vehicleExpertise
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingDriver) {
        await api.put(`/drivers/${editingDriver.id}`, payload);
        toast.success("Driver profile updated.");
      } else {
        await api.post("/drivers", payload);
        toast.success("New driver added to team.");
      }
      setModalOpen(false);
      await loadDrivers();
    } catch (error) {
      console.error("Save driver error:", error);
      toast.error(error.response?.data?.message || "Could not save driver.");
    } finally {
      setSaving(false);
    }
  };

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
            Add verified drivers, update availability status, and manage chauffeur profiles.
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
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Plus size={15} />
            Add Driver / Employee
          </button>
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
            <p className="text-xs font-semibold text-slate-500">On Trip</p>
            <p className="text-2xl font-black text-slate-800">
              {drivers.filter((d) => d.availability === "On Trip").length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F766E] text-white">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Verified Licences</p>
            <p className="text-2xl font-black text-slate-800">
              {drivers.filter((d) => d.licenseVerified).length}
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
          <option value="On Trip">On Trip</option>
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
                  Designation &amp; Exp
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  City &amp; Phone
                </th>
                <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Rating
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
                      Click &ldquo;Add Driver / Employee&rdquo; above to add your first chauffeur.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => {
                  const portraitSrc = driver.portrait ? resolveMediaUrl(driver.portrait) : "";
                  return (
                    <tr key={driver.id} className="hover:bg-[#F8FAF9]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {portraitSrc ? (
                            <img
                              src={portraitSrc}
                              alt={driver.name}
                              className="h-11 w-11 rounded-xl border border-slate-200 object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-xs font-extrabold text-[#004D40]">
                              {driver.name.charAt(0)}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-800">{driver.name}</p>
                            <p className="text-xs font-bold text-[#0F766E]">{driver.driverCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <p className="font-semibold text-slate-700">{driver.designation}</p>
                        <p className="text-xs text-slate-400">
                          {driver.experienceYears} Years Experience
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">{driver.city}</p>
                        <p className="text-slate-400">{driver.phone || "—"}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                          <Star size={12} className="fill-[#D4A017] text-[#D4A017]" />
                          {Number(driver.rating || 4.8).toFixed(1)}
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
                          <button
                            type="button"
                            onClick={() => openEditModal(driver)}
                            aria-label={`Edit ${driver.name}`}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#004D40] hover:text-[#004D40]"
                          >
                            <Edit2 size={14} />
                          </button>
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

      {/* Add / Edit Driver Modal */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
              onClick={() => !saving && setModalOpen(false)}
            />
            <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
              <div className="flex items-center justify-between bg-gradient-to-r from-[#002F28] to-[#004D40] p-6 text-white">
                <div>
                  <h2 className="text-lg font-extrabold">
                    {editingDriver ? `Edit ${editingDriver.name}` : "Add New Driver / Employee"}
                  </h2>
                  <p className="text-xs text-emerald-100/80">
                    Active drivers appear in Meet Our Professional Drivers on the homepage.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="grid gap-4 p-6 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Arun Kumar"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Driver ID (auto if blank)
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(editingDriver)}
                    value={form.driverCode}
                    onChange={(e) => setForm((p) => ({ ...p, driverCode: e.target.value }))}
                    placeholder="e.g. DRV-107"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                    placeholder="Senior Professional Driver"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="45"
                    value={form.experienceYears}
                    onChange={(e) => setForm((p) => ({ ...p, experienceYears: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Availability
                  </label>
                  <select
                    value={form.availability}
                    onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  >
                    <option value="Available">Available</option>
                    <option value="On Trip">On Trip</option>
                    <option value="Off Duty">Off Duty</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Service City / Zone
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Licence Number
                  </label>
                  <input
                    type="text"
                    value={form.licenseNumber}
                    onChange={(e) => setForm((p) => ({ ...p, licenseNumber: e.target.value }))}
                    placeholder="TN-23-2018-00412"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Languages (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.languages}
                    onChange={(e) => setForm((p) => ({ ...p, languages: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Vehicle Expertise (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.vehicleExpertise}
                    onChange={(e) => setForm((p) => ({ ...p, vehicleExpertise: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Portrait Image URL or Upload
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={form.portrait}
                      onChange={(e) => setForm((p) => ({ ...p, portrait: e.target.value }))}
                      placeholder="/images/drivers/arun-kumar.jpg"
                      className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#004D40] bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#004D40] hover:bg-emerald-100">
                      <Upload size={14} />
                      {uploadingImage ? "Uploading..." : "Upload"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePortraitUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Short Bio
                  </label>
                  <textarea
                    rows={3}
                    value={form.bio}
                    onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                    placeholder="Experienced highway and executive chauffeur..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm font-medium outline-none focus:border-[#004D40]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : editingDriver ? "Update Driver" : "Add Driver"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default DriversAdmin;
