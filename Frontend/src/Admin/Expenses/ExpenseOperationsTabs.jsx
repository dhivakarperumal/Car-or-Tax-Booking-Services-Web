import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  CalendarClock,
  Download,
  FileSpreadsheet,
  Fuel,
  Layers,
  Play,
  Plus,
  Printer,
  Store,
  Trash2,
  UsersRound,
  Wrench,
} from "lucide-react";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { formatDate, formatMoney } from "./expenseUtils";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white";
const labelClass = "mb-1 block text-xs font-bold text-slate-600";

/* ===================== 5. FUEL MANAGEMENT ===================== */
export function FuelManagementTab({ vehicles, drivers, onChanged }) {
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState(() => ({
    vehicleId: "",
    driverId: "",
    fuelType: "Diesel",
    quantityLitres: "",
    pricePerLitre: "",
    odometerReading: "",
    fuelStation: "",
    fuelDate: new Date().toISOString().slice(0, 10),
    receiptUrl: "",
  }));

  const loadFuel = () => {
    api.get("/expenses/fuel").then(({ data }) => setLogs(Array.isArray(data) ? data : []));
  };

  useEffect(() => {
    let active = true;
    api.get("/expenses/fuel").then(({ data }) => {
      if (active) setLogs(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, []);

  const totalCost = (Number(form.quantityLitres) || 0) * (Number(form.pricePerLitre) || 0);

  const handleReceiptUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("document", file);
    try {
      const { data } = await api.post("/uploads/document", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data?.url) {
        setForm((p) => ({ ...p, receiptUrl: data.url }));
        toast.success("Fuel receipt attached.");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Receipt upload failed.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/expenses/fuel", {
        ...form,
        vehicleId: Number(form.vehicleId),
        driverId: form.driverId ? Number(form.driverId) : null,
      });
      toast.success("Fuel log & linked Fuel expense recorded.");
      setForm((p) => ({ ...p, quantityLitres: "", pricePerLitre: "", odometerReading: "", fuelStation: "", receiptUrl: "" }));
      loadFuel();
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not record fuel log.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/expenses/fuel/${id}`);
      toast.success("Fuel log deleted.");
      loadFuel();
    } catch {
      toast.error("Could not delete fuel log.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
          <Fuel size={18} /> Log Fuel Refill
        </h3>
        <div>
          <label className={labelClass}>Vehicle *</label>
          <select required value={form.vehicleId} onChange={(e) => setForm((p) => ({ ...p, vehicleId: e.target.value }))} className={inputClass}>
            <option value="">Select Vehicle</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name || [v.brand, v.model].filter(Boolean).join(" ")}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Driver</label>
          <select value={form.driverId} onChange={(e) => setForm((p) => ({ ...p, driverId: e.target.value }))} className={inputClass}>
            <option value="">Optional Driver</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Fuel Type</label>
            <select value={form.fuelType} onChange={(e) => setForm((p) => ({ ...p, fuelType: e.target.value }))} className={inputClass}>
              <option>Diesel</option><option>Petrol</option><option>CNG</option><option>EV Charge</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Date</label>
            <input type="date" value={form.fuelDate} onChange={(e) => setForm((p) => ({ ...p, fuelDate: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Quantity (L) *</label>
            <input required type="number" step="0.01" min="0.1" value={form.quantityLitres} onChange={(e) => setForm((p) => ({ ...p, quantityLitres: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Price / L (₹) *</label>
            <input required type="number" step="0.01" min="1" value={form.pricePerLitre} onChange={(e) => setForm((p) => ({ ...p, pricePerLitre: e.target.value }))} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Odometer Reading (km)</label>
          <input type="number" min="0" value={form.odometerReading} onChange={(e) => setForm((p) => ({ ...p, odometerReading: e.target.value }))} placeholder="e.g. 35420" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Fuel Station</label>
          <input type="text" value={form.fuelStation} onChange={(e) => setForm((p) => ({ ...p, fuelStation: e.target.value }))} placeholder="e.g. Shell / IndianOil" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Fuel Receipt</label>
          <input type="file" accept="image/*,application/pdf" onChange={handleReceiptUpload} className="text-xs" />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-[#004D40]">
          <span>Total Fuel Cost</span>
          <span>{formatMoney(totalCost)}</span>
        </div>
        <button type="submit" className="w-full rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white hover:bg-[#002F28]">
          Save Fuel Entry
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#002F28] text-[#F5C45E]">
                <th className="px-4 py-3">Date &amp; Vehicle</th>
                <th className="px-4 py-3">Fuel &amp; Qty</th>
                <th className="px-4 py-3">Odometer / Mileage</th>
                <th className="px-4 py-3">Total Cost</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8FAF9]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{row.vehicle_name || `Vehicle #${row.vehicle_id}`}</p>
                    <p className="text-slate-400">{formatDate(row.fuel_date)} · {row.fuel_station || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#0F766E]">{row.fuel_type} · {row.quantity_litres} L</p>
                    <p className="text-slate-400">@{formatMoney(row.price_per_litre)}/L</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-700">{row.odometer_reading} km</p>
                    {row.mileage_kmpl ? (
                      <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#004D40]">
                        {row.mileage_kmpl} km/L ({row.distance_km} km)
                      </span>
                    ) : <span className="text-slate-400">Baseline odometer</span>}
                  </td>
                  <td className="px-4 py-3 font-black text-slate-900">
                    {formatMoney(row.total_cost)}
                    {row.receipt_url && (
                      <a href={resolveMediaUrl(row.receipt_url)} target="_blank" rel="noreferrer" className="block text-[10px] font-bold text-[#0F766E] underline">
                        Receipt
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => void handleDelete(row.id)} className="text-rose-600 hover:text-rose-800">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No fuel logs recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ===================== 6. VEHICLE MAINTENANCE ===================== */
export function MaintenanceTab({ vehicles, onChanged }) {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(() => ({
    vehicleId: "",
    serviceType: "Periodic Service",
    serviceProvider: "",
    serviceDate: new Date().toISOString().slice(0, 10),
    nextServiceDate: "",
    sparePartsCost: "0",
    labourCost: "0",
    invoiceUrl: "",
    serviceNotes: "",
  }));

  const loadMaint = () => {
    api.get("/expenses/maintenance").then(({ data }) => setRecords(Array.isArray(data) ? data : []));
  };

  useEffect(() => {
    let active = true;
    api.get("/expenses/maintenance").then(({ data }) => {
      if (active) setRecords(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, []);

  const totalCost = (Number(form.sparePartsCost) || 0) + (Number(form.labourCost) || 0);

  const handleInvoiceUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("document", file);
    try {
      const { data } = await api.post("/uploads/document", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data?.url) {
        setForm((p) => ({ ...p, invoiceUrl: data.url }));
        toast.success("Service invoice uploaded.");
      }
    } catch {
      toast.error("Invoice upload failed.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/expenses/maintenance", { ...form, vehicleId: Number(form.vehicleId) });
      toast.success("Maintenance & expense recorded.");
      setForm((p) => ({ ...p, serviceProvider: "", sparePartsCost: "0", labourCost: "0", serviceNotes: "", invoiceUrl: "" }));
      loadMaint();
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not record maintenance.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
          <Wrench size={18} /> Record Maintenance
        </h3>
        <div>
          <label className={labelClass}>Vehicle *</label>
          <select required value={form.vehicleId} onChange={(e) => setForm((p) => ({ ...p, vehicleId: e.target.value }))} className={inputClass}>
            <option value="">Select Vehicle</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name || [v.brand, v.model].filter(Boolean).join(" ")}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Service Type *</label>
          <input required type="text" value={form.serviceType} onChange={(e) => setForm((p) => ({ ...p, serviceType: e.target.value }))} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Service Provider *</label>
          <input required type="text" value={form.serviceProvider} onChange={(e) => setForm((p) => ({ ...p, serviceProvider: e.target.value }))} placeholder="Garage / Authorized Center" className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelClass}>Service Date</label><input type="date" value={form.serviceDate} onChange={(e) => setForm((p) => ({ ...p, serviceDate: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Next Service Due</label><input type="date" value={form.nextServiceDate} onChange={(e) => setForm((p) => ({ ...p, nextServiceDate: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Spare Parts (₹)</label><input type="number" min="0" value={form.sparePartsCost} onChange={(e) => setForm((p) => ({ ...p, sparePartsCost: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Labour (₹)</label><input type="number" min="0" value={form.labourCost} onChange={(e) => setForm((p) => ({ ...p, labourCost: e.target.value }))} className={inputClass} /></div>
        </div>
        <div>
          <label className={labelClass}>Invoice Upload</label>
          <input type="file" accept="image/*,application/pdf" onChange={handleInvoiceUpload} className="text-xs" />
        </div>
        <div>
          <label className={labelClass}>Service Notes</label>
          <textarea rows={2} value={form.serviceNotes} onChange={(e) => setForm((p) => ({ ...p, serviceNotes: e.target.value }))} className={inputClass} />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-[#004D40]">
          <span>Total Maintenance Cost</span>
          <span>{formatMoney(totalCost)}</span>
        </div>
        <button type="submit" className="w-full rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white hover:bg-[#002F28]">
          Save Maintenance
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#002F28] text-[#F5C45E]">
                <th className="px-4 py-3">Vehicle &amp; Service</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Parts + Labour</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-[#F8FAF9]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{r.vehicle_name || `Vehicle #${r.vehicle_id}`}</p>
                    <p className="text-[#0F766E] font-semibold">{r.service_type}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{r.service_provider}</td>
                  <td className="px-4 py-3">
                    <p>{formatDate(r.service_date)}</p>
                    {r.next_service_date && <p className="text-[11px] text-amber-700">Next: {formatDate(r.next_service_date)}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-black text-slate-900">{formatMoney(r.total_cost)}</p>
                    <p className="text-[10px] text-slate-400">Parts {formatMoney(r.spare_parts_cost)} + Labour {formatMoney(r.labour_cost)}</p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => api.delete(`/expenses/maintenance/${r.id}`).then(loadMaint)}
                      className="text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No maintenance logs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ===================== 7. DRIVER PAYMENTS ===================== */
export function DriverPaymentsTab({ drivers, onChanged }) {
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState(() => ({
    driverId: "",
    salaryAmount: "20000",
    allowances: "2000",
    incentives: "0",
    deductions: "0",
    advancePayment: "0",
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "Bank Transfer",
    paymentStatus: "Paid",
    notes: "",
  }));

  const loadPayments = () => {
    api.get("/expenses/driver-payments").then(({ data }) => setPayments(Array.isArray(data) ? data : []));
  };

  useEffect(() => {
    let active = true;
    api.get("/expenses/driver-payments").then(({ data }) => {
      if (active) setPayments(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, []);

  const netPayable = Math.max(
    0,
    (Number(form.salaryAmount) || 0) +
      (Number(form.allowances) || 0) +
      (Number(form.incentives) || 0) -
      (Number(form.deductions) || 0) -
      (Number(form.advancePayment) || 0),
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/expenses/driver-payments", { ...form, driverId: Number(form.driverId) });
      toast.success("Driver payroll saved & linked to expenses.");
      loadPayments();
      onChanged();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to record driver payment.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
          <UsersRound size={18} /> Driver Salary &amp; Payout
        </h3>
        <div>
          <label className={labelClass}>Select Driver *</label>
          <select required value={form.driverId} onChange={(e) => setForm((p) => ({ ...p, driverId: e.target.value }))} className={inputClass}>
            <option value="">Choose Driver</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.driverCode})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelClass}>Base Salary (₹)</label><input type="number" min="0" value={form.salaryAmount} onChange={(e) => setForm((p) => ({ ...p, salaryAmount: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Allowances (₹)</label><input type="number" min="0" value={form.allowances} onChange={(e) => setForm((p) => ({ ...p, allowances: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Incentives (₹)</label><input type="number" min="0" value={form.incentives} onChange={(e) => setForm((p) => ({ ...p, incentives: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Deductions (₹)</label><input type="number" min="0" value={form.deductions} onChange={(e) => setForm((p) => ({ ...p, deductions: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Advance Paid (₹)</label><input type="number" min="0" value={form.advancePayment} onChange={(e) => setForm((p) => ({ ...p, advancePayment: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Payment Date</label><input type="date" value={form.paymentDate} onChange={(e) => setForm((p) => ({ ...p, paymentDate: e.target.value }))} className={inputClass} /></div>
          <div>
            <label className={labelClass}>Method</label>
            <select value={form.paymentMethod} onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))} className={inputClass}>
              <option>Bank Transfer</option><option>UPI</option><option>Cash</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Status</label>
            <select value={form.paymentStatus} onChange={(e) => setForm((p) => ({ ...p, paymentStatus: e.target.value }))} className={inputClass}>
              <option>Paid</option><option>Unpaid</option><option>Partially Paid</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-[#004D40]">
          <span>Net Payable</span>
          <span>{formatMoney(netPayable)}</span>
        </div>
        <button type="submit" className="w-full rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white hover:bg-[#002F28]">
          Record Payout
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#002F28] text-[#F5C45E]">
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">Breakdown</th>
                <th className="px-4 py-3">Net Payable</th>
                <th className="px-4 py-3">Date &amp; Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8FAF9]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{p.driver_name}</p>
                    <p className="font-bold text-[#0F766E]">{p.driver_code}</p>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-600">
                    Salary {formatMoney(p.salary_amount)} + Bonus {formatMoney(Number(p.allowances) + Number(p.incentives))} − Ded {formatMoney(Number(p.deductions) + Number(p.advance_payment))}
                  </td>
                  <td className="px-4 py-3 font-black text-slate-900">{formatMoney(p.net_payable)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{formatDate(p.payment_date)} · {p.payment_method}</p>
                    <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#004D40]">{p.payment_status}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => api.delete(`/expenses/driver-payments/${p.id}`).then(loadPayments)} className="text-rose-600">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No driver payments recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ===================== 8. VENDORS ===================== */
export function VendorsTab({ vendors, onReload }) {
  const [form, setForm] = useState({
    name: "", categoryFocus: "", contactPerson: "", phone: "", email: "", gstNumber: "", city: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/expenses/vendors", form);
      toast.success("Vendor registered.");
      setForm({ name: "", categoryFocus: "", contactPerson: "", phone: "", email: "", gstNumber: "", city: "" });
      onReload();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to add vendor.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
          <Store size={18} /> Add Vendor
        </h3>
        <div><label className={labelClass}>Vendor Name *</label><input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={inputClass} /></div>
        <div><label className={labelClass}>Category Focus</label><input value={form.categoryFocus} onChange={(e) => setForm((p) => ({ ...p, categoryFocus: e.target.value }))} placeholder="Fuel, Spares, Insurance..." className={inputClass} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelClass}>Contact Person</label><input value={form.contactPerson} onChange={(e) => setForm((p) => ({ ...p, contactPerson: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Phone</label><input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>GSTIN</label><input value={form.gstNumber} onChange={(e) => setForm((p) => ({ ...p, gstNumber: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>City</label><input value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} className={inputClass} /></div>
        </div>
        <button type="submit" className="w-full rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white">Save Vendor</button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#002F28] text-[#F5C45E]">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Contact &amp; GST</th>
                <th className="px-4 py-3">Total Billed / Paid</th>
                <th className="px-4 py-3">Outstanding</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendors.map((v) => (
                <tr key={v.id} className="hover:bg-[#F8FAF9]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{v.name}</p>
                    <p className="font-bold text-[#0F766E]">{v.vendor_code} · {v.category_focus || "General"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{v.contact_person || "—"} ({v.phone || "—"})</p>
                    <p className="text-slate-400">{v.gst_number || v.city || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{formatMoney(v.total_billed)} ({v.total_invoices} bills)</p>
                    <p className="text-emerald-700">Paid: {formatMoney(v.total_paid)}</p>
                  </td>
                  <td className="px-4 py-3 font-black text-rose-600">{formatMoney(v.outstanding_balance)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => api.delete(`/expenses/vendors/${v.id}`).then(onReload)} className="text-rose-600">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ===================== 2. CATEGORIES & SUBCATEGORIES ===================== */
export function ExpenseCategoriesTab({ categories, onReload, onClose, showCategoryList = true }) {
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [subParentId, setSubParentId] = useState("");
  const [subName, setSubName] = useState("");
  const [saving, setSaving] = useState(false);

  const saveCategoryAndSubcategory = async (e) => {
    e.preventDefault();
    const categoryName = catName.trim();
    const subcategoryName = subName.trim();
    if (!categoryName && !subcategoryName) {
      toast.error("Enter a category or subcategory to continue.");
      return;
    }

    let createdCategory = null;
    setSaving(true);
    try {
      if (categoryName) {
        const { data } = await api.post("/expenses/categories", {
          name: categoryName,
          description: catDesc.trim(),
        });
        createdCategory = data;
      }

      if (subcategoryName) {
        const categoryId = subParentId === "new" || (!subParentId && createdCategory)
          ? createdCategory?.id
          : Number(subParentId);
        if (!categoryId) {
          toast.error("Choose a parent category for the subcategory.");
          if (createdCategory) {
            setCatName("");
            setCatDesc("");
            setSubParentId(String(createdCategory.id));
            onReload();
          }
          return;
        }
        await api.post("/expenses/subcategories", {
          categoryId,
          name: subcategoryName,
        });
      }

      toast.success(
        categoryName && subcategoryName
          ? "Category and subcategory created."
          : categoryName
            ? "Category created."
            : "Subcategory added.",
      );
      setCatName("");
      setCatDesc("");
      setSubParentId("");
      setSubName("");
      onReload();
      onClose?.();
    } catch (error) {
      const message = error.response?.data?.message || "Failed to save category details.";
      if (createdCategory) {
        setCatName("");
        setCatDesc("");
        setSubParentId(String(createdCategory.id));
        onReload();
        toast.error(`Category created, but subcategory failed: ${message}`);
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={saveCategoryAndSubcategory} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
            <Layers size={17} /> Add Category &amp; Subcategory
          </h3>
          <p className="mt-1 text-xs text-slate-500">Fill in either section, or create a subcategory under a new category in one step.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Category details</p>
            <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Category name..." className={inputClass} />
            <input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Short description (optional)" className={inputClass} />
          </div>
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">Subcategory details (optional)</p>
            <select
              value={subParentId}
              onChange={(e) => setSubParentId(e.target.value)}
              className={inputClass}
              disabled={!subName && !catName && categories.length === 0}
            >
              <option value="">Select Parent Category</option>
              {catName.trim() && <option value="new">Use category being created above</option>}
              {categories.filter((category) => category.status === "Active").map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <input value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="Subcategory name..." className={inputClass} />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#0F766E] disabled:cursor-wait disabled:opacity-60"
          >
            <Plus size={15} />
            {saving ? "Saving..." : "Save Category Details"}
          </button>
        </div>
      </form>

      {showCategoryList && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-extrabold text-slate-800">{cat.name}</h4>
                  <p className="text-xs text-slate-400">{cat.description || "Expense category"}</p>
                </div>
                {!cat.is_default && (
                  <button
                    type="button"
                    onClick={() => api.delete(`/expenses/categories/${cat.id}`).then(onReload).catch((err) => toast.error(err.response?.data?.message || "Cannot delete"))}
                    className="text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(cat.subcategories || []).map((sub) => (
                  <span key={sub.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#004D40]">
                    {sub.name}
                    <button type="button" onClick={() => api.delete(`/expenses/subcategories/${sub.id}`).then(onReload)} className="text-slate-400 hover:text-rose-600">×</button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ===================== 10. RECURRING EXPENSES ===================== */
export function RecurringExpensesTab({ categories, vendors, onChanged }) {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(() => ({
    title: "", categoryId: "", vendorId: "", amount: "", taxAmount: "0", frequency: "Monthly", nextDueDate: new Date().toISOString().slice(0, 10), reminderDaysBefore: "3",
  }));

  const loadRules = () => {
    api.get("/expenses/recurring").then(({ data }) => setRules(Array.isArray(data) ? data : []));
  };

  useEffect(() => {
    let active = true;
    api.get("/expenses/recurring").then(({ data }) => {
      if (active) setRules(Array.isArray(data) ? data : []);
    });
    return () => { active = false; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/expenses/recurring", {
        ...form,
        categoryId: Number(form.categoryId),
        vendorId: form.vendorId ? Number(form.vendorId) : null,
      });
      toast.success("Recurring schedule created.");
      setForm((p) => ({ ...p, title: "", amount: "" }));
      loadRules();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save schedule.");
    }
  };

  const handleGenerate = async (id) => {
    try {
      const { data } = await api.post(`/expenses/recurring/${id}/generate`);
      toast.success(`Generated ${data.expenseCode}. Next due: ${data.nextDueDate}`);
      loadRules();
      onChanged();
    } catch {
      toast.error("Could not generate expense.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-[#004D40]">
          <CalendarClock size={18} /> Add Recurring Schedule
        </h3>
        <div><label className={labelClass}>Title *</label><input required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className={inputClass} /></div>
        <div>
          <label className={labelClass}>Category *</label>
          <select required value={form.categoryId} onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))} className={inputClass}>
            <option value="">Select Category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Vendor</label>
          <select value={form.vendorId} onChange={(e) => setForm((p) => ({ ...p, vendorId: e.target.value }))} className={inputClass}>
            <option value="">Optional Vendor</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelClass}>Amount (₹) *</label><input required type="number" min="1" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className={inputClass} /></div>
          <div><label className={labelClass}>Tax (₹)</label><input type="number" min="0" value={form.taxAmount} onChange={(e) => setForm((p) => ({ ...p, taxAmount: e.target.value }))} className={inputClass} /></div>
          <div>
            <label className={labelClass}>Frequency</label>
            <select value={form.frequency} onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))} className={inputClass}>
              <option>Daily</option><option>Weekly</option><option>Monthly</option><option>Yearly</option>
            </select>
          </div>
          <div><label className={labelClass}>Next Due Date</label><input type="date" value={form.nextDueDate} onChange={(e) => setForm((p) => ({ ...p, nextDueDate: e.target.value }))} className={inputClass} /></div>
        </div>
        <button type="submit" className="w-full rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white">Save Schedule</button>
      </form>

      <div className="space-y-3 lg:col-span-8">
        {rules.map((r) => {
          const isDueSoon = Number(r.days_until_due) <= Number(r.reminder_days_before || 3);
          return (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#004D40] px-2.5 py-0.5 text-[10px] font-bold text-[#F5C45E]">{r.frequency}</span>
                  {isDueSoon && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">Due Soon ({r.days_until_due}d)</span>}
                </div>
                <h4 className="mt-1 text-sm font-extrabold text-slate-800">{r.title}</h4>
                <p className="text-xs text-slate-500">{r.category_name} · Next Due: {formatDate(r.next_due_date)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-black text-slate-900">{formatMoney(r.total_amount)}</span>
                <button
                  type="button"
                  onClick={() => void handleGenerate(r.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F766E] px-3 py-2 text-xs font-bold text-white hover:bg-[#004D40]"
                >
                  <Play size={13} /> Generate Expense
                </button>
                <button type="button" onClick={() => api.delete(`/expenses/recurring/${r.id}`).then(loadRules)} className="text-rose-600">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ===================== 11. EXPENSE REPORTS ===================== */
export function ExpenseReportsTab() {
  const [groupBy, setGroupBy] = useState("category");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let active = true;
    api.get("/expenses/reports", { params: { groupBy, from: from || undefined, to: to || undefined } })
      .then(({ data }) => {
        if (active) setRows(Array.isArray(data) ? data : []);
      });
    return () => { active = false; };
  }, [from, groupBy, to]);

  const exportCsvReport = () => {
    const headers = ["Group", "Count", "Subtotal", "Tax", "Total", "Approved", "Paid", "Unpaid"];
    const lines = [
      headers.join(","),
      ...rows.map((r) =>
        [
          `"${String(r.group_label || "").replace(/"/g, '""')}"`,
          r.expense_count,
          r.subtotal_amount,
          r.tax_amount,
          r.total_amount,
          r.approved_amount,
          r.paid_amount,
          r.unpaid_amount,
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expense-report-${groupBy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {[
            ["date", "Date-wise"],
            ["month", "Monthly"],
            ["year", "Yearly"],
            ["category", "Category-wise"],
            ["vehicle", "Vehicle-wise"],
            ["driver", "Driver-wise"],
            ["branch", "Branch-wise"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setGroupBy(key)}
              className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                groupBy === key ? "bg-[#004D40] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold" />
          <button type="button" onClick={exportCsvReport} className="inline-flex items-center gap-1 rounded-xl bg-[#004D40] px-3 py-2 text-xs font-bold text-white">
            <Download size={14} /> Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">
            <Printer size={14} /> Print / PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-[#002F28] text-[#F5C45E]">
              <th className="px-4 py-3 uppercase">{groupBy}</th>
              <th className="px-4 py-3">Entries</th>
              <th className="px-4 py-3">Subtotal + Tax</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Approved</th>
              <th className="px-4 py-3">Paid</th>
              <th className="px-4 py-3">Unpaid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.group_label} className="hover:bg-[#F8FAF9]">
                <td className="px-4 py-3 font-extrabold text-slate-800">{r.group_label}</td>
                <td className="px-4 py-3 font-semibold">{r.expense_count}</td>
                <td className="px-4 py-3 text-slate-600">{formatMoney(r.subtotal_amount)} + {formatMoney(r.tax_amount)}</td>
                <td className="px-4 py-3 font-black text-slate-900">{formatMoney(r.total_amount)}</td>
                <td className="px-4 py-3 font-bold text-[#004D40]">{formatMoney(r.approved_amount)}</td>
                <td className="px-4 py-3 font-bold text-[#0F766E]">{formatMoney(r.paid_amount)}</td>
                <td className="px-4 py-3 font-bold text-rose-600">{formatMoney(r.unpaid_amount)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No report rows for selected range.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Keep unused-icon guard clean if FileSpreadsheet is imported for future excel report expansion
void FileSpreadsheet;
