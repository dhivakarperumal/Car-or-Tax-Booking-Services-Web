import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiEdit2,
  FiEye,
  FiPercent,
  FiPlus,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import api from "../../api";

const TARGET_CATEGORIES = [
  "All Vehicles",
  "Sedan",
  "SUV",
  "Hatchback",
  "Luxury",
  "Airport Transfers",
];

const TagOffers = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    badge_text: "",
    discount_percentage: "10",
    coupon_code: "",
    target_category: "All Vehicles",
    show_in_header: true,
    status: "Active",
    start_date: "",
    end_date: "",
  });

  useEffect(() => {
    let active = true;
    api
      .get("/tag-offers")
      .then(({ data }) => {
        if (active) setOffers(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Failed to load tag offers:", error);
        toast.error(error.response?.data?.message || "Could not load tag offers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      title: "",
      badge_text: "LIMITED OFFER",
      discount_percentage: "15",
      coupon_code: "",
      target_category: "All Vehicles",
      show_in_header: true,
      status: "Active",
      start_date: "",
      end_date: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (offer) => {
    setEditingId(offer.id);
    setForm({
      title: offer.title || "",
      badge_text: offer.badge_text || "",
      discount_percentage: String(offer.discount_percentage ?? 0),
      coupon_code: offer.coupon_code || "",
      target_category: offer.target_category || "All Vehicles",
      show_in_header: Boolean(offer.show_in_header),
      status: offer.status || "Active",
      start_date: offer.start_date || "",
      end_date: offer.end_date || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/tag-offers/${editingId}`, form);
        setOffers((prev) => prev.map((item) => (item.id === editingId ? data : item)));
        toast.success("Tag offer updated.");
      } else {
        const { data } = await api.post("/tag-offers", form);
        setOffers((prev) => [data, ...prev]);
        toast.success("Tag offer created.");
      }
      setModalOpen(false);
    } catch (error) {
      console.error("Failed to save tag offer:", error);
      toast.error(error.response?.data?.message || "Could not save tag offer.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleHeader = async (offer) => {
    try {
      const { data } = await api.put(`/tag-offers/${offer.id}`, {
        ...offer,
        show_in_header: !offer.show_in_header,
      });
      setOffers((prev) => prev.map((item) => (item.id === offer.id ? data : item)));
      toast.success(
        data.show_in_header ? "Offer enabled in website header." : "Offer hidden from website header.",
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update offer.");
    }
  };

  const handleDelete = async (offer) => {
    if (!window.confirm(`Delete tag offer "${offer.title}"?`)) return;
    try {
      await api.delete(`/tag-offers/${offer.id}`);
      setOffers((prev) => prev.filter((item) => item.id !== offer.id));
      toast.success("Tag offer deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete tag offer.");
    }
  };

  const activeHeaderOffers = offers.filter((o) => o.status === "Active" && o.show_in_header);

  return (
    <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <Link
            to="/admin/settings"
            className="inline-flex items-center gap-2 text-xs font-bold text-emerald-100/80 transition hover:text-white"
          >
            <FiArrowLeft /> Back to Settings
          </Link>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Website Header & Promotions
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Tag Offers Management</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Create tag promotions, set discount percentages, and pick which offers appear in the website header bar.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E] sm:self-auto"
        >
          <FiPlus />
          Add Tag Offer
        </button>
      </div>

      {/* Live Website Header Preview */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs">
        <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <FiEye className="text-[#004D40]" /> Website Header Ticker Preview
        </p>
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#002F28] px-4 py-3 text-xs font-semibold text-white">
          {activeHeaderOffers.length === 0 ? (
            <span className="text-emerald-100/70">
              No active header tag offers selected (website shows default DriveNow announcements).
            </span>
          ) : (
            activeHeaderOffers.map((offer) => (
              <span key={offer.id} className="inline-flex items-center gap-2">
                <span className="rounded bg-[#D4A017] px-2 py-0.5 text-[10px] font-black text-[#002F28]">
                  {offer.badge_text || `${offer.discount_percentage}% OFF`}
                </span>
                <span>{offer.title}</span>
                {offer.coupon_code && (
                  <span className="font-mono text-[#F5C45E]">({offer.coupon_code})</span>
                )}
              </span>
            ))
          )}
        </div>
      </div>

      {/* Offers Grid */}
      {loading ? (
        <div className="rounded-2xl border border-[#E2E8E5] bg-white py-20 text-center text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading tag offers...
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8E5] bg-white px-6 py-16 text-center text-sm text-slate-400">
          No tag offers created yet. Click &ldquo;Add Tag Offer&rdquo; to publish a header promotion.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((offer) => (
            <article
              key={offer.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-800">
                    <FiPercent /> {offer.discount_percentage}% OFF
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      offer.status === "Active"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {offer.status}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-extrabold text-slate-800">{offer.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Category: {offer.target_category}
                  {offer.coupon_code ? ` · Code: ${offer.coupon_code}` : ""}
                </p>
                {(offer.start_date || offer.end_date) && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {offer.start_date || "Now"} → {offer.end_date || "Ongoing"}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(offer.show_in_header)}
                    onChange={() => void handleToggleHeader(offer)}
                    className="h-4 w-4 accent-[#004D40]"
                  />
                  Show in Header
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(offer)}
                    aria-label={`Edit ${offer.title}`}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-[#004D40] hover:text-[#004D40]"
                  >
                    <FiEdit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(offer)}
                    aria-label={`Delete ${offer.title}`}
                    className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-800">
                  {editingId ? "Edit Tag Offer" : "Add Tag Offer"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close tag offer modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <FiX size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Offer Title
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                    placeholder="Flat 15% Off Airport Transfers"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Header Badge
                    </label>
                    <input
                      type="text"
                      value={form.badge_text}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, badge_text: event.target.value }))
                      }
                      placeholder="HOT DEAL"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Discount (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={form.discount_percentage}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, discount_percentage: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Target Category
                    </label>
                    <select
                      value={form.target_category}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, target_category: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      {TARGET_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Linked Coupon Code
                    </label>
                    <input
                      type="text"
                      value={form.coupon_code}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          coupon_code: event.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="AIRPORT15"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, start_date: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">End Date</label>
                    <input
                      type="date"
                      value={form.end_date}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, end_date: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#F8FAF9] px-4 py-3 text-xs font-bold text-slate-700">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(form.show_in_header)}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, show_in_header: event.target.checked }))
                      }
                      className="h-4 w-4 accent-[#004D40]"
                    />
                    Show in Website Header
                  </label>

                  <select
                    value={form.status}
                    onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
                    aria-label="Offer status"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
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
                    {saving ? "Saving..." : editingId ? "Update Offer" : "Save Offer"}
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

export default TagOffers;
