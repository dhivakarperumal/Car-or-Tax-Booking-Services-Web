import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { FiArrowLeft, FiCheckCircle, FiFileText, FiPercent, FiSave } from "react-icons/fi";
import api from "../../api";

const GST_SLABS = [
  { rate: 0, label: "0% Exempt", note: "Tax-exempt / zero-rated bookings" },
  { rate: 5, label: "5% Economy / Cab", note: "Standard passenger cab slab" },
  { rate: 12, label: "12% Standard Rental", note: "Mid-tier rental packages" },
  { rate: 18, label: "18% Commercial Fleet", note: "Default self-drive & corporate GST" },
  { rate: 28, label: "28% Luxury / SUV", note: "Premium & luxury vehicle slab" },
];

const GstSettings = () => {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/gst-settings")
      .then(({ data }) => {
        if (active) setForm(data);
      })
      .catch((error) => {
        console.error("Failed to load GST settings:", error);
        toast.error(error.response?.data?.message || "Could not load GST settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const preview = useMemo(() => {
    const sampleBase = 2000;
    if (!form) return { base: sampleBase, gst: 0, cgst: 0, sgst: 0, total: sampleBase, rate: 0 };
    const rate = form.gstEnabled ? Math.max(0, Number(form.gstPercentage || 0)) : 0;
    const gst =
      rate > 0
        ? form.taxMode === "Inclusive"
          ? Math.round(sampleBase - sampleBase / (1 + rate / 100))
          : Math.round((sampleBase * rate) / 100)
        : 0;
    const cgst = form.splitCgstSgst ? Math.round(gst / 2) : 0;
    const sgst = form.splitCgstSgst ? gst - cgst : 0;
    const total = form.taxMode === "Inclusive" ? sampleBase : sampleBase + gst;
    return { base: sampleBase, gst, cgst, sgst, total, rate };
  }, [form]);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form || saving) return;

    setSaving(true);
    try {
      const { data } = await api.put("/gst-settings", form);
      setForm(data);
      toast.success("GST & tax settings saved.");
    } catch (error) {
      console.error("Failed to save GST settings:", error);
      toast.error(error.response?.data?.message || "Could not save GST settings.");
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
          Taxation & Compliance
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">GST & Tax Settings</h1>
        <p className="mt-1 text-sm text-emerald-100/85">
          Configure GST slabs, exclusive/inclusive pricing mode, CGST/SGST splits, and SAC code for bookings.
        </p>
      </div>

      {loading || !form ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white py-28">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading GST Configuration...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSave}
            className="space-y-6 rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-8"
          >
            {/* Enable GST Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-4">
              <div>
                <h2 className="text-sm font-extrabold text-slate-800">Enable GST on Bookings</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Apply Goods & Services Tax automatically during customer checkout and billing.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(form.gstEnabled)}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      gstEnabled: event.target.checked,
                      gstPercentage: event.target.checked && Number(prev.gstPercentage) === 0 ? 18 : prev.gstPercentage,
                    }))
                  }
                  className="h-5 w-5 accent-[#004D40]"
                />
                <span className="text-xs font-extrabold uppercase text-[#004D40]">
                  {form.gstEnabled ? "Enabled" : "Disabled"}
                </span>
              </label>
            </div>

            {/* GST Slab Option Cards */}
            <div className={form.gstEnabled ? "" : "pointer-events-none opacity-50"}>
              <label className="mb-3 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Select GST Rate Slab
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {GST_SLABS.map((slab) => {
                  const selected = Number(form.gstPercentage) === slab.rate;
                  return (
                    <button
                      type="button"
                      key={slab.rate}
                      onClick={() => setForm((prev) => ({ ...prev, gstPercentage: slab.rate }))}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-[#004D40] bg-[#004D40]/5 ring-2 ring-[#004D40]/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm font-black text-slate-800">{slab.label}</span>
                        {selected && <FiCheckCircle className="text-[#004D40]" />}
                      </div>
                      <span className="mt-1 text-[11px] text-slate-500">{slab.note}</span>
                    </button>
                  );
                })}

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <label className="block text-xs font-bold text-slate-600">
                    Custom GST Rate (%)
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <FiPercent className="text-[#004D40]" />
                    <input
                      type="number"
                      min="0"
                      max="50"
                      step="0.5"
                      value={form.gstPercentage}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, gstPercentage: event.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Tax Mode Option Cards */}
            <div className={form.gstEnabled ? "" : "pointer-events-none opacity-50"}>
              <label className="mb-3 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Tax Calculation Mode
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    value: "Exclusive",
                    title: "Exclusive (Add GST on top)",
                    desc: "GST is calculated on the rental subtotal and added to total payable.",
                  },
                  {
                    value: "Inclusive",
                    title: "Inclusive (Included in fare)",
                    desc: "GST is extracted from the listed fare without increasing the base price.",
                  },
                ].map((mode) => {
                  const selected = form.taxMode === mode.value;
                  return (
                    <button
                      type="button"
                      key={mode.value}
                      onClick={() => setForm((prev) => ({ ...prev, taxMode: mode.value }))}
                      className={`rounded-xl border p-4 text-left transition ${
                        selected
                          ? "border-[#004D40] bg-[#004D40]/5 ring-2 ring-[#004D40]/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold text-slate-800">{mode.title}</span>
                        {selected && <FiCheckCircle className="text-[#004D40]" />}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{mode.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* GSTIN, SAC & Taxable Options */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Company GSTIN (Optional)
                </label>
                <input
                  type="text"
                  value={form.gstin || ""}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, gstin: event.target.value.toUpperCase() }))
                  }
                  placeholder="e.g. 33AAACD1234E1Z5"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  SAC Code (Rental / Taxi)
                </label>
                <input
                  type="text"
                  value={form.sacCode || "996601"}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, sacCode: event.target.value }))
                  }
                  placeholder="996601"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 rounded-xl bg-[#F8FAF9] p-4 text-xs font-bold text-slate-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.splitCgstSgst)}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, splitCgstSgst: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[#004D40]"
                />
                Split into CGST + SGST (50/50)
              </label>

              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.applyOnDriver)}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, applyOnDriver: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[#004D40]"
                />
                Apply GST on Chauffeur Charges
              </label>

              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.applyOnAccessories)}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, applyOnAccessories: event.target.checked }))
                  }
                  className="h-4 w-4 accent-[#004D40]"
                />
                Apply GST on Extra Accessories
              </label>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
              >
                <FiSave />
                {saving ? "Saving..." : "Save GST Options"}
              </button>
            </div>
          </form>

          {/* Live GST Calculation Preview */}
          <aside className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Sample Fare Preview
              </h2>
              <FiFileText className="text-[#004D40]" />
            </div>

            <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-[#FAFBF9] p-4 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>Sample Rental Fare</span>
                <span className="font-bold">₹{preview.base.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Tax Mode</span>
                <span className="font-bold">{form.gstEnabled ? form.taxMode : "Disabled"}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  GST ({preview.rate}%{form.taxMode === "Inclusive" && form.gstEnabled ? " incl." : ""})
                </span>
                <span className="font-bold">₹{preview.gst.toLocaleString("en-IN")}</span>
              </div>
              {form.splitCgstSgst && form.gstEnabled && preview.rate > 0 && (
                <>
                  <div className="flex justify-between pl-3 text-[11px] text-slate-500">
                    <span>CGST ({preview.rate / 2}%)</span>
                    <span>₹{preview.cgst.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between pl-3 text-[11px] text-slate-500">
                    <span>SGST ({preview.rate / 2}%)</span>
                    <span>₹{preview.sgst.toLocaleString("en-IN")}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-black text-[#004D40]">
                <span>Customer Total</span>
                <span>₹{preview.total.toLocaleString("en-IN")}</span>
              </div>
              {form.sacCode && (
                <p className="pt-1 font-mono text-[11px] text-slate-400">SAC: {form.sacCode}</p>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default GstSettings;
