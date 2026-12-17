import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
} from "chart.js";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  CarFront,
  Check,
  Clock3,
  CreditCard,
  ExternalLink,
  IndianRupee,
  LoaderCircle,
  Navigation,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
  XCircle
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import api from "../api";
import { formatCompactCurrency, formatCurrency } from "../utils/currency";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
);

const NUMBER_FORMAT = new Intl.NumberFormat("en-IN");
const COMPACT_NUMBER_FORMAT = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "short",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1
});
const EMPTY_RECENT_SHOPS = [];

const formatCount = (count) => NUMBER_FORMAT.format(Number(count) || 0);
const formatCompactCount = (count) => COMPACT_NUMBER_FORMAT.format(Number(count) || 0);

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatPercentage(value) {
  const change = Number(value) || 0;
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;
}

const DEMO_DASHBOARD_STATS = {
  totalGoldShops: 48,
  activeGoldShops: 39,
  pendingGoldShops: 6,
  rejectedGoldShops: 3,
  totalUsers: 184,
  activeSubscriptions: 41,
  expiredSubscriptions: 7,
  totalRevenue: 1485000,
  changes: {
    totalGoldShops: 14.3,
    totalUsers: 11.8,
    activeSubscriptions: 9.5,
    totalRevenue: 18.4
  }
};

const DEMO_DASHBOARD_ANALYTICS = {
  monthlyRevenue: [
    { label: "Jan", revenue: 82000 },
    { label: "Feb", revenue: 94500 },
    { label: "Mar", revenue: 108000 },
    { label: "Apr", revenue: 116500 },
    { label: "May", revenue: 124000 },
    { label: "Jun", revenue: 132500 },
    { label: "Jul", revenue: 119000 },
    { label: "Aug", revenue: 141000 },
    { label: "Sep", revenue: 136500 },
    { label: "Oct", revenue: 152000 },
    { label: "Nov", revenue: 164500 },
    { label: "Dec", revenue: 178000 }
  ],
  shopRegistrations: [
    { label: "Jan", registrations: 2 },
    { label: "Feb", registrations: 3 },
    { label: "Mar", registrations: 4 },
    { label: "Apr", registrations: 3 },
    { label: "May", registrations: 5 },
    { label: "Jun", registrations: 4 },
    { label: "Jul", registrations: 6 },
    { label: "Aug", registrations: 5 },
    { label: "Sep", registrations: 4 },
    { label: "Oct", registrations: 7 },
    { label: "Nov", registrations: 6 },
    { label: "Dec", registrations: 8 }
  ],
  subscriptionGrowth: [
    { label: "Jan", subscriptions: 14 },
    { label: "Feb", subscriptions: 17 },
    { label: "Mar", subscriptions: 20 },
    { label: "Apr", subscriptions: 22 },
    { label: "May", subscriptions: 25 },
    { label: "Jun", subscriptions: 28 },
    { label: "Jul", subscriptions: 31 },
    { label: "Aug", subscriptions: 33 },
    { label: "Sep", subscriptions: 35 },
    { label: "Oct", subscriptions: 37 },
    { label: "Nov", subscriptions: 39 },
    { label: "Dec", subscriptions: 41 }
  ],
  shopStatus: {
    active: 39,
    expired: 7
  },
  recentShops: [
    {
      id: 101,
      shop_code: "DN-AG-101",
      shop_name: "MetroRide Fleet Solutions",
      owner_name: "Arjun Menon",
      email: "ops@metroride.in",
      mobile: "9840123456",
      plan_name: "Enterprise Fleet",
      created_at: "2026-12-15T10:30:00Z",
      approval_status: "approved"
    },
    {
      id: 102,
      shop_code: "DN-AG-102",
      shop_name: "CityCab Express Mobility",
      owner_name: "Priya Nair",
      email: "admin@citycabexpress.in",
      mobile: "9845678901",
      plan_name: "Growth Taxi Pro",
      created_at: "2026-12-14T14:15:00Z",
      approval_status: "pending"
    },
    {
      id: 103,
      shop_code: "DN-AG-103",
      shop_name: "SouthWing Chauffeurs",
      owner_name: "Karthik Raja",
      email: "fleet@southwing.in",
      mobile: "9789012345",
      plan_name: "Enterprise Fleet",
      created_at: "2026-12-12T09:45:00Z",
      approval_status: "approved"
    },
    {
      id: 104,
      shop_code: "DN-AG-104",
      shop_name: "Apex Highway Rentals",
      owner_name: "Vikram Das",
      email: "hello@apexrentals.in",
      mobile: "9811223344",
      plan_name: "Starter Trial",
      created_at: "2026-12-10T16:20:00Z",
      approval_status: "pending"
    }
  ],
  recentPayments: [
    {
      id: 501,
      paymentId: "PAY-DN-8841",
      shop_name: "MetroRide Fleet Solutions",
      plan_name: "Enterprise Fleet",
      amount: 24999,
      payment_date: "2026-12-15T11:05:00Z",
      payment_method: "UPI",
      payment_status: "paid"
    },
    {
      id: 502,
      paymentId: "PAY-DN-8840",
      shop_name: "SouthWing Chauffeurs",
      plan_name: "Enterprise Fleet",
      amount: 24999,
      payment_date: "2026-12-12T10:15:00Z",
      payment_method: "Bank Transfer",
      payment_status: "paid"
    },
    {
      id: 503,
      paymentId: "PAY-DN-8839",
      shop_name: "CityCab Express Mobility",
      plan_name: "Growth Taxi Pro",
      amount: 12999,
      payment_date: "2026-12-11T15:40:00Z",
      payment_method: "UPI",
      payment_status: "pending"
    },
    {
      id: 504,
      paymentId: "PAY-DN-8838",
      shop_name: "Coastal Cabs & Tours",
      plan_name: "Growth Taxi Pro",
      amount: 12999,
      payment_date: "2026-12-09T09:20:00Z",
      payment_method: "Card",
      payment_status: "paid"
    }
  ]
};

