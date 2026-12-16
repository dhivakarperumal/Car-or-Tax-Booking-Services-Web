import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiEdit2,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import api from "../../api";

const VEHICLE_CATEGORIES = [
  "All Vehicles",
  "Sedan",
  "SUV",
  "Hatchback",
  "Luxury",
  "MUV / Van",
  "Taxi / Airport",
];

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const Coupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: "",
    title: "",
    description: "",
    discount_type: "Percentage",
    discount_value: "10",
    min_booking_amount: "0",
    max_discount_amount: "",
    valid_from: "",
    valid_until: "",
    usage_limit: "",
    applicable_categories: ["All Vehicles"],
    status: "Active",
  });

  useEffect(() => {
    let active = true;
    api
      .get("/coupons")
      .then(({ data }) => {
        if (active) setCoupons(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Failed to load coupons:", error);
        toast.error(error.response?.data?.message || "Could not load coupons.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredCoupons = useMemo(() => {
    const query = search.trim().toLowerCase();
    return coupons.filter((coupon) => {
      if (statusFilter !== "All" && coupon.status !== statusFilter) return false;
      if (!query) return true;
      return [coupon.code, coupon.title, coupon.description]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [coupons, search, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      code: "",
      title: "",
      description: "",
      discount_type: "Percentage",
      discount_value: "10",
      min_booking_amount: "0",
      max_discount_amount: "",
      valid_from: "",
      valid_until: "",
      usage_limit: "",
      applicable_categories: ["All Vehicles"],
      status: "Active",
    });
    setModalOpen(true);
  };

  const openEditModal = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || "",
      title: coupon.title || "",
      description: coupon.description || "",
      discount_type: coupon.discount_type || "Percentage",
      discount_value: String(coupon.discount_value ?? 10),
      min_booking_amount: String(coupon.min_booking_amount ?? 0),
      max_discount_amount: coupon.max_discount_amount ? String(coupon.max_discount_amount) : "",
      valid_from: coupon.valid_from || "",
      valid_until: coupon.valid_until || "",
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : "",
      applicable_categories: Array.isArray(coupon.applicable_categories)
        ? coupon.applicable_categories
        : ["All Vehicles"],
      status: coupon.status || "Active",
    });
    setModalOpen(true);
  };

  const toggleCategory = (cat) => {
    setForm((prev) => {
      if (cat === "All Vehicles") {
        return { ...prev, applicable_categories: ["All Vehicles"] };
      }
      const withoutAll = prev.applicable_categories.filter((c) => c !== "All Vehicles");
      const exists = withoutAll.includes(cat);
      const next = exists ? withoutAll.filter((c) => c !== cat) : [...withoutAll, cat];
      return {
        ...prev,
        applicable_categories: next.length > 0 ? next : ["All Vehicles"],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/coupons/${editingId}`, form);
        setCoupons((prev) => prev.map((c) => (c.id === editingId ? data : c)));
        toast.success(`Coupon ${data.code} updated.`);
      } else {
        const { data } = await api.post("/coupons", form);
        setCoupons((prev) => [data, ...prev]);
        toast.success(`Coupon ${data.code} created.`);
      }
      setModalOpen(false);
    } catch (error) {
      console.error("Failed to save coupon:", error);
      toast.error(error.response?.data?.message || "Could not save coupon.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    try {
      await api.delete(`/coupons/${coupon.id}`);
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      toast.success("Coupon deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete coupon.");
    }
  };

  return (
    <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <Link
            to="/admin/settings"
            className="inline-flex items-center gap-2 text-xs font-bold text-emerald-100/80 transition hover:text-white"
          >
            <FiArrowLeft /> Back to Settings
          </Link>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Promotions & Discounts
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Coupon Management</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Create promo codes, validity periods, usage limits, and fleet eligibility rules.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E] sm:self-auto"
        >
          <FiPlus />
          Create Coupon
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
        <div className="relative w-full sm:w-80">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search coupon code or title..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter coupons by status"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        {loading ? (
          <div className="py-20 text-center text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading coupons...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Code
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Offer Details
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Discount
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Validity & Usage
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
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-sm text-slate-400">
                      No coupons found. Click &ldquo;Create Coupon&rdquo; to add one.
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => (
                    <tr key={coupon.id} className="hover:bg-[#F8FAF9]">
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#004D40]/20 bg-[#F8FAF9] px-2.5 py-1 font-mono text-xs font-black text-[#004D40]">
                          <FiTag /> {coupon.code}
                        </span>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <p className="font-bold text-slate-800">{coupon.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {coupon.applicable_categories?.join(", ") || "All Vehicles"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <p className="font-black text-slate-800">
                          {coupon.discount_type === "Percentage"
                            ? `${coupon.discount_value}% OFF`
                            : `${formatMoney(coupon.discount_value)} OFF`}
                        </p>
                        {coupon.min_booking_amount > 0 && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Min {formatMoney(coupon.min_booking_amount)}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-600">
                        <p>
                          {coupon.valid_from || "Anytime"} → {coupon.valid_until || "No expiry"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Used {coupon.used_count}
                          {coupon.usage_limit ? ` / ${coupon.usage_limit}` : " (Unlimited)"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                            coupon.status === "Active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {coupon.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(coupon)}
                            aria-label={`Edit ${coupon.code}`}
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-[#004D40] hover:text-[#004D40]"
                          >
                            <FiEdit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(coupon)}
                            aria-label={`Delete ${coupon.code}`}
                            className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-800">
                  {editingId ? "Edit Coupon" : "Create Coupon"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close coupon modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Coupon Code
                    </label>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))
                      }
                      placeholder="WELCOME10"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Title</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, title: event.target.value }))
                      }
                      placeholder="Weekend Ride Offer"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Discount Type
                    </label>
                    <select
                      value={form.discount_type}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, discount_type: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      <option value="Percentage">Percentage (%)</option>
                      <option value="Fixed">Fixed (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Value</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={form.discount_value}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, discount_value: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Status</label>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, status: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Min Booking (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.min_booking_amount}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, min_booking_amount: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Max Cap (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.max_discount_amount}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, max_discount_amount: event.target.value }))
                      }
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Usage Limit
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={form.usage_limit}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, usage_limit: event.target.value }))
                      }
                      placeholder="Unlimited"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Valid From
                    </label>
                    <input
                      type="date"
                      value={form.valid_from}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, valid_from: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Valid Until
                    </label>
                    <input
                      type="date"
                      value={form.valid_until}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, valid_until: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-slate-600">
                    Vehicle Eligibility
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {VEHICLE_CATEGORIES.map((cat) => {
                      const selected = form.applicable_categories.includes(cat);
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            selected
                              ? "border-[#004D40] bg-[#004D40] text-white"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Optional terms or promo summary..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : editingId ? "Update Coupon" : "Create Coupon"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default Coupons;
