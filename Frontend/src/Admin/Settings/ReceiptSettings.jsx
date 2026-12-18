import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  FiArrowLeft,
  FiImage,
  FiPrinter,
  FiSave,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";

const ReceiptSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/receipt-settings")
      .then(({ data }) => {
        if (active) setForm(data);
      })
      .catch((error) => {
        console.error("Failed to load receipt settings:", error);
        toast.error(error.response?.data?.message || "Could not load receipt settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const payload = new FormData();
    payload.append("image", file);
    setUploadingLogo(true);
    try {
      const { data } = await api.post("/uploads/image", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setForm((prev) => ({ ...prev, logoUrl: data.url }));
      toast.success("Logo uploaded.");
    } catch (error) {
      console.error("Failed to upload receipt logo:", error);
      toast.error(error.response?.data?.message || "Could not upload logo.");
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    setSaving(true);
    try {
      const { data } = await api.put("/receipt-settings", form);
      setForm(data);
      toast.success("Receipt settings saved.");
    } catch (error) {
      console.error("Failed to save receipt settings:", error);
      toast.error(error.response?.data?.message || "Could not save receipt settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm">
        <Link
          to="/admin/settings"
          className="inline-flex items-center gap-2 text-xs font-bold text-emerald-100/80 transition hover:text-white"
        >
          <FiArrowLeft /> Back to Settings
        </Link>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
          Billing & Invoices
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Receipt Settings</h1>
        <p className="mt-1 text-sm text-emerald-100/85">
          Configure the logo, business name, contact info, address, and footer printed on booking receipts.
        </p>
      </div>

      {loading || !form ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white py-28">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading Receipt Settings...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Form */}
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-7"
          >
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Receipt Logo
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {form.logoUrl ? (
                    <img
                      src={resolveMediaUrl(form.logoUrl)}
                      alt="Receipt logo"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <FiImage className="text-xl text-slate-400" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#F8FAF9]">
                    <FiUpload />
                    {uploadingLogo ? "Uploading..." : "Upload Logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {form.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, logoUrl: "" }))}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <FiTrash2 /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Business / Shop Name
                </label>
                <input
                  type="text"
                  required
                  readOnly
                  value={form.businessName}
                  title="Taken automatically from the logged-in agency/user account"
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-bold text-slate-700 outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">Automatically taken from your logged-in agency/account name.</p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Tagline</label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(event) => setForm((prev) => ({ ...prev, tagline: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Contact Phone
                </label>
                <input
                  type="text"
                  readOnly
                  value={form.phone}
                  title="Taken automatically from the logged-in account"
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-medium text-slate-700 outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">Automatically taken from your logged-in account mobile number.</p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Website</label>
                <input
                  type="text"
                  value={form.website}
                  onChange={(event) => setForm((prev) => ({ ...prev, website: event.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  GSTIN / Tax ID
                </label>
                <input
                  type="text"
                  value={form.gstin}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, gstin: event.target.value.toUpperCase() }))
                  }
                  placeholder="Optional e.g. 33AAACD1234E1Z5"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono uppercase text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Registered Address
              </label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Receipt Footer Message
              </label>
              <textarea
                rows={2}
                value={form.footerNote}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, footerNote: event.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap gap-5 rounded-xl bg-[#F8FAF9] p-4 text-xs font-bold text-slate-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.showGstBreakdown)}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, showGstBreakdown: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[#004D40]"
                />
                Show GST (18%) Breakdown
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.showDepositLine)}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, showDepositLine: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[#004D40]"
                />
                Show Refundable Deposit Line
              </label>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
              >
                <FiSave />
                {saving ? "Saving..." : "Save Receipt Settings"}
              </button>
            </div>
          </form>

          {/* Live Receipt Preview */}
          <aside className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Bill Preview
              </h2>
              <FiPrinter className="text-[#004D40]" />
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 bg-[#FAFBF9] p-5 text-xs text-slate-700">
              <div className="border-b border-slate-200 pb-4 text-center">
                {form.logoUrl && (
                  <img
                    src={resolveMediaUrl(form.logoUrl)}
                    alt="Preview logo"
                    className="mx-auto mb-2 h-12 object-contain"
                  />
                )}
                <h3 className="text-base font-black text-[#002F28]">
                  {form.businessName || "DriveNow Car & Taxi Booking"}
                </h3>
                {form.tagline && <p className="mt-0.5 text-[11px] text-slate-500">{form.tagline}</p>}
                {form.address && <p className="mt-1 text-[11px] text-slate-500">{form.address}</p>}
                <p className="mt-1 text-[11px] text-slate-500">
                  {[form.phone, form.email].filter(Boolean).join(" · ")}
                </p>
                {form.gstin && (
                  <p className="mt-1 font-mono text-[11px] font-bold text-slate-600">
                    GSTIN: {form.gstin}
                  </p>
                )}
              </div>

              <div className="space-y-2 border-b border-slate-200 py-3">
                <div className="flex justify-between">
                  <span>Booking #DN-00042 (2 Days)</span>
                  <span className="font-bold">₹4,000</span>
                </div>
                {form.showGstBreakdown && (
                  <div className="flex justify-between text-slate-500">
                    <span>GST (18%)</span>
                    <span>₹720</span>
                  </div>
                )}
                {form.showDepositLine && (
                  <div className="flex justify-between text-slate-500">
                    <span>Security Deposit (Refundable)</span>
                    <span>₹1,000</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between py-3 text-sm font-black text-[#004D40]">
                <span>Total Payable</span>
                <span>
                  ₹
                  {(
                    4000 +
                    (form.showGstBreakdown ? 720 : 0) +
                    (form.showDepositLine ? 1000 : 0)
                  ).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="border-t border-slate-200 pt-3 text-center text-[11px] italic text-slate-500">
                {form.footerNote || "Thank you for riding with us!"}
                {form.website && <p className="mt-1 not-italic font-semibold">{form.website}</p>}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default ReceiptSettings;
