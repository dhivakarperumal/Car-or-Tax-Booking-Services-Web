import { useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  Check,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  Grid3X3,
  List,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import {
  exportExpensesToCsv,
  exportExpensesToExcel,
  exportExpensesToPdf,
  formatDate,
  formatMoney,
} from "./expenseUtils";

const APPROVAL_STYLES = {
  Approved: "bg-emerald-50 text-[#004D40] border-emerald-200",
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
};

const PAYMENT_STYLES = {
  Paid: "bg-emerald-100 text-emerald-800",
  "Partially Paid": "bg-amber-100 text-amber-800",
  Unpaid: "bg-rose-100 text-rose-700",
};

function ExpenseTableTab({
  items,
  pagination,
  filters,
  setFilters,
  categories,
  vehicles,
  drivers,
  loading,
  onReload,
}) {
  const [viewMode, setViewMode] = useState("table");
  const [detailData, setDetailData] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMethod: "Bank Transfer",
    transactionReference: "",
    notes: "",
  });

  const openDetails = async (expenseId) => {
    try {
      const { data } = await api.get(`/expenses/${expenseId}`);
      setDetailData(data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load expense details.");
    }
  };

  const handleApprove = async (expense, action, reason = "") => {
    try {
      await api.post(`/expenses/${expense.id}/approve`, { action, reason });
      toast.success(`Expense ${action.toLowerCase()}.`);
      setRejectTarget(null);
      setRejectReason("");
      onReload();
    } catch (error) {
      toast.error(error.response?.data?.message || "Approval action failed.");
    }
  };

  const handleRecordPayment = async (event) => {
    event.preventDefault();
    if (!payTarget) return;
    try {
      await api.post(`/expenses/${payTarget.id}/transactions`, {
        ...payForm,
        amount: Number(payForm.amount),
      });
      toast.success("Payment transaction recorded.");
      setPayTarget(null);
      setPayForm({ amount: "", paymentMethod: "Bank Transfer", transactionReference: "", notes: "" });
      onReload();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not record payment.");
    }
  };

  const handleDelete = async (expense) => {
    if (!window.confirm(`Delete ${expense.expense_code}?`)) return;
    try {
      await api.delete(`/expenses/${expense.id}`);
      toast.success("Expense deleted.");
      onReload();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete expense.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              placeholder="Search expense ID, title, vendor, branch, or reference..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:border-[#004D40] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportExpensesToCsv(items)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#004D40] hover:text-[#004D40]"
            >
              <Download size={14} /> CSV
            </button>
            <button
              type="button"
              onClick={() => exportExpensesToExcel(items)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#004D40] hover:text-[#004D40]"
            >
              <FileSpreadsheet size={14} /> Excel
            </button>
            <button
              type="button"
              onClick={() => exportExpensesToPdf(items)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-3 py-2 text-xs font-bold text-white hover:bg-[#002F28]"
            >
              <Printer size={14} /> PDF
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`rounded-lg p-1.5 ${viewMode === "table" ? "bg-[#004D40] text-white" : "text-slate-500"}`}
              >
                <List size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card view"
                className={`rounded-lg p-1.5 ${viewMode === "card" ? "bg-[#004D40] text-white" : "text-slate-500"}`}
              >
                <Grid3X3 size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Filter Row */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <input
            type="date"
            aria-label="From date"
            value={filters.from}
            onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          />
          <input
            type="date"
            aria-label="To date"
            value={filters.to}
            onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          />
          <select
            value={filters.categoryId}
            onChange={(e) => setFilters((p) => ({ ...p, categoryId: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filters.vehicleId}
            onChange={(e) => setFilters((p) => ({ ...p, vehicleId: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name || [v.brand, v.model].filter(Boolean).join(" ")}
              </option>
            ))}
          </select>
          <select
            value={filters.driverId}
            onChange={(e) => setFilters((p) => ({ ...p, driverId: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="">All Drivers</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={filters.paymentStatus}
            onChange={(e) => setFilters((p) => ({ ...p, paymentStatus: e.target.value, page: 1 }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="">All Payments</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>
          <select
            value={`${filters.sortBy}:${filters.sortDir}`}
            onChange={(e) => {
              const [sortBy, sortDir] = e.target.value.split(":");
              setFilters((p) => ({ ...p, sortBy, sortDir }));
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="expense_date:DESC">Newest First</option>
            <option value="expense_date:ASC">Oldest First</option>
            <option value="total_amount:DESC">Highest Amount</option>
            <option value="total_amount:ASC">Lowest Amount</option>
          </select>
        </div>
      </div>

      {/* Table / Card Content */}
      {viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Expense ID</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Date &amp; Title</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Category</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Vehicle / Driver</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Vendor</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Amount</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Payment</th>
                  <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Approval</th>
                  <th className="px-4 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-sm font-semibold text-slate-400">
                      Loading expenses...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-sm font-semibold text-slate-400">
                      No expenses match your filters.
                    </td>
                  </tr>
                ) : (
                  items.map((exp) => {
                    const remaining = Math.max(0, Number(exp.total_amount) - Number(exp.paid_amount));
                    return (
                      <tr key={exp.id} className="hover:bg-[#F8FAF9]">
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-black text-[#004D40]">
                          {exp.expense_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-sm font-bold text-slate-800">{exp.title}</p>
                          <p className="text-[11px] text-slate-400">{formatDate(exp.expense_date)} · {exp.branch}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="font-bold text-[#0F766E]">{exp.category_name}</span>
                          {exp.subcategory_name && (
                            <p className="text-[11px] text-slate-400">{exp.subcategory_name}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <p className="font-semibold">{exp.vehicle_name || "—"}</p>
                          <p className="text-[11px] text-slate-400">{exp.driver_name || "—"}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                          {exp.vendor_name || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <p className="text-sm font-black text-slate-900">{formatMoney(exp.total_amount)}</p>
                          {remaining > 0 && (
                            <p className="text-[10px] font-semibold text-rose-600">
                              Due: {formatMoney(remaining)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${PAYMENT_STYLES[exp.payment_status] || "bg-slate-100"}`}>
                            {exp.payment_status}
                          </span>
                          <p className="mt-0.5 text-[11px] text-slate-400">{exp.payment_method}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${APPROVAL_STYLES[exp.approval_status] || ""}`}>
                            {exp.approval_status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void openDetails(exp.id)}
                              title="View details & audit trail"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#004D40] hover:text-[#004D40]"
                            >
                              <Eye size={14} />
                            </button>
                            {exp.approval_status === "Pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleApprove(exp, "Approved")}
                                  title="Approve expense"
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-[#004D40] hover:bg-emerald-100"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectTarget(exp)}
                                  title="Reject expense"
                                  className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                                >
                                  <X size={14} />
                                </button>
                              </>
                            )}
                            {exp.approval_status !== "Rejected" && remaining > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayTarget(exp);
                                  setPayForm((p) => ({ ...p, amount: String(remaining) }));
                                }}
                                title="Record payment"
                                className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-800 hover:bg-amber-100"
                              >
                                <CreditCard size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDelete(exp)}
                              title="Delete expense"
                              className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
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

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs">
            <span className="font-semibold text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((exp) => (
            <article key={exp.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-black text-[#004D40]">{exp.expense_code}</span>
                  <h4 className="mt-0.5 text-sm font-extrabold text-slate-800">{exp.title}</h4>
                  <p className="text-xs text-slate-400">{formatDate(exp.expense_date)} · {exp.category_name}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${APPROVAL_STYLES[exp.approval_status] || ""}`}>
                  {exp.approval_status}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-base font-black text-slate-900">{formatMoney(exp.total_amount)}</span>
                <button
                  type="button"
                  onClick={() => void openDetails(exp.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#004D40] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Eye size={13} /> Details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <h3 className="text-lg font-extrabold text-slate-900">
                Reject {rejectTarget.expense_code}
              </h3>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection rationale..."
                className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-500"
              />
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!rejectReason.trim()) return toast.error("Enter a rejection reason.");
                    void handleApprove(rejectTarget, "Rejected", rejectReason.trim());
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Record Payment Modal */}
      {payTarget &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4">
            <form onSubmit={handleRecordPayment} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
              <h3 className="text-lg font-extrabold text-slate-900">
                Record Settlement — {payTarget.expense_code}
              </h3>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Payment Amount (₹)</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={payForm.amount}
                  onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Method</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={(e) => setPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold"
                >
                  <option>Bank Transfer</option>
                  <option>UPI</option>
                  <option>Corporate Card</option>
                  <option>Cash</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Transaction Reference</label>
                <input
                  type="text"
                  value={payForm.transactionReference}
                  onChange={(e) => setPayForm((p) => ({ ...p, transactionReference: e.target.value }))}
                  placeholder="UTR / Reference ID"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-[#004D40] px-4 py-2 text-xs font-extrabold text-white">
                  Save Payment
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Detail & Audit Trail Drawer */}
      {detailData &&
        createPortal(
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/55 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-black text-[#004D40]">{detailData.expense_code}</span>
                  <h3 className="text-xl font-extrabold text-slate-900">{detailData.title}</h3>
                  <p className="text-xs text-slate-500">
                    {formatDate(detailData.expense_date)} · {detailData.category_name} · {detailData.branch}
                  </p>
                </div>
                <button type="button" onClick={() => setDetailData(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-bold text-slate-400">Total</p>
                  <p className="text-base font-black text-slate-900">{formatMoney(detailData.total_amount)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-[11px] font-bold text-[#0F766E]">Paid</p>
                  <p className="text-base font-black text-[#004D40]">{formatMoney(detailData.paid_amount)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[11px] font-bold text-amber-700">Status</p>
                  <p className="text-sm font-black text-amber-900">{detailData.approval_status}</p>
                </div>
              </div>

              {detailData.documents?.length > 0 && (
                <div className="mt-5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Attached Documents</h4>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {detailData.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={resolveMediaUrl(doc.file_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#004D40] underline"
                      >
                        {doc.file_name || "View Bill"}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Approval &amp; Audit History</h4>
                <div className="mt-2 space-y-2">
                  {(detailData.approvals || []).map((ap) => (
                    <div key={ap.id} className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2 text-xs">
                      <span className="font-bold text-[#004D40]">{ap.action}</span> by{" "}
                      <span className="font-semibold">{ap.approver_name || "Admin"}</span> ·{" "}
                      <span className="text-slate-400">{formatDate(ap.created_at)}</span>
                      {ap.reason && <p className="mt-0.5 text-slate-600">{ap.reason}</p>}
                    </div>
                  ))}
                  {(detailData.transactions || []).map((tx) => (
                    <div key={tx.id} className="rounded-xl border border-teal-100 bg-teal-50/40 px-3.5 py-2 text-xs">
                      <span className="font-bold text-[#0F766E]">Paid {formatMoney(tx.amount)}</span> via{" "}
                      {tx.payment_method} {tx.transaction_reference ? `(${tx.transaction_reference})` : ""}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default ExpenseTableTab;
