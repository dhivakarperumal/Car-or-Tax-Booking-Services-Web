import { useEffect, useState } from "react";
import { FiArrowLeft, FiHash, FiRotateCcw, FiSave } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

const ADMIN_CODE_TYPES = [
  { key: "vehicle", label: "Vehicle", hint: "Fleet catalog units" },
  { key: "booking", label: "Booking", hint: "Ride & rental reservations" },
  { key: "customer", label: "Customer", hint: "Registered riders" },
  { key: "category", label: "Category", hint: "Vehicle segments" },
  { key: "driver", label: "Driver", hint: "Chauffeurs & staff" },
  { key: "expense", label: "Expense / Billing", hint: "Operating costs & invoices" },
  { key: "banner", label: "Banner", hint: "Promotional banners" },
  { key: "video", label: "Video", hint: "Fleet and promotional videos" },
  { key: "review", label: "Review", hint: "Customer feedback" },
];

const SUPERADMIN_CODE_TYPES = [
  { key: "agency", label: "Fleet Agency", hint: "Registered fleet agencies" },
  { key: "subscriptionPlan", label: "Subscription Plan", hint: "Super Admin plan catalog" },
  { key: "payment", label: "Payment", hint: "Agency subscription payments" },
];

function getSettingsPayload(settings, codeTypes) {
  return {
    ...settings,
    codes: Object.fromEntries(
      codeTypes.map(({ key }) => [
        key,
        { ...settings.codes[key], digits: Number(settings.codes[key].digits) },
      ]),
    ),
  };
}

const CodeSettings = ({ backTo = "/admin/settings", scope = "admin" }) => {
  const codeTypes = scope === "superadmin" ? SUPERADMIN_CODE_TYPES : ADMIN_CODE_TYPES;
  const [settings, setSettings] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadedScope, setLoadedScope] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/code-settings", { params: { scope } })
      .then(({ data }) => {
        if (active) {
          setSettings(data);
          setSavedSettings(data);
          setLoadedScope(scope);
        }
      })
      .catch((error) => {
        console.error("Failed to load code settings:", error);
        toast.error(error.response?.data?.message || "Could not load code settings.");
        if (active) {
          setSettings(null);
          setSavedSettings(null);
          setLoadedScope(scope);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scope]);

  const updateSetting = (field, value) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const updateCode = (key, field, value) => {
    setSettings((current) => ({
      ...current,
      codes: {
        ...current.codes,
        [key]: { ...current.codes[key], [field]: value },
      },
    }));
  };

  const hasChanges =
    loadedScope === scope && settings && savedSettings
      ? JSON.stringify(getSettingsPayload(settings, codeTypes)) !==
        JSON.stringify(getSettingsPayload(savedSettings, codeTypes))
      : false;

  const handleReset = () => {
    if (savedSettings) {
      setSettings(savedSettings);
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    if (!settings || saving || !hasChanges) return;
    setSaving(true);
    try {
      const payload = getSettingsPayload(settings, codeTypes);
      const { data } = await api.put("/code-settings", payload, { params: { scope } });
      setSettings(data);
      setSavedSettings(data);
      toast.success("Code settings updated successfully.");
    } catch (error) {
      console.error("Failed to save code settings:", error);
      toast.error(error.response?.data?.message || "Could not save code settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm">
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 text-xs font-bold text-emerald-100/80 transition hover:text-white"
        >
          <FiArrowLeft /> Back to Settings
        </Link>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
          Record Identifiers
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Code Generation</h1>
        <p className="mt-1 text-sm text-emerald-100/85">
          {scope === "superadmin"
            ? "Customize identifiers for fleet agencies, subscription plans, and payments."
            : "Customize the business prefix, record type codes, separators, and sequence padding for new records."}
        </p>
      </div>

      {/* Main Card */}
      <form
        onSubmit={saveSettings}
        className="space-y-6 rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs"
      >
        {loading || loadedScope !== scope ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Loading Code Settings...
            </p>
          </div>
        ) : settings ? (
          <>
            {/* Prefix & Separator */}
            <section className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Business / Brand Prefix
                </label>
                <input
                  value={settings.shopPrefix || ""}
                  onChange={(event) =>
                    updateSetting("shopPrefix", event.target.value.toUpperCase())
                  }
                  maxLength={10}
                  required
                  placeholder="CB"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-sm font-bold uppercase text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                />
                <p className="mt-1.5 text-xs text-slate-400">
                  1–10 alphanumeric characters (e.g. DN or CB).
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Code Separator
                </label>
                <select
                  value={settings.separator || "-"}
                  onChange={(event) => updateSetting("separator", event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                >
                  <option value="-">Hyphen (-)</option>
                  <option value="_">Underscore (_)</option>
                  <option value="/">Slash (/)</option>
                </select>
                <p className="mt-1.5 text-xs text-slate-400">
                  Character placed between prefix, type code, and sequence number.
                </p>
              </div>
            </section>

            {/* Record Types Table */}
            <section className="overflow-hidden rounded-2xl border border-[#E2E8E5]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                        Record Type
                      </th>
                      <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                        Type Code
                      </th>
                      <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                        Number Length
                      </th>
                      <th className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                        Live Example
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {codeTypes.map(({ key, label, hint }) => {
                      const config = settings.codes?.[key] || { prefix: "XX", digits: 3 };
                      const preview = [
                        settings.shopPrefix || "CB",
                        config.prefix || "XX",
                        "1".padStart(Math.min(8, Math.max(1, Number(config.digits) || 3)), "0"),
                      ].join(settings.separator || "-");

                      return (
                        <tr key={key} className="hover:bg-[#F8FAF9]">
                          <td className="px-5 py-3.5">
                            <p className="font-bold text-slate-800">{label}</p>
                            <p className="text-[11px] text-slate-400">{hint}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <input
                              aria-label={`${label} type code`}
                              value={config.prefix}
                              onChange={(event) =>
                                updateCode(key, "prefix", event.target.value.toUpperCase())
                              }
                              maxLength={12}
                              required
                              className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-bold uppercase text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <input
                              aria-label={`${label} number length`}
                              type="number"
                              min="1"
                              max="8"
                              value={config.digits}
                              onChange={(event) => updateCode(key, "digits", event.target.value)}
                              required
                              className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                            />
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="inline-flex items-center gap-2 rounded-xl border border-[#004D40]/15 bg-[#F8FAF9] px-3 py-1.5 font-mono text-xs font-extrabold text-[#004D40]">
                              <FiHash className="shrink-0 text-[#0F766E]" />
                              {preview}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <p className="text-xs text-slate-400">
                {scope === "superadmin"
                  ? "Existing agency, plan, and payment codes are migrated once; future changes apply to new records."
                  : "Changes apply to newly generated codes. Existing records keep their original IDs."}
              </p>

              <div className="flex items-center gap-2.5">
                {hasChanges && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    <FiRotateCcw size={14} />
                    Reset
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || !hasChanges}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FiSave size={14} />
                  {saving ? "Saving..." : "Save Code Settings"}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            Code settings could not be loaded. Please check your connection and try again.
          </div>
        )}
      </form>
    </div>
  );
};

export default CodeSettings;
