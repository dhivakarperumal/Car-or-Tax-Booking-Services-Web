import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  Activity,
  BarChart3,
  Calendar,
  CarFront,
  CheckCircle2,
  CreditCard,
  Download,
  IndianRupee,
  Printer,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import api from "../../api";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { resolveMediaUrl } from "../../utils/media";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const RANGE_OPTIONS = [
  { value: "30d", label: "Last 30 Days" },
  { value: "6m", label: "Last 6 Months" },
  { value: "12m", label: "Last 12 Months" },
  { value: "all", label: "All Time" },
];

const CATEGORY_COLORS = [
  "bg-[#004D40]",
  "bg-[#0F766E]",
  "bg-[#D4A017]",
  "bg-emerald-500",
  "bg-slate-600",
];

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const Reports = () => {
  const { reportsCache, setReportsCache } = useAdmin();
  const [range, setRange] = useState("12m");
  const [refreshTick, setRefreshTick] = useState(0);
  const [reportsData, setReportsData] = useState(() => reportsCache?.[range] || null);
  const [loading, setLoading] = useState(() => !reportsCache?.[range]);

  useEffect(() => {
    let active = true;

    api
      .get("/reports", { params: { range } })
      .then(({ data }) => {
        if (!active) return;
        setReportsData(data);
        setReportsCache((prev) => ({ ...(prev || {}), [range]: data }));
      })
      .catch((error) => {
        console.error("Failed to load reports:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Failed to load analytical reports.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range, refreshTick, setReportsCache]);

  const summary = useMemo(() => reportsData?.summary || {}, [reportsData]);
  const topVehicles = useMemo(
    () => (Array.isArray(reportsData?.topVehicles) ? reportsData.topVehicles : []),
    [reportsData],
  );
  const monthlySeries = useMemo(
    () => (Array.isArray(reportsData?.monthlySeries) ? reportsData.monthlySeries : []),
    [reportsData],
  );
  const categoryDistribution = useMemo(
    () => (Array.isArray(reportsData?.categoryDistribution) ? reportsData.categoryDistribution : []),
    [reportsData],
  );
  const paymentBreakdown = useMemo(() => reportsData?.paymentBreakdown || {}, [reportsData]);
  const statusBreakdown = useMemo(() => reportsData?.statusBreakdown || {}, [reportsData]);

  const kpiCards = useMemo(
    () => [
      {
        label: "Gross Booking Revenue",
        value: formatMoney(summary.grossRevenue),
        note: `${summary.activeBookings || 0} active booking${(summary.activeBookings || 0) === 1 ? "" : "s"}`,
        icon: IndianRupee,
        accent: "from-[#002F28] to-[#004D40]",
      },
      {
        label: "Net Operating Margin",
        value: formatMoney(summary.netProfit),
        note: `After ${formatMoney(summary.totalExpenses)} expenses`,
        icon: (summary.netProfit || 0) >= 0 ? TrendingUp : TrendingDown,
        accent: (summary.netProfit || 0) >= 0 ? "from-[#0F766E] to-[#1AA728]" : "from-rose-500 to-red-600",
      },
      {
        label: "Avg. Booking Value",
        value: formatMoney(summary.avgBookingValue),
        note: `Collected ${formatMoney(summary.collectedRevenue)}`,
        icon: BarChart3,
        accent: "from-[#D4A017] to-amber-600",
      },
      {
        label: "Cancellation Rate",
        value: `${summary.cancelRate ?? 0}%`,
        note: `${summary.cancelledBookings || 0} of ${summary.totalBookings || 0} bookings`,
        icon: XCircle,
        accent: "from-slate-700 to-slate-900",
      },
    ],
    [summary],
  );

  const revenueExpenseChartData = useMemo(
    () => ({
      labels: monthlySeries.map((item) => item.label),
      datasets: [
        {
          label: "Booking Revenue",
          data: monthlySeries.map((item) => item.revenue),
          backgroundColor: "#004D40",
          borderRadius: 6,
          barPercentage: 0.72,
        },
        {
          label: "Fleet Expenses",
          data: monthlySeries.map((item) => item.expenses),
          backgroundColor: "#D4A017",
          borderRadius: 6,
          barPercentage: 0.72,
        },
      ],
    }),
    [monthlySeries],
  );

  const revenueExpenseChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          align: "end",
          labels: { boxWidth: 10, usePointStyle: true, font: { size: 11, weight: "bold" } },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatMoney(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        y: {
          beginAtZero: true,
          grid: { color: "#f1f5f9" },
          ticks: {
            font: { size: 11 },
            callback: (val) => `₹${Number(val).toLocaleString("en-IN")}`,
          },
        },
      },
    }),
    [],
  );

  const statusChartData = useMemo(() => {
    const entries = Object.entries(statusBreakdown).filter(([, count]) => count > 0);
    const hasValues = entries.length > 0;
    return {
      labels: hasValues ? entries.map(([label]) => label) : ["No Bookings"],
      datasets: [
        {
          data: hasValues ? entries.map(([, count]) => count) : [1],
          backgroundColor: hasValues
            ? ["#004D40", "#0F766E", "#D4A017", "#F59E0B", "#16A34A", "#E11D48"]
            : ["#E2E8F0"],
          borderWidth: 0,
        },
      ],
    };
  }, [statusBreakdown]);

  const handleRangeChange = (nextRange) => {
    setRange(nextRange);
    if (reportsCache?.[nextRange]) {
      setReportsData(reportsCache[nextRange]);
      setLoading(false);
    } else {
      setLoading(true);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((prev) => prev + 1);
  };

  const handleExportCsv = () => {
    if (!reportsData) {
      toast.error("Report data is not loaded yet.");
      return;
    }

    const lines = [
      ["DriveNow Analytics Report", RANGE_OPTIONS.find((opt) => opt.value === range)?.label || range],
      [],
      ["Metric", "Value"],
      ["Gross Booking Revenue", summary.grossRevenue || 0],
      ["Collected Revenue", summary.collectedRevenue || 0],
      ["Pending Collection", summary.pendingRevenue || 0],
      ["Fleet Expenses", summary.totalExpenses || 0],
      ["Net Operating Margin", summary.netProfit || 0],
      ["Total Bookings", summary.totalBookings || 0],
      ["Completed Bookings", summary.completedBookings || 0],
      ["Cancelled Bookings", summary.cancelledBookings || 0],
      ["Cancellation Rate (%)", summary.cancelRate || 0],
      ["Average Booking Value", summary.avgBookingValue || 0],
      [],
      ["Period", "Booking Revenue", "Fleet Expenses", "Bookings"],
      ...monthlySeries.map((row) => [row.label, row.revenue, row.expenses, row.bookings]),
    ];

    const csv = lines
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `drivenow-report-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("CSV report downloaded.");
  };

  const handlePrintPdf = () => {
    if (!reportsData) {
      toast.error("Report data is not loaded yet.");
      return;
    }

    const printWindow = window.open("", "_blank", "width=1024,height=740");
    if (!printWindow) {
      toast.error("Please allow pop-ups to print or save as PDF.");
      return;
    }

    const rangeLabel = RANGE_OPTIONS.find((opt) => opt.value === range)?.label || range;
    const periodRows = monthlySeries
      .map(
        (item) => `
      <tr>
        <td>${item.label}</td>
        <td>${item.bookings}</td>
        <td>${formatMoney(item.revenue)}</td>
        <td>${formatMoney(item.expenses)}</td>
        <td>${formatMoney(item.revenue - item.expenses)}</td>
      </tr>`,
      )
      .join("");

    printWindow.document.write(
      `<!doctype html><html><head><title>DriveNow Analytics Report (${rangeLabel})</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}h1{color:#004D40;margin:0 0 6px}p.sub{color:#64748b;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px}.card{border:1px solid #e2e8f0;border-radius:10px;padding:12px}.card small{color:#64748b;font-weight:bold;text-transform:uppercase;font-size:10px}.card strong{display:block;font-size:18px;margin-top:4px;color:#002F28}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:9px;text-align:left;font-size:12px}th{background:#002F28;color:#F5C45E;text-transform:uppercase;font-size:11px}tr:nth-child(even){background:#f8faf9}</style></head><body><h1>DriveNow — Fleet & Revenue Report</h1><p class="sub">Period: ${rangeLabel}</p><div class="grid"><div class="card"><small>Gross Revenue</small><strong>${formatMoney(summary.grossRevenue)}</strong></div><div class="card"><small>Fleet Expenses</small><strong>${formatMoney(summary.totalExpenses)}</strong></div><div class="card"><small>Net Margin</small><strong>${formatMoney(summary.netProfit)}</strong></div><div class="card"><small>Total Bookings</small><strong>${summary.totalBookings || 0}</strong></div></div><table><thead><tr><th>Period</th><th>Bookings</th><th>Revenue</th><th>Expenses</th><th>Net</th></tr></thead><tbody>${periodRows}</tbody></table></body></html>`,
    );
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-36">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Compiling Live Analytics...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm lg:flex-row lg:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Business Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Reports & Analytics</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Live revenue, fleet expenses, booking conversions, and top-performing vehicles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur-sm">
            <Calendar size={14} className="text-[#F5C45E]" />
            <select
              value={range}
              onChange={(event) => handleRangeChange(event.target.value)}
              aria-label="Select report timeframe"
              className="cursor-pointer bg-transparent text-xs font-bold text-white outline-none [&>option]:text-slate-900"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <Download size={14} />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Printer size={14} />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                <h2 className="my-0.5 truncate text-2xl font-black leading-none text-slate-800">
                  {stat.value}
                </h2>
                <p className="text-[11px] text-slate-400">{stat.note}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Operational Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <Users size={14} className="text-[#004D40]" /> New Customers
          </p>
          <p className="mt-1.5 text-xl font-black text-slate-800">{summary.newCustomers || 0}</p>
          <p className="text-[11px] text-slate-400">{summary.totalCustomers || 0} total riders</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <CarFront size={14} className="text-[#004D40]" /> Fleet Readiness
          </p>
          <p className="mt-1.5 text-xl font-black text-slate-800">
            {summary.activeFleet || 0} / {summary.totalFleet || 0}
          </p>
          <p className="text-[11px] text-slate-400">{summary.activeDrivers || 0} active drivers</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <CheckCircle2 size={14} className="text-emerald-600" /> Completed Trips
          </p>
          <p className="mt-1.5 text-xl font-black text-slate-800">{summary.completedBookings || 0}</p>
          <p className="text-[11px] text-slate-400">In selected period</p>
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <CreditCard size={14} className="text-amber-600" /> Pending Collections
          </p>
          <p className="mt-1.5 text-xl font-black text-slate-800">
            {formatMoney(summary.pendingRevenue)}
          </p>
          <Link
            to="/admin/orders/billing"
            className="text-[11px] font-bold text-[#004D40] hover:underline"
          >
            Manage in Booking Payments →
          </Link>
        </div>
      </div>

      {/* Revenue vs Expenses Chart & Booking Status Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-800">Revenue vs Fleet Expenses</h2>
              <p className="text-xs text-slate-500">
                Comparison across {RANGE_OPTIONS.find((opt) => opt.value === range)?.label}
              </p>
            </div>
          </div>
          <div className="h-72">
            <Bar data={revenueExpenseChartData} options={revenueExpenseChartOptions} />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs lg:col-span-4">
          <h2 className="text-lg font-extrabold text-slate-800">Booking Stage Mix</h2>
          <p className="mb-4 text-xs text-slate-500">Distribution of bookings by current stage</p>
          <div className="mx-auto h-52 max-w-[230px]">
            <Doughnut
              data={statusChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: "66%",
                plugins: {
                  legend: { display: false },
                },
              }}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {Object.entries(statusBreakdown).map(([stage, count]) => (
              <div
                key={stage}
                className="flex items-center justify-between rounded-lg bg-[#F8FAF9] px-2.5 py-1.5"
              >
                <span className="truncate font-semibold text-slate-600">{stage}</span>
                <span className="font-black text-slate-800">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Distribution & Payment Settlement */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
          <h2 className="text-lg font-extrabold text-slate-800">Vehicle Category Performance</h2>
          <p className="mb-5 text-xs text-slate-500">Share of booking revenue by fleet type</p>

          {categoryDistribution.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAF9] py-12 text-center text-sm text-slate-400">
              No category booking activity in this period yet.
            </div>
          ) : (
            <div className="space-y-4">
              {categoryDistribution.map((cat, idx) => (
                <div key={cat.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700">
                      {cat.label}{" "}
                      <span className="font-medium text-slate-400">({cat.count} rides)</span>
                    </span>
                    <span className="text-slate-800">
                      {formatMoney(cat.revenue)} · {cat.percent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, cat.percent))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-800">Payment Settlement Summary</h2>
              <p className="text-xs text-slate-500">Invoices grouped by payment status</p>
            </div>
            <Link
              to="/admin/orders/billing"
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
            >
              Open Payments
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { key: "Paid", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
              { key: "Pending", badge: "bg-amber-50 text-amber-800 border-amber-200" },
              { key: "Overdue", badge: "bg-rose-50 text-rose-700 border-rose-200" },
              { key: "Refunded", badge: "bg-slate-100 text-slate-700 border-slate-200" },
            ].map(({ key, badge }) => {
              const item = paymentBreakdown[key] || { count: 0, amount: 0 };
              return (
                <div
                  key={key}
                  className="rounded-xl border border-slate-100 bg-[#F8FAF9] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge}`}>
                      {key}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {item.count} booking{item.count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mt-2.5 text-lg font-black text-slate-800">
                    {formatMoney(item.amount)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Performing Vehicles */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-800">Top Performing Vehicles</h2>
            <p className="text-xs text-slate-500">Highest revenue-generating fleet units</p>
          </div>
          <Activity size={18} className="text-[#004D40]" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Vehicle
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Category
                </th>
                <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Bookings
                </th>
                <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                  Revenue
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topVehicles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-400">
                    No vehicle bookings recorded in this period.
                  </td>
                </tr>
              ) : (
                topVehicles.map((vehicle) => {
                  const imgUrl = vehicle.image ? resolveMediaUrl(vehicle.image) : "";
                  return (
                    <tr key={vehicle.id} className="hover:bg-[#F8FAF9]">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={vehicle.name}
                              className="h-10 w-14 rounded-lg border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-14 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                              <CarFront size={18} />
                            </div>
                          )}
                          <span className="font-bold text-slate-800">{vehicle.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                        {vehicle.category}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-700">{vehicle.bookings}</td>
                      <td className="px-6 py-3.5 text-right font-black text-[#004D40]">
                        {formatMoney(vehicle.revenue)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default Reports;