const metricTones = {
  forest: {
    iconBg: "from-[#1AA728] to-emerald-600 shadow-emerald-500/25",
    glow: "bg-emerald-400",
    dot: "bg-[#1AA728]",
    hoverBorder: "hover:border-emerald-300/80",
    stroke: "#1AA728"
  },
  gold: {
    iconBg: "from-teal-500 to-emerald-600 shadow-teal-500/25",
    glow: "bg-teal-400",
    dot: "bg-teal-500",
    hoverBorder: "hover:border-teal-300/80",
    stroke: "#0d9488"
  },
  blue: {
    iconBg: "from-sky-500 to-blue-600 shadow-sky-500/25",
    glow: "bg-sky-400",
    dot: "bg-sky-500",
    hoverBorder: "hover:border-sky-300/80",
    stroke: "#0284c7"
  },
  rust: {
    iconBg: "from-rose-500 to-red-600 shadow-rose-500/25",
    glow: "bg-rose-400",
    dot: "bg-rose-500",
    hoverBorder: "hover:border-rose-300/80",
    stroke: "#e11d48"
  },
  slate: {
    iconBg: "from-cyan-500 to-teal-600 shadow-cyan-500/25",
    glow: "bg-cyan-400",
    dot: "bg-cyan-500",
    hoverBorder: "hover:border-cyan-300/80",
    stroke: "#0891b2"
  },
  indigo: {
    iconBg: "from-violet-500 to-indigo-600 shadow-violet-500/25",
    glow: "bg-violet-400",
    dot: "bg-violet-500",
    hoverBorder: "hover:border-violet-300/80",
    stroke: "#7c3aed"
  },
  teal: {
    iconBg: "from-amber-500 to-orange-500 shadow-amber-500/25",
    glow: "bg-amber-400",
    dot: "bg-amber-500",
    hoverBorder: "hover:border-amber-300/80",
    stroke: "#d97706"
  },
  burgundy: {
    iconBg: "from-[#071210] to-[#1AA728] shadow-emerald-900/25",
    glow: "bg-[#2ADB79]",
    dot: "bg-[#1AA728]",
    hoverBorder: "hover:border-emerald-300/80",
    stroke: "#1AA728"
  }
};

