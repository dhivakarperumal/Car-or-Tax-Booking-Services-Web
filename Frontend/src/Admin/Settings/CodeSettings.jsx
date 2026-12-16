import { useEffect, useState } from "react";
import { FiArrowLeft, FiHash, FiSave } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import api from "../../api";

const CODE_TYPES = [
  { key: "product", label: "Dress / Product" },
  { key: "tackOrder", label: "Order" },
  { key: "billing", label: "Billing" },
  { key: "customer", label: "Customer" },
  { key: "category", label: "Category" },
  { key: "fabric", label: "Fabric / Material" }
];

function getSettingsPayload(settings) {
  return {
    ...settings,
    codes: Object.fromEntries(CODE_TYPES.map(({ key }) => [
      key,
      { ...settings.codes[key], digits: Number(settings.codes[key].digits) }
    ]))
  };
}

const CodeSettings = () => {
  const [settings, setSettings] = useState(null);
  const [savedSettings, setSavedSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/code-settings")
      .then(({ data }) => {
        if (active) {
          setSettings(data);
          setSavedSettings(data);
        }
      })
      .catch((error) => {
        console.error("Failed to load code settings:", error);
        toast.error(error.response?.data?.message || "Could not load code settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const updateSetting = (field, value) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const updateCode = (key, field, value) => {
    setSettings((current) => ({
      ...current,
      codes: {
        ...current.codes,
        [key]: { ...current.codes[key], [field]: value }
      }
    }));
  };

  const hasChanges = settings && savedSettings
    ? JSON.stringify(getSettingsPayload(settings)) !== JSON.stringify(getSettingsPayload(savedSettings))
    : false;

  const saveSettings = async (event) => {
    event.preventDefault();
    if (!settings || saving || !hasChanges) return;
    setSaving(true);
    try {
      const payload = getSettingsPayload(settings);
      const { data } = await api.put("/code-settings", payload);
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
    <main className="mx-auto max-w-5xl space-y-6">
      <header className="rounded-2xl bg-gradient-to-r from-[var(--brand-primary-dark)] via-[var(--brand-primary-dark)] to-[var(--brand-primary)] px-5 py-6 text-[var(--brand-surface)] shadow-lg sm:px-7">
        <Link to="/admin/settings" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-surface)]/80 transition hover:text-[var(--brand-surface)]">
          <FiArrowLeft /> All Settings
        </Link>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-[var(--brand-gold-light)]">Admin preferences</p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">Code Generation</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--brand-surface)]/75">Configure and preview the saved prefix, separator, and sequence length for each record type.</p>
      </header>

      <form onSubmit={saveSettings} className="space-y-6 rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-surface)] p-5 shadow-sm sm:p-7">
        {loading ? (
          <p className="text-sm text-[var(--brand-muted)]">Loading code settings...</p>
        ) : settings ? (
          <>
            <section className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-[var(--brand-text)]">
                Shop prefix
                <input
                  value={settings.shopPrefix}
                  onChange={(event) => updateSetting("shopPrefix", event.target.value.toUpperCase())}
                  maxLength={10}
                  required
                  className="mt-2 block w-full rounded-xl border border-[var(--brand-border)] bg-[var(--brand-surface)] px-4 py-3 text-sm font-normal uppercase text-[var(--brand-text)] outline-none focus:border-[var(--brand-primary)] focus:bg-[var(--brand-surface)] focus:ring-2 focus:ring-[var(--brand-primary)]"
                />
                <span className="mt-1 block text-xs font-normal text-[var(--brand-muted)]">Defaults to the first two characters of your shop name.</span>
              </label>
              <label className="block text-sm font-semibold text-[var(--brand-text)]">
                Separator
                <select
                  value={settings.separator}
                  onChange={(event) => updateSetting("separator", event.target.value)}
                  className="mt-2 block w-full rounded-xl border border-[var(--brand-border)] bg-[var(--brand-surface)] px-4 py-3 text-sm font-normal text-[var(--brand-text)] outline-none focus:border-[var(--brand-primary)] focus:bg-[var(--brand-surface)] focus:ring-2 focus:ring-[var(--brand-primary)]"
                >
                  <option value="-">Hyphen (-)</option>
                  <option value="_">Underscore (_)</option>
                  <option value="/">Slash (/)</option>
                </select>
              </label>
            </section>

            <section className="overflow-x-auto rounded-xl border border-[var(--brand-border)]">
              <div className="min-w-[540px]">
                <div className="grid grid-cols-[minmax(100px,1fr)_minmax(90px,1fr)_minmax(90px,1fr)_minmax(150px,1.3fr)] gap-3 bg-[var(--brand-surface)] px-4 py-3 text-xs font-bold uppercase tracking-wide text-[var(--brand-muted)]">
                  <span>Record type</span>
                  <span>Type code</span>
                  <span>Number length</span>
                  <span>Example</span>
                </div>
                {CODE_TYPES.map(({ key, label }) => {
                  const config = settings.codes[key];
                  const preview = [
                    settings.shopPrefix || "CB",
                    config.prefix || "VH",
                    "1".padStart(Number(config.digits) || 3, "0")
                  ].join(settings.separator);
                  return (
                    <div key={key} className="grid grid-cols-[minmax(100px,1fr)_minmax(90px,1fr)_minmax(90px,1fr)_minmax(150px,1.3fr)] items-center gap-3 border-t border-[var(--brand-surface)] px-4 py-3">
                      <span className="text-sm font-bold text-[var(--brand-text)]">{label}</span>
                      <input
                        aria-label={`${label} type code`}
                        value={config.prefix}
                        onChange={(event) => updateCode(key, "prefix", event.target.value.toUpperCase())}
                        maxLength={12}
                        required
                        className="min-w-0 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-surface)] px-3 py-2 text-sm uppercase outline-none focus:border-[var(--brand-primary)] focus:ring-2 focus:ring-[var(--brand-primary)]"
                      />
                      <input
                        aria-label={`${label} number length`}
                        type="number"
                        min="1"
                        max="8"
                        value={config.digits}
                        onChange={(event) => updateCode(key, "digits", event.target.value)}
                        required
                        className="min-w-0 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)] focus:ring-2 focus:ring-[var(--brand-primary)]"
                      />
                      <span className="flex items-center gap-2 truncate rounded-lg bg-[var(--brand-primary)]/10 px-3 py-2 font-mono text-sm font-bold text-[var(--brand-primary-dark)]">
                        <FiHash className="shrink-0" /> {preview}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="flex justify-end border-t border-[var(--brand-surface)] pt-5">
              <button type="submit" disabled={saving || !hasChanges} className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary-dark)] px-5 py-3 text-sm font-bold text-[var(--brand-surface)] shadow-sm transition hover:bg-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50">
                <FiSave /> {saving ? "Saving..." : "Save Code Settings"}
              </button>
            </div>
          </>
        ) : (
          <p role="alert" className="text-sm text-[var(--brand-danger)]">Code settings could not be loaded.</p>
        )}
      </form>
    </main>
  );
};

export default CodeSettings;
