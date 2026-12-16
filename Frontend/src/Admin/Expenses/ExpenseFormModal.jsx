import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import { CheckCircle2, Receipt, UploadCloud, X } from "lucide-react";
import api from "../../api";
import { formatMoney } from "./expenseUtils";

const createDefaultForm = () => ({
  expenseCode: "EXP001",
  expenseDate: new Date().toISOString().slice(0, 10),
  title: "",
  categoryId: "",
  subcategoryId: "",
  vehicleId: "",
  driverId: "",
  bookingId: "",
  branch: "Chennai Central Hub",
  amount: "",
  taxAmount: "0",
  paymentMethod: "Bank Transfer",
  paymentStatus: "Unpaid",
  paidAmount: "",
  paidBy: "",
  vendorId: "",
  transactionReference: "",
  description: "",
  documentUrl: "",
  approvalStatus: "Pending",
  approvedBy: "",
  internalNotes: "",
});

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white";
const labelClass = "mb-1 block text-xs font-bold text-slate-600";

function ExpenseFormModal({
  open,
  onClose,
  onSuccess,
  categories,
  vehicles,
  drivers,
  vendors,
}) {
  const [form, setForm] = useState(createDefaultForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    api.get("/expenses/next-code")
      .then(({ data }) => {
        if (active && data?.expenseCode) {
          setForm((prev) => ({ ...prev, expenseCode: data.expenseCode }));
        }
      })
      .catch((error) => {
        console.error("Could not preview the expense code:", error);
        toast.error(error.response?.data?.message || "Could not generate an expense code.");
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const selectedCategory = categories.find((c) => String(c.id) === String(form.categoryId));
  const subcategories = selectedCategory?.subcategories || [];
  const totalAmount = (Number(form.amount) || 0) + (Number(form.taxAmount) || 0);

  const handleDocumentUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const payload = new FormData();
    payload.append("document", file);
    setUploading(true);
    try {
      const { data } = await api.post("/uploads/document", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data?.url) {
        setForm((prev) => ({ ...prev, documentUrl: data.url }));
        toast.success("Bill / Invoice uploaded.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not upload document.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.categoryId || !(Number(form.amount) > 0)) {
      toast.error("Provide expense title, category, and a valid amount.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post("/expenses", {
        ...form,
        categoryId: Number(form.categoryId),
        subcategoryId: form.subcategoryId ? Number(form.subcategoryId) : null,
        vehicleId: form.vehicleId ? Number(form.vehicleId) : null,
        driverId: form.driverId ? Number(form.driverId) : null,
        vendorId: form.vendorId ? Number(form.vendorId) : null,
        amount: Number(form.amount),
        taxAmount: Number(form.taxAmount) || 0,
        paidAmount: form.paymentStatus === "Partially Paid" ? Number(form.paidAmount) || 0 : undefined,
      });
      toast.success(`Expense ${data.expense_code || form.expenseCode} recorded.`);
      setForm(createDefaultForm());
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save expense.");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={() => !saving && onClose()}
      />
      <div className="relative z-10 max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-[#F5C45E]">
              <Receipt size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#F5C45E]">
                ID: {form.expenseCode}
              </p>
              <h2 className="text-lg font-extrabold">Add New Expense</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-4 p-6 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Expense ID (Auto)</label>
            <input
              type="text"
              readOnly
              value={form.expenseCode}
              className={`${inputClass} bg-slate-100 text-[#004D40]`}
            />
          </div>

          <div>
            <label className={labelClass}>Expense Date *</label>
            <input
              required
              type="date"
              value={form.expenseDate}
              onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Expense Title *</label>
            <input
              required
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Diesel refill for Innova Crysta / Brake pad replacement"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Category *</label>
            <select
              required
              value={form.categoryId}
              onChange={(e) =>
                setForm((p) => ({ ...p, categoryId: e.target.value, subcategoryId: "" }))
              }
              className={inputClass}
            >
              <option value="">Select Category</option>
              {categories
                .filter((c) => c.status === "Active")
                .map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Subcategory</label>
            <select
              value={form.subcategoryId}
              onChange={(e) => setForm((p) => ({ ...p, subcategoryId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Select Subcategory (Optional)</option>
              {subcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Linked Vehicle</label>
            <select
              value={form.vehicleId}
              onChange={(e) => setForm((p) => ({ ...p, vehicleId: e.target.value }))}
              className={inputClass}
            >
              <option value="">General / No Vehicle</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name || [v.brand, v.model].filter(Boolean).join(" ")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Linked Driver</label>
            <select
              value={form.driverId}
              onChange={(e) => setForm((p) => ({ ...p, driverId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Company / No Driver</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.driverCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Booking ID (Optional)</label>
            <input
              type="text"
              value={form.bookingId}
              onChange={(e) => setForm((p) => ({ ...p, bookingId: e.target.value }))}
              placeholder="e.g. DN-..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Branch</label>
            <input
              type="text"
              value={form.branch}
              onChange={(e) => setForm((p) => ({ ...p, branch: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Amount (₹) *</label>
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              className={inputClass}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                GST / Tax (₹)
              </label>
              <div className="flex items-center gap-1">
                {[0, 5, 12, 18, 28].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      const base = Number(form.amount || 0);
                      const computed = ((base * pct) / 100).toFixed(2);
                      setForm((p) => ({ ...p, taxAmount: computed }));
                    }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.taxAmount}
              onChange={(e) => setForm((p) => ({ ...p, taxAmount: e.target.value }))}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#004D40]">
              Calculated Total Amount (Amount + Tax)
            </span>
            <span className="text-lg font-black text-[#004D40]">{formatMoney(totalAmount)}</span>
          </div>

          <div>
            <label className={labelClass}>Payment Method</label>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className={inputClass}
            >
              <option>Bank Transfer</option>
              <option>UPI</option>
              <option>Corporate Card</option>
              <option>Cash</option>
              <option>Cheque</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>Payment Status</label>
            <select
              value={form.paymentStatus}
              onChange={(e) => setForm((p) => ({ ...p, paymentStatus: e.target.value }))}
              className={inputClass}
            >
              <option value="Unpaid">Unpaid</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
            </select>
          </div>

          {form.paymentStatus === "Partially Paid" && (
            <div>
              <label className={labelClass}>Paid Amount (₹)</label>
              <input
                type="number"
                min="0"
                max={totalAmount}
                step="0.01"
                value={form.paidAmount}
                onChange={(e) => setForm((p) => ({ ...p, paidAmount: e.target.value }))}
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label className={labelClass}>Vendor</label>
            <select
              value={form.vendorId}
              onChange={(e) => setForm((p) => ({ ...p, vendorId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Select Vendor (Optional)</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name} ({vendor.vendor_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Paid By</label>
            <input
              type="text"
              value={form.paidBy}
              onChange={(e) => setForm((p) => ({ ...p, paidBy: e.target.value }))}
              placeholder="e.g. Finance Desk / Dispatch Lead"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Transaction Reference</label>
            <input
              type="text"
              value={form.transactionReference}
              onChange={(e) => setForm((p) => ({ ...p, transactionReference: e.target.value }))}
              placeholder="UTR / UPI / Receipt Ref"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Approval Status</label>
            <select
              value={form.approvalStatus}
              onChange={(e) => setForm((p) => ({ ...p, approvalStatus: e.target.value }))}
              className={inputClass}
            >
              <option value="Pending">Pending Approval</option>
              <option value="Approved">Approved</option>
            </select>
          </div>

          {form.approvalStatus === "Approved" && (
            <div>
              <label className={labelClass}>Approved By</label>
              <input
                type="text"
                value={form.approvedBy}
                onChange={(e) => setForm((p) => ({ ...p, approvedBy: e.target.value }))}
                placeholder="Admin Manager"
                className={inputClass}
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className={labelClass}>Bill / Invoice Upload</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#004D40]/45 bg-emerald-50/40 px-4 py-2.5 text-xs font-bold text-[#004D40] hover:bg-emerald-50">
                <UploadCloud size={15} />
                {uploading ? "Uploading..." : form.documentUrl ? "Replace Bill / Invoice" : "Upload Bill (JPG/PNG/PDF)"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleDocumentUpload}
                  className="hidden"
                />
              </label>
              {form.documentUrl && (
                <span className="text-xs font-bold text-[#0F766E]">Document attached ✓</span>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Purpose and trip details..."
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Internal Notes</label>
            <textarea
              rows={2}
              value={form.internalNotes}
              onChange={(e) => setForm((p) => ({ ...p, internalNotes: e.target.value }))}
              placeholder="Audit / finance desk remarks..."
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2 flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#002F28] disabled:opacity-60"
            >
              <CheckCircle2 size={15} className="text-[#D4A017]" />
              {saving ? "Saving..." : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

export default ExpenseFormModal;