function MiniSparkline({ id, color, trendUp = true }) {
  const gradId = `super-spark-${id}`;
  const linePath = trendUp
    ? "M2 24 C 11 22, 16 15, 24 16 C 32 17, 37 9, 46 10 C 53 11, 58 4, 66 3"
    : "M2 6 C 12 8, 18 13, 26 12 C 35 11, 41 18, 49 17 C 55 16, 60 22, 66 23";
  const areaPath = `${linePath} L 66 28 L 2 28 Z`;

  return (
    <svg viewBox="0 0 68 28" fill="none" className="h-8 w-[70px] shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MetricCard({ id, label, value, fullValue, icon: Icon, change, note, loading, tone = "forest" }) {
  const isPositive = change === undefined ? tone !== "rust" && tone !== "teal" : Number(change) >= 0;
  const colors = metricTones[tone] || metricTones.forest;

  return (
    <article
      className={`group relative isolate flex min-h-[154px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-2xl shadow-[0_8px_28px_rgba(16,41,37,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_36px_rgba(16,41,37,0.11)] ${colors.hoverBorder}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/70 via-transparent to-transparent" />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-35 ${colors.glow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${colors.iconBg} text-white shadow-md ring-4 ring-white/80 transition-transform duration-300 group-hover:scale-105`}
        >
          <Icon size={20} strokeWidth={2} />
        </span>

        {loading ? (
          <div className="h-6 w-16 animate-pulse rounded-full bg-slate-200/80" />
        ) : change !== undefined ? (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              isPositive
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700"
                : "border-rose-500/20 bg-rose-500/10 text-rose-600"
            }`}
          >
            {isPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {formatPercentage(change)}
          </span>
        ) : (
          <span className="inline-flex max-w-[135px] items-center gap-1.5 truncate rounded-full border border-slate-200/80 bg-slate-50/90 px-2.5 py-1 text-[10px] font-bold text-slate-600">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
            <span className="truncate">{note}</span>
          </span>
        )}
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-200/80" />
          ) : (
            <p
              title={fullValue}
              className="truncate text-2xl font-black leading-none tracking-tight text-slate-900 tabular-nums sm:text-[28px]"
            >
              {value}
            </p>
          )}
          <div className="mt-2 flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
            <p className="truncate text-xs font-bold text-slate-600">{label}</p>
          </div>
        </div>

        <MiniSparkline id={id} color={colors.stroke} trendUp={isPositive} />
      </div>

      <div className="relative mt-3 flex items-center justify-between border-t border-slate-900/[0.06] pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>{change !== undefined ? "30-day trend" : "Current status"}</span>
        <span className={change !== undefined ? (isPositive ? "text-emerald-600" : "text-rose-500") : "text-slate-500"}>
          {change !== undefined ? (isPositive ? "Growing" : "Declining") : "Live sync"}
        </span>
      </div>
    </article>
  );
}

function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section
      className={`min-w-0 overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_10px_30px_rgba(16,41,37,0.05)] transition-shadow duration-300 hover:shadow-[0_14px_34px_rgba(16,41,37,0.09)] sm:p-6 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 h-9 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-[#2ADB79] to-[#1AA728]" />
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ChartSkeleton() {
  return (
    <div role="status" aria-label="Loading chart" className="flex h-64 items-end gap-3 border-b border-l border-slate-100 px-5 pb-2">
      {[38, 57, 44, 71, 50, 82, 63, 90, 58, 76, 49, 68].map((height, index) => (
        <div key={index} className="flex-1 animate-pulse rounded-t-md bg-slate-100" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#071210",
      titleColor: "#2ADB79",
      bodyColor: "#FFFFFF",
      borderColor: "rgba(42, 219, 121, 0.3)",
      borderWidth: 1,
      padding: 12,
      cornerRadius: 12,
      displayColors: false
    }
  },
  scales: {
    x: {
      border: { display: false },
      grid: { display: false, drawBorder: false },
      ticks: { color: "#475569", font: { size: 11, weight: "700" }, maxRotation: 0, autoSkip: true }
    },
    y: {
      beginAtZero: true,
      border: { display: false, dash: [4, 4] },
      grid: { color: "#eef2f1", drawBorder: false },
      ticks: { color: "#64748b", font: { size: 11, weight: "600" }, precision: 0 }
    }
  }
};

function StatusBadge({ status }) {
  const value = String(status || "pending").toLowerCase();
  const classes = {
    approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
    pending: "border-amber-200 bg-amber-50 text-amber-800",
    rejected: "border-rose-200 bg-rose-50 text-rose-800",
    paid: "border-emerald-200 bg-emerald-50 text-emerald-800",
    refunded: "border-slate-200 bg-slate-100 text-slate-700",
    failed: "border-rose-200 bg-rose-50 text-rose-800",
    unpaid: "border-amber-200 bg-amber-50 text-amber-800"
  };
  const dotClasses = {
    approved: "bg-emerald-500",
    pending: "bg-amber-500",
    rejected: "bg-rose-500",
    paid: "bg-emerald-500",
    refunded: "bg-slate-500",
    failed: "bg-rose-500",
    unpaid: "bg-amber-500"
  };

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${classes[value] || "border-slate-200 bg-slate-50 text-slate-700"}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClasses[value] || "bg-slate-400"}`} />
      {value}
    </span>
  );
}

function TableLoadingRows({ columns }) {
  return Array.from({ length: 4 }, (_, index) => (
    <tr key={index} aria-hidden="true">
      {Array.from({ length: columns }, (_, columnIndex) => (
        <td key={columnIndex} className="border-b border-slate-100 px-3 py-4">
          <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
        </td>
      ))}
    </tr>
  ));
}

export default function SuperDashboard() {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [actingOnShop, setActingOnShop] = useState(null);
  const requestId = useRef(0);

  const fetchDashboard = useCallback(async (isManual = false) => {
    const currentRequest = ++requestId.current;
    try {
      const [statsResponse, analyticsResponse] = await Promise.all([
        api.get("/super-admin/dashboard/stats"),
        api.get("/super-admin/dashboard/analytics")
      ]);
      const nextStats = statsResponse.data?.data;
      const nextAnalytics = analyticsResponse.data?.data;
      if (!nextStats || !nextAnalytics || currentRequest !== requestId.current) return;
      setStats(nextStats);
      setAnalytics(nextAnalytics);
      setIsDemo(false);
      setLastUpdated(new Date());
      if (isManual) toast.success("Live dashboard refreshed");
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      console.warn("Super Admin dashboard using preview data:", error?.response?.status || error?.message);
      setStats(DEMO_DASHBOARD_STATS);
      setAnalytics(DEMO_DASHBOARD_ANALYTICS);
      setIsDemo(true);
      setLastUpdated(new Date());
      if (isManual) toast.success("Showing fleet preview data");
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => void fetchDashboard(false), 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchDashboard(false);
    }, 30000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void fetchDashboard(false);
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearTimeout(initialFetch);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      requestId.current += 1;
    };
  }, [fetchDashboard]);

  const recentShops = Array.isArray(analytics?.recentShops) ? analytics.recentShops : EMPTY_RECENT_SHOPS;
  const monthlyRevenueItems = useMemo(
    () => (Array.isArray(analytics?.monthlyRevenue) ? analytics.monthlyRevenue : []),
    [analytics?.monthlyRevenue]
  );
  const peakMonthlyRevenue = useMemo(
    () => Math.max(...monthlyRevenueItems.map((item) => Number(item.revenue) || 0), 0),
    [monthlyRevenueItems]
  );
  const totalTwelveMonthRevenue = useMemo(
    () => monthlyRevenueItems.reduce((sum, item) => sum + (Number(item.revenue) || 0), 0),
    [monthlyRevenueItems]
  );

  const revenueChartData = useMemo(() => ({
    labels: monthlyRevenueItems.map((item) => item.label),
    datasets: [{
      label: "Revenue",
      data: monthlyRevenueItems.map((item) => Number(item.revenue) || 0),
      backgroundColor: monthlyRevenueItems.map((item) => {
        const val = Number(item.revenue) || 0;
        return val > 0 && val === peakMonthlyRevenue ? "#1AA728" : "#0F766E";
      }),
      hoverBackgroundColor: "#2ADB79",
      borderRadius: 10,
      borderSkipped: false,
      maxBarThickness: 34,
      categoryPercentage: 0.68,
      barPercentage: 0.78
    }]
  }), [monthlyRevenueItems, peakMonthlyRevenue]);

  const registrationChartData = useMemo(() => ({
    labels: (analytics?.shopRegistrations || []).map((item) => item.label),
    datasets: [{
      label: "Fleet agencies",
      data: (analytics?.shopRegistrations || []).map((item) => item.registrations),
      borderColor: "#1AA728",
      backgroundColor: "rgba(26, 167, 40, 0.14)",
      pointBackgroundColor: "#1AA728",
      pointBorderColor: "#ffffff",
      pointBorderWidth: 2,
      fill: true,
      tension: 0.36,
      pointRadius: 4,
      pointHoverRadius: 6
    }]
  }), [analytics?.shopRegistrations]);

  const subscriptionChartData = useMemo(() => ({
    labels: (analytics?.subscriptionGrowth || []).map((item) => item.label),
    datasets: [{
      label: "Subscriptions",
      data: (analytics?.subscriptionGrowth || []).map((item) => item.subscriptions),
      borderColor: "#0ea5e9",
      backgroundColor: "rgba(14, 165, 233, 0.12)",
      pointBackgroundColor: "#0ea5e9",
      pointBorderColor: "#ffffff",
      pointBorderWidth: 2,
      fill: true,
      tension: 0.36,
      pointRadius: 4,
      pointHoverRadius: 6
    }]
  }), [analytics?.subscriptionGrowth]);

  const activeAgencyCount = analytics?.shopStatus?.active || 0;
  const expiredAgencyCount = analytics?.shopStatus?.expired || 0;
  const totalApprovedAgencies = activeAgencyCount + expiredAgencyCount;
  const activeAgencyPct = totalApprovedAgencies > 0
    ? Math.round((activeAgencyCount / totalApprovedAgencies) * 100)
    : 0;

  const shopStatusChartData = useMemo(() => ({
    labels: ["Active", "Expired"],
    datasets: [{
      data: totalApprovedAgencies > 0 ? [activeAgencyCount, expiredAgencyCount] : [1, 0],
      backgroundColor: totalApprovedAgencies > 0 ? ["#1AA728", "#CBD5E1"] : ["#e2e8f0", "#f1f5f9"],
      borderWidth: 2,
      borderColor: "#ffffff",
      hoverOffset: 5
    }]
  }), [activeAgencyCount, expiredAgencyCount, totalApprovedAgencies]);

  const shopStatusOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: "74%",
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: totalApprovedAgencies > 0,
        backgroundColor: "#071210",
        titleColor: "#2ADB79",
        bodyColor: "#FFFFFF",
        borderColor: "rgba(42, 219, 121, 0.3)",
        borderWidth: 1,
        padding: 10,
        cornerRadius: 10
      }
    }
  }), [totalApprovedAgencies]);

  const summaryCards = [
    { label: "Total Fleet Agencies", value: stats?.totalGoldShops, change: stats?.changes?.totalGoldShops, icon: CarFront, tone: "forest" },
    { label: "Active Fleet Agencies", value: stats?.activeGoldShops, note: "Approved & active", icon: Building2, tone: "gold" },
    { label: "Pending Agencies", value: stats?.pendingGoldShops, note: "Awaiting approval", icon: Clock3, tone: "blue" },
    { label: "Rejected Agencies", value: stats?.rejectedGoldShops, note: "Declined", icon: XCircle, tone: "rust" },
    { label: "Fleet Operators & Users", value: stats?.totalUsers, change: stats?.changes?.totalUsers, icon: Users, tone: "slate" },
    { label: "Active Subscriptions", value: stats?.activeSubscriptions, change: stats?.changes?.activeSubscriptions, icon: ShieldCheck, tone: "indigo" },
    { label: "Expired Subscriptions", value: stats?.expiredSubscriptions, note: "Needs renewal", icon: CalendarDays, tone: "teal" },
    { label: "Total Revenue", value: stats?.totalRevenue, change: stats?.changes?.totalRevenue, icon: IndianRupee, currency: true, tone: "burgundy" }
  ];

  const handleShopDecision = async (shop, decision) => {
    const action = decision === "approve" ? "approve" : "reject";
    const prompt = action === "approve"
      ? `Approve ${shop.shop_name}?`
      : `Reject ${shop.shop_name}? This cannot be undone from the dashboard.`;
    if (!window.confirm(prompt)) return;

    if (isDemo) {
      setAnalytics((current) => {
        if (!current) return current;
        return {
          ...current,
          recentShops: (current.recentShops || []).map((item) =>
            item.id === shop.id
              ? { ...item, approval_status: action === "approve" ? "approved" : "rejected" }
              : item
          )
        };
      });
      toast.success(`Preview: ${shop.shop_name} marked ${action === "approve" ? "approved" : "rejected"}.`);
      return;
    }

    setActingOnShop(shop.id);
    try {
      await api.post(`/super-admin/gold-shops/${shop.id}/${action}`);
      toast.success(`Agency ${action === "approve" ? "approved" : "rejected"}.`);
      setRefreshing(true);
      await fetchDashboard(false);
    } catch (error) {
      console.error(`Failed to ${action} fleet agency:`, error);
      toast.error(error.response?.data?.message || `Unable to ${action} this agency.`);
    } finally {
      setActingOnShop(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
      {/* HERO BANNER */}
      <section
        aria-labelledby="dashboard-welcome-title"
        className="relative flex min-h-[215px] items-center overflow-hidden rounded-3xl border border-[#1AA728]/35 bg-[#071210] px-5 py-7 text-white shadow-[0_20px_50px_rgba(7,18,16,0.24)] ring-1 ring-inset ring-white/10 sm:min-h-[245px] sm:px-9"
      >
        <img
          src="/images/dwelcome.png"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071210]/95 via-[#071210]/78 to-[#071210]/30" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071210]/80 via-transparent to-[#071210]/25" />

        <div className="relative z-10 flex w-full flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#2ADB79]/40 bg-[#1AA728]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#2ADB79] backdrop-blur-md">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2ADB79]" />
                {isDemo ? "Preview Mode" : "Live Fleet Platform"}
              </span>
              {lastUpdated && (
                <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold text-white/80 backdrop-blur-md">
                  Synced {lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
              <button
                type="button"
                aria-label="Refresh dashboard"
                onClick={() => {
                  setRefreshing(true);
                  void fetchDashboard(true);
                }}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:border-[#2ADB79]/50 hover:bg-white/20 disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>

            <h2
              id="dashboard-welcome-title"
              className="text-2xl font-black leading-tight tracking-tight text-white drop-shadow-sm sm:text-4xl"
            >
              Drive<span className="text-[#2ADB79]">Now</span> Fleet Command
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
              Oversee car &amp; taxi booking agencies, monitor active subscription plans, verify partner payments, and track platform-wide mobility revenue in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/superadmin/agencies"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1AA728] to-[#2ADB79] px-4 py-2.5 text-xs font-extrabold text-[#071210] shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:brightness-105"
              >
                <CarFront size={15} />
                Manage Fleet Agencies
              </Link>
              <Link
                to="/superadmin/subscription-plans"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <CreditCard size={15} />
                Configure Plans
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-xl lg:min-w-[330px]">
            <div className="rounded-xl bg-black/25 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2ADB79]">
                <CarFront size={13} />
                <span>Fleet</span>
              </div>
              <p className="mt-1.5 text-lg font-black text-white tabular-nums">
                {formatCompactCount(stats?.activeGoldShops ?? 0)}
              </p>
              <p className="text-[10px] text-white/65">Active agencies</p>
            </div>
            <div className="rounded-xl bg-black/25 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                <Navigation size={13} />
                <span>Plans</span>
              </div>
              <p className="mt-1.5 text-lg font-black text-white tabular-nums">
                {formatCompactCount(stats?.activeSubscriptions ?? 0)}
              </p>
              <p className="text-[10px] text-white/65">Live plans</p>
            </div>
            <div className="rounded-xl bg-black/25 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <TrendingUp size={13} />
                <span>Health</span>
              </div>
              <p className="mt-1.5 text-lg font-black text-white tabular-nums">
                {activeAgencyPct}%
              </p>
              <p className="text-[10px] text-white/65">Active ratio</p>
            </div>
          </div>
        </div>
      </section>

      {/* KPI GRID */}
      <section aria-label="Platform statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card, index) => (
          <MetricCard
            key={card.label}
            id={index}
            {...card}
            value={card.value === undefined
              ? "—"
              : card.currency
                ? formatCompactCurrency(card.value ?? 0)
                : formatCompactCount(card.value)}
            fullValue={card.value === undefined
              ? "—"
              : card.currency
                ? formatCurrency(card.value)
                : formatCount(card.value)}
            loading={loading && !stats}
          />
        ))}
      </section>

      {/* QUICK ACTIONS */}
      <section aria-labelledby="quick-access-title" className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_10px_30px_rgba(16,41,37,0.05)] sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="quick-access-title" className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-700">
              Quick Actions &amp; Shortcuts
            </h2>
            <p className="mt-1 text-xs text-slate-500">One-click access to core fleet platform operations</p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-[#EAFBEE] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#102925]">
            Super Admin Control
          </span>
        </div>
        <nav aria-label="Dashboard shortcuts" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Fleet Agencies", detail: "Review registrations", badge: "Agencies", to: "/superadmin/agencies", icon: CarFront, color: "from-[#071210] to-[#1AA728]" },
            { label: "Fleet Operators", detail: "Manage agency accounts", badge: "Team", to: "/superadmin/users", icon: Users, color: "from-sky-500 to-blue-600" },
            { label: "Subscription Plans", detail: "Manage fleet plans", badge: "Billing", to: "/superadmin/subscription-plans", icon: CreditCard, color: "from-emerald-600 to-[#1AA728]" },
            { label: "Notifications", detail: "Review platform activity", badge: "Alerts", to: "/superadmin/profile?tab=notifications", icon: Bell, color: "from-amber-500 to-orange-500" }
          ].map(({ label, detail, badge, to, icon: Icon, color }) => (
            <Link
              key={label}
              to={to}
              className="group relative flex min-h-[144px] flex-col justify-between rounded-2xl border border-slate-200/75 bg-gradient-to-br from-slate-50/80 to-white p-4 transition-all duration-200 hover:-translate-y-1 hover:border-[#1AA728]/50 hover:from-white hover:to-[#EAFBEE]/60 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1AA728]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white shadow-sm transition-transform group-hover:scale-105`}>
                  <Icon size={19} strokeWidth={1.9} />
                </span>
                <span className="rounded-full border border-slate-200/80 bg-white px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-500 group-hover:border-emerald-200 group-hover:text-[#1AA728]">
                  {badge}
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="block text-xs font-extrabold leading-snug text-slate-800 group-hover:text-[#102925] sm:text-sm">
                    {label}
                  </span>
                  <ArrowUpRight size={14} className="shrink-0 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1AA728]" />
                </div>
                <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{detail}</span>
              </div>
            </Link>
          ))}
        </nav>
      </section>

      {/* ANALYTICS CHARTS */}
      <section aria-label="Platform analytics" className="grid gap-5 xl:grid-cols-2">
        <Panel
          title="Monthly Revenue"
          subtitle="Collected subscription payments · last 12 months"
          action={
            <span className="rounded-full border border-emerald-200 bg-[#EAFBEE] px-3 py-1 text-[11px] font-extrabold text-[#102925]">
              {formatCompactCurrency(totalTwelveMonthRevenue)} total
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="h-64 rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-3">
              <Bar
                data={revenueChartData}
                options={{
                  ...chartOptions,
                  plugins: {
                    ...chartOptions.plugins,
                    tooltip: {
                      ...chartOptions.plugins.tooltip,
                      callbacks: { label: (context) => `Revenue: ${formatCurrency(context.parsed.y)}` }
                    }
                  },
                  scales: {
                    ...chartOptions.scales,
                    y: {
                      ...chartOptions.scales.y,
                      ticks: {
                        ...chartOptions.scales.y.ticks,
                        callback: (value) =>
                          value >= 1000
                            ? `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
                            : `₹${value}`
                      }
                    }
                  }
                }}
              />
            </div>
          )}
        </Panel>

        <Panel
          title="Fleet Agency Registrations"
          subtitle="New agency registrations · last 12 months"
          action={
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-600">
              {formatCount(stats?.totalGoldShops ?? 0)} agencies
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="h-64 rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-3">
              <Line data={registrationChartData} options={chartOptions} />
            </div>
          )}
        </Panel>

        <Panel
          title="Subscription Growth"
          subtitle="Subscriptions created · last 12 months"
          action={
            <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-800">
              {formatCount(stats?.activeSubscriptions ?? 0)} active
            </span>
          }
        >
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="h-64 rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/80 to-white p-3">
              <Line data={subscriptionChartData} options={chartOptions} />
            </div>
          )}
        </Panel>

        <Panel title="Active vs Expired Agencies" subtitle="Latest subscription status for approved agencies">
          {loading && !analytics ? (
            <ChartSkeleton />
          ) : (
            <div className="grid min-h-64 grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
              <div className="relative mx-auto h-56 w-full max-w-[240px]">
                <Doughnut data={shopStatusChartData} options={shopStatusOptions} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-black tracking-tight text-slate-900">
                    {formatCount(totalApprovedAgencies)}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">Approved agencies</span>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-3">
                  <dt className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1AA728]" />
                    Active
                  </dt>
                  <dd className="text-sm font-black text-emerald-800">{formatCount(activeAgencyCount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3">
                  <dt className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                    Expired
                  </dt>
                  <dd className="text-sm font-black text-slate-800">{formatCount(expiredAgencyCount)}</dd>
                </div>
                <div className="rounded-xl border border-slate-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-slate-500">
                  Retention rate: <span className="font-extrabold text-[#1AA728]">{activeAgencyPct}%</span>
                </div>
              </dl>
            </div>
          )}
        </Panel>
      </section>

      {/* TABLES */}
      <section aria-label="Recent platform activity" className="grid grid-cols-1 items-start gap-5">
        <Panel
          title="Recent Agency Registrations"
          subtitle="Latest fleet operator onboarding and approval decisions"
          action={
            <Link
              to="/superadmin/agencies"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EAFBEE] px-3 py-1.5 text-xs font-bold text-[#102925] transition hover:bg-[#1AA728] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1AA728]"
            >
              Manage agencies <ExternalLink size={13} />
            </Link>
          }
        >
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-md shadow-slate-900/[0.04]">
            <table aria-label="Recent agency registrations" className="w-full min-w-[1050px] border-separate border-spacing-0 text-left text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-[#071210] via-[#102925] to-[#1AA728] text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                  <th className="rounded-tl-xl border-b border-white/10 px-4 py-4">Agency ID</th>
                  <th className="border-b border-white/10 px-4 py-4">Agency Name</th>
                  <th className="border-b border-white/10 px-4 py-4">Operator</th>
                  <th className="border-b border-white/10 px-4 py-4">Email / Mobile</th>
                  <th className="border-b border-white/10 px-4 py-4">Plan</th>
                  <th className="border-b border-white/10 px-4 py-4">Registered</th>
                  <th className="border-b border-white/10 px-4 py-4">Approval</th>
                  <th className="rounded-tr-xl border-b border-white/10 px-4 py-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && !analytics ? (
                  <TableLoadingRows columns={8} />
                ) : recentShops.length ? (
                  recentShops.map((shop) => {
                    const approvalStatus = String(shop.approval_status || "pending").toLowerCase();
                    const isActing = actingOnShop === shop.id;
                    return (
                      <tr key={shop.id} className="group border-b border-slate-100 text-slate-700 transition-colors odd:bg-white even:bg-slate-50/45 hover:bg-emerald-50/55">
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="inline-flex rounded-lg border border-emerald-100 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-extrabold tracking-wide text-emerald-800">
                            {shop.shop_code || shop.id}
                          </span>
                        </td>
                        <td className="max-w-[210px] px-4 py-4">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-teal-50 text-[#1AA728] shadow-sm transition group-hover:scale-105">
                              <CarFront size={15} strokeWidth={2} />
                            </span>
                            <span className="truncate font-semibold text-slate-900">{shop.shop_name}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-700">{shop.owner_name || "—"}</td>
                        <td className="px-4 py-4">
                          <span className="block max-w-[190px] truncate font-semibold text-slate-800">{shop.email || "—"}</span>
                          <span className="mt-1 block text-[10px] font-medium text-slate-500">{shop.mobile || "—"}</span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm">
                            {shop.plan_name || "No plan"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays size={13} className="text-slate-400" />
                            {formatDate(shop.created_at)}
                          </span>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={approvalStatus} /></td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/superadmin/agencies/${shop.id}`}
                              aria-label={`View ${shop.shop_name}`}
                              title="View details"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            >
                              <ExternalLink size={14} />
                            </Link>
                            {approvalStatus === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleShopDecision(shop, "approve")}
                                  disabled={isActing}
                                  aria-label={`Approve ${shop.shop_name}`}
                                  title="Approve"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
                                >
                                  {isActing ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={15} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleShopDecision(shop, "reject")}
                                  disabled={isActing}
                                  aria-label={`Reject ${shop.shop_name}`}
                                  title="Reject"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-50"
                                >
                                  <X size={15} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                      <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#1AA728]">
                        <CarFront size={20} />
                      </span>
                      <span className="font-semibold text-slate-700">No recent agency registrations</span>
                      <span className="mt-1 block text-xs text-slate-400">New fleet operator registrations will appear here.</span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Recent Payments"
          subtitle="Latest subscription transactions across fleet agencies"
          action={
            <Link
              to="/superadmin/payments"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EAFBEE] px-3 py-1.5 text-xs font-bold text-[#102925] transition hover:bg-[#1AA728] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1AA728]"
            >
              Payment management <ExternalLink size={13} />
            </Link>
          }
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-lg shadow-slate-900/[0.05]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-emerald-50/50 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-white text-[#1AA728] shadow-sm">
                  <CreditCard size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-800">Subscription transaction activity</p>
                  <p className="mt-0.5 text-[10px] text-slate-500">Latest payments across all fleet agencies</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-white px-3 py-1.5 text-[10px] font-bold text-emerald-800 shadow-sm">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {formatCount(analytics?.recentPayments?.length || 0)} recent
              </span>
            </div>
            <div className="overflow-x-auto">
              <table aria-label="Recent payments" className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-[#071210] via-[#102925] to-[#1AA728] text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                    <th className="rounded-tl-xl border-b border-white/10 px-4 py-4">Payment ID</th>
                    <th className="border-b border-white/10 px-4 py-4">Fleet Agency</th>
                    <th className="border-b border-white/10 px-4 py-4">Plan</th>
                    <th className="border-b border-white/10 px-4 py-4">Amount</th>
                    <th className="border-b border-white/10 px-4 py-4">Payment date</th>
                    <th className="border-b border-white/10 px-4 py-4">Method</th>
                    <th className="rounded-tr-xl border-b border-white/10 px-4 py-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !analytics ? (
                    <TableLoadingRows columns={7} />
                  ) : analytics?.recentPayments?.length ? (
                    analytics.recentPayments.map((payment) => (
                      <tr key={payment.id} className="group border-b border-slate-100 text-slate-700 transition-colors odd:bg-white even:bg-slate-50/45 hover:bg-emerald-50/55">
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-700">
                            {payment.paymentId}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="inline-flex items-center gap-2 font-extrabold text-slate-900">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-[#1AA728]">
                              <CarFront size={14} />
                            </span>
                            {payment.shop_name}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm">
                            {payment.plan_name}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="inline-flex rounded-lg border border-emerald-200/80 bg-gradient-to-r from-emerald-50 to-teal-50 px-3 py-1.5 font-extrabold tracking-tight text-emerald-800 shadow-sm shadow-emerald-900/[0.04]">
                            {formatCurrency(payment.amount)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays size={13} className="text-slate-400" />
                            {formatDate(payment.payment_date)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-1.5 font-semibold text-slate-600">
                            <CreditCard size={13} className="text-slate-400" />
                            {payment.payment_method || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={payment.payment_status} /></td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                        <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                          <CreditCard size={20} />
                        </span>
                        <span className="font-semibold text-slate-700">No recent payment records</span>
                        <span className="mt-1 block text-xs text-slate-400">New transactions will appear here.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </section>
    </div>
  );
}
