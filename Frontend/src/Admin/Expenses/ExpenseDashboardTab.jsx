import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  IndianRupee,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { formatMoney } from "./expenseUtils";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

const PALETTE = ["#004D40", "#0F766E", "#D4A017", "#1AA728", "#0284C7", "#F59E0B", "#6366F1", "#E11D48"];

function ExpenseDashboardTab({ dashboard, onSwitchTab }) {
  const summary = dashboard?.summary || {};
  const monthlyTrends = dashboard?.monthlyTrends || [];
  const categoryDistribution = dashboard?.categoryDistribution || [];
  const vehicleComparison = dashboard?.vehicleComparison || [];
  const driverBreakdown = dashboard?.driverBreakdown || [];
  const paymentBreakdown = dashboard?.paymentBreakdown || [];

  const kpiCards = [
    {
      label: "Total Expenses",
      value: formatMoney(summary.totalExpenses),
      sub: `${summary.totalCount || 0} recorded entries`,
      icon: IndianRupee,
      bg: "bg-[#004D40] text-white",
    },
    {
      label: "This Month Expenses",
      value: formatMoney(summary.thisMonthExpenses),
      sub: "Current calendar month",
      icon: TrendingUp,
      bg: "bg-[#0F766E] text-white",
    },
    {
      label: "Pending Expenses",
      value: formatMoney(summary.pendingExpenses),
      sub: `${summary.pendingCount || 0} awaiting approval`,
      icon: Clock3,
      bg: "bg-[#D4A017] text-[#002F28]",
    },
    {
      label: "Approved Expenses",
      value: formatMoney(summary.approvedExpenses),
      sub: `${summary.approvedCount || 0} verified & approved`,
      icon: BadgeCheck,
      bg: "bg-emerald-600 text-white",
    },
    {
      label: "Rejected Expenses",
      value: formatMoney(summary.rejectedExpenses),
      sub: `${summary.rejectedCount || 0} declined entries`,
      icon: XCircle,
      bg: "bg-rose-600 text-white",
    },
    {
      label: "Paid Expenses",
      value: formatMoney(summary.paidExpenses),
      sub: "Settled transactions",
      icon: CheckCircle2,
      bg: "bg-teal-700 text-white",
    },
    {
      label: "Unpaid Expenses",
      value: formatMoney(summary.unpaidExpenses),
      sub: "Outstanding balance due",
      icon: CreditCard,
      bg: "bg-amber-600 text-white",
    },
  ];

  const monthlyChartData = {
    labels: monthlyTrends.map((m) => m.label),
    datasets: [
      {
        label: "Approved (₹)",
        data: monthlyTrends.map((m) => Number(m.approved_total || 0)),
        borderColor: "#004D40",
        backgroundColor: "rgba(0, 77, 64, 0.14)",
        fill: true,
        tension: 0.35,
      },
      {
        label: "Pending (₹)",
        data: monthlyTrends.map((m) => Number(m.pending_total || 0)),
        borderColor: "#D4A017",
        backgroundColor: "rgba(212, 160, 23, 0.1)",
        fill: false,
        tension: 0.35,
      },
    ],
  };

  const categoryChartData = {
    labels: categoryDistribution.map((c) => c.category_name),
    datasets: [
      {
        data: categoryDistribution.map((c) => Number(c.total || 0)),
        backgroundColor: categoryDistribution.map((_, idx) => PALETTE[idx % PALETTE.length]),
        borderWidth: 2,
        borderColor: "#FFFFFF",
      },
    ],
  };

  const vehicleChartData = {
    labels: vehicleComparison.map((v) => v.vehicle_name || `Vehicle #${v.vehicle_id}`),
    datasets: [
      {
        label: "Vehicle Cost (₹)",
        data: vehicleComparison.map((v) => Number(v.total || 0)),
        backgroundColor: "#0F766E",
        borderRadius: 8,
      },
    ],
  };

  const driverChartData = {
    labels: driverBreakdown.map((d) => d.driver_name || `Driver #${d.driver_id}`),
    datasets: [
      {
        label: "Driver Spend (₹)",
        data: driverBreakdown.map((d) => Number(d.total || 0)),
        backgroundColor: "#D4A017",
        borderRadius: 8,
      },
    ],
  };

  const paidVsUnpaidChartData = {
    labels: ["Paid Amount (₹)", "Unpaid Balance (₹)"],
    datasets: [
      {
        data: [Number(summary.paidExpenses || 0), Number(summary.unpaidExpenses || 0)],
        backgroundColor: ["#004D40", "#D4A017"],
        borderColor: "#FFFFFF",
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Due Recurring Reminder */}
      {Number(summary.dueRecurringCount || 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4A017]/40 bg-amber-50/80 px-5 py-3.5 text-sm text-amber-950">
          <div className="flex items-center gap-2.5">
            <AlertTriangle size={18} className="shrink-0 text-[#D4A017]" />
            <span className="font-bold">
              {summary.dueRecurringCount} recurring expense schedule
              {summary.dueRecurringCount > 1 ? "s are" : " is"} due soon for billing.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSwitchTab("recurring")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#002F28]"
          >
            <CalendarClock size={14} />
            Review Recurring
          </button>
        </div>
      )}

      {/* 7 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${card.bg}`}
              >
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-500">{card.label}</p>
                <p className="mt-1 truncate text-xl font-black text-slate-900">{card.value}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">{card.sub}</p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Expense Trends */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8">
          <h3 className="text-sm font-extrabold text-slate-800">Monthly Expense Trends</h3>
          <p className="mb-4 text-xs text-slate-400">
            Approved expenses tracked separately from pending requests
          </p>
          <div className="h-64">
            {monthlyTrends.length > 0 ? (
              <Line
                data={monthlyChartData}
                options={{ responsive: true, maintainAspectRatio: false }}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                No monthly expense data yet.
              </p>
            )}
          </div>
        </div>

        {/* Category-wise Distribution */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <h3 className="text-sm font-extrabold text-slate-800">Category Distribution</h3>
          <p className="mb-4 text-xs text-slate-400">Share of fleet &amp; operating spend</p>
          <div className="h-64">
            {categoryDistribution.length > 0 ? (
              <Doughnut
                data={categoryChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: "bottom" } },
                }}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                No category expenses yet.
              </p>
            )}
          </div>
        </div>

        {/* Vehicle-wise Comparison */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="text-sm font-extrabold text-slate-800">Vehicle-wise Comparison</h3>
          <p className="mb-4 text-xs text-slate-400">Top vehicles by total maintenance &amp; fuel spend</p>
          <div className="h-60">
            {vehicleComparison.length > 0 ? (
              <Bar
                data={vehicleChartData}
                options={{ responsive: true, maintainAspectRatio: false }}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                Link expenses to vehicles to see vehicle comparisons.
              </p>
            )}
          </div>
        </div>

        {/* Driver-wise Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <h3 className="text-sm font-extrabold text-slate-800">Driver-wise Breakdown</h3>
          <p className="mb-4 text-xs text-slate-400">Payroll, batta &amp; trip spend per chauffeur</p>
          <div className="h-60">
            {driverBreakdown.length > 0 ? (
              <Bar
                data={driverChartData}
                options={{
                  indexAxis: "y",
                  responsive: true,
                  maintainAspectRatio: false,
                }}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                Link expenses or payroll to drivers to see driver totals.
              </p>
            )}
          </div>
        </div>

        {/* Paid vs Unpaid */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-3">
          <h3 className="text-sm font-extrabold text-slate-800">Paid vs Unpaid</h3>
          <p className="mb-4 text-xs text-slate-400">
            {paymentBreakdown.map((p) => `${p.payment_status}: ${p.count}`).join(" · ") || "Settlement ratio"}
          </p>
          <div className="h-60">
            {Number(summary.paidExpenses || 0) + Number(summary.unpaidExpenses || 0) > 0 ? (
              <Doughnut
                data={paidVsUnpaidChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: "bottom" } },
                }}
              />
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">
                No payment records yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ExpenseDashboardTab;
