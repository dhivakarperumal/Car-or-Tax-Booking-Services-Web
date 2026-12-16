import { useCallback, useContext, useEffect, useState } from "react";
import { AuthContext } from "../PrivateRouter/AuthContext";
import { useAdmin } from "../PrivateRouter/AdminContext";
import api from "../api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { resolveMediaUrl } from "../utils/media";
import {
  FiShoppingBag,
  FiUsers,
  FiBox,
  FiClock,
  FiAlertTriangle,
  FiTrendingUp,
  FiTrendingDown,
  FiEye,
  FiTag,
  FiArrowRight,
  FiCheckCircle,
  FiMapPin,
  FiStar,
  FiCreditCard,
  FiUserCheck,
} from "react-icons/fi";
import { FaCar, FaRupeeSign, FaTruck } from "react-icons/fa";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
} from "chart.js";

const getDashboardImageUrl = (image) => {
  const imageValue = Array.isArray(image) ? image[0] : image;
  const imagePath = imageValue && typeof imageValue === "object" ? imageValue.url : imageValue;
  return typeof imagePath === "string" ? resolveMediaUrl(imagePath.trim()) : "";
};

const formatOrderDate = (value) => {
  if (!value) return "Date unavailable";

  let date = new Date(value);
  if (Number.isNaN(date.getTime()) && typeof value === "string") {
    date = new Date(value.replace(" ", "T"));
  }

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const formatOrderDateTime = (value) => {
  if (!value) return "Schedule pending";

  let date = new Date(value);
  if (Number.isNaN(date.getTime()) && typeof value === "string") {
    date = new Date(value.replace(" ", "T"));
  }

  return Number.isNaN(date.getTime())
    ? "Schedule pending"
    : date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const formatInr = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

const bookingStatusLabels = {
  "Order Placed": "New Booking",
  Confirmed: "Confirmed",
  Packed: "Driver Assigned",
  Shipped: "Trip in Progress",
  "Out for Delivery": "Trip in Progress",
  Delivered: "Completed",
  Cancelled: "Cancelled",
};

const dummyRevenueByRange = {
  week: [
    { month: "Mon", revenue: 42500 },
    { month: "Tue", revenue: 56200 },
    { month: "Wed", revenue: 48900 },
    { month: "Thu", revenue: 64100 },
    { month: "Fri", revenue: 79400 },
    { month: "Sat", revenue: 94800 },
    { month: "Sun", revenue: 88600 },
  ],
  month: [
    { month: "Week 1", revenue: 112000 },
    { month: "Week 2", revenue: 134500 },
    { month: "Week 3", revenue: 128900 },
    { month: "Week 4", revenue: 156400 },
  ],
  all: [
    { month: "Jan", revenue: 210000 },
    { month: "Feb", revenue: 245000 },
    { month: "Mar", revenue: 290000 },
    { month: "Apr", revenue: 312000 },
    { month: "May", revenue: 356000 },
    { month: "Jun", revenue: 389000 },
    { month: "Jul", revenue: 412000 },
    { month: "Aug", revenue: 438000 },
    { month: "Sep", revenue: 405000 },
    { month: "Oct", revenue: 452000 },
    { month: "Nov", revenue: 471000 },
    { month: "Dec", revenue: 482500 },
  ],
};

const buildDummyDashboardData = (range = "week") => ({
  isDemo: true,
  stats: [
    { label: "Total Revenue", value: "₹4,82,500", trend: "+18.4%", trendUp: true, icon: "rupee" },
    { label: "Total Bookings", value: "1,248", trend: "+12.6%", trendUp: true, icon: "bag" },
    { label: "Active Fleet", value: "64", trend: "+4.2%", trendUp: true, icon: "saree" },
    { label: "Riders & Customers", value: "892", trend: "+9.8%", trendUp: true, icon: "users" },
    { label: "Pending Requests", value: "19", trend: "+3.1%", trendUp: true, icon: "pending" },
    { label: "Trips in Progress", value: "27", trend: "+6.5%", trendUp: true, icon: "truck" },
    { label: "Low Availability", value: "4", trend: "↓ 2.0%", trendUp: false, icon: "lowstock" },
    { label: "Active Promo Rides", value: "148", trend: "+14.2%", trendUp: true, icon: "offer" },
  ],
  revenueTrends: dummyRevenueByRange[range] || dummyRevenueByRange.week,
  orderStatusCounts: {
    "Order Placed": 19,
    Confirmed: 42,
    Packed: 28,
    Shipped: 27,
    Delivered: 1094,
    Cancelled: 38,
  },
  lowStockAlerts: [
    { id: 3, name: "Toyota Fortuner", vehicleCode: "CB-VH-003", registrationNumber: "TN01AB1003", category: "Luxury", status: "Booked", publishStatus: "Published", alertType: "Booked", stock: 0, img: "" },
    { id: 7, name: "Mahindra Thar", vehicleCode: "CB-VH-007", registrationNumber: "TN01AB1007", category: "SUV", status: "Booked", publishStatus: "Published", alertType: "Booked", stock: 0, img: "" },
    { id: 12, name: "Maruti Ertiga", vehicleCode: "CB-VH-012", registrationNumber: "TN01AB1012", category: "MUV", status: "Maintenance", publishStatus: "Published", alertType: "Maintenance", stock: 0, img: "" },
    { id: 23, name: "Mahindra Scorpio N", vehicleCode: "CB-VH-023", registrationNumber: "TN01AB1022", category: "SUV", status: "Booked", publishStatus: "Published", alertType: "Booked", stock: 0, img: "" },
  ],
  recentOrders: [
    { id: "CB-BK-006", bookingCode: "CB-BK-006", customer: "Arjun Menon", date: "2026-12-12", amount: "₹4,850", status: "Order Placed" },
    { id: "CB-BK-005", bookingCode: "CB-BK-005", customer: "Priya Nair", date: "2026-12-12", amount: "₹2,340", status: "Confirmed" },
    { id: "CB-BK-004", bookingCode: "CB-BK-004", customer: "Karthik Raja", date: "2026-12-11", amount: "₹6,900", status: "Shipped" },
    { id: "CB-BK-003", bookingCode: "CB-BK-003", customer: "Sneha Iyer", date: "2026-12-11", amount: "₹1,450", status: "Delivered" },
    { id: "CB-BK-002", bookingCode: "CB-BK-002", customer: "Vikram Das", date: "2026-12-10", amount: "₹3,200", status: "Out for Delivery" },
    { id: "CB-BK-001", bookingCode: "CB-BK-001", customer: "Meera Krishnan", date: "2026-12-10", amount: "₹1,890", status: "Cancelled" },
  ],
  topProducts: [
    { id: 6, name: "Toyota Innova Crysta", cat: "MUV • 7 Seater", sales: 184, revenue: 828000, img: "" },
    { id: 2, name: "Hyundai Creta SX", cat: "SUV • 5 Seater", sales: 152, revenue: 532000, img: "" },
    { id: 1, name: "Maruti Swift Dzire", cat: "Sedan • 5 Seater", sales: 139, revenue: 250200, img: "" },
    { id: 10, name: "Honda City ZX", cat: "Sedan • 5 Seater", sales: 106, revenue: 296800, img: "" },
    { id: 7, name: "Mahindra Thar 4x4", cat: "SUV • 4 Seater", sales: 88, revenue: 484000, img: "" },
  ],
  upcomingTrips: [
    {
      id: "CB-BK-006",
      numericId: 6,
      customer: "Arjun Menon",
      vehicle: "Toyota Innova Hycross",
      pickupLocation: "Chennai Airport",
      dropLocation: "Pondicherry",
      pickupAt: "2026-12-16T17:30:00",
      driverName: "Arun Kumar",
      status: "Shipped",
    },
    {
      id: "CB-BK-005",
      numericId: 5,
      customer: "Priya Nair",
      vehicle: "Hyundai Creta SX",
      pickupLocation: "T Nagar",
      dropLocation: "Mahabalipuram",
      pickupAt: "2026-12-16T19:00:00",
      driverName: "",
      status: "Confirmed",
    },
    {
      id: "CB-BK-004",
      numericId: 4,
      customer: "Karthik Raja",
      vehicle: "Maruti Swift Dzire",
      pickupLocation: "Chennai Central",
      dropLocation: "Vellore",
      pickupAt: "2026-12-17T08:00:00",
      driverName: "Rahul Verma",
      status: "Packed",
    },
  ],
  driverSummary: {
    total: 12,
    available: 7,
    onTrip: 4,
    offDuty: 1,
    roster: [
      { id: 1, driverCode: "DRV-001", name: "Arun Kumar", rating: 4.9, completedTrips: 142, availability: "Available", city: "Chennai", portrait: "" },
      { id: 2, driverCode: "DRV-002", name: "Meena Devi", rating: 4.8, completedTrips: 118, availability: "Available", city: "Coimbatore", portrait: "" },
      { id: 3, driverCode: "DRV-003", name: "Rahul Verma", rating: 4.9, completedTrips: 96, availability: "On Trip", city: "Bangalore", portrait: "" },
      { id: 4, driverCode: "DRV-004", name: "Vijay Raj", rating: 4.7, completedTrips: 84, availability: "Available", city: "Madurai", portrait: "" },
    ],
  },
  financialSummary: {
    totalRevenue: 482500,
    totalExpenses: 118400,
    netBalance: 364100,
    paidAmount: 348000,
    pendingAmount: 134500,
    paidCount: 18,
    pendingCount: 8,
    totalVehicles: 64,
    activeVehicles: 58,
  },
});

const hasLiveDashboardPayload = (payload) =>
  Boolean(payload && Array.isArray(payload.stats) && payload.stats.length > 0);

const statCardThemes = [
  {
    iconBg: "from-[#1AA728] to-emerald-600 shadow-emerald-500/25",
    glow: "bg-emerald-400",
    dot: "bg-[#1AA728]",
    hoverBorder: "hover:border-emerald-300/70",
    stroke: "#1AA728",
  },
  {
    iconBg: "from-teal-500 to-emerald-600 shadow-teal-500/25",
    glow: "bg-teal-400",
    dot: "bg-teal-500",
    hoverBorder: "hover:border-teal-300/70",
    stroke: "#0d9488",
  },
  {
    iconBg: "from-sky-500 to-blue-600 shadow-sky-500/25",
    glow: "bg-sky-400",
    dot: "bg-sky-500",
    hoverBorder: "hover:border-sky-300/70",
    stroke: "#0284c7",
  },
  {
    iconBg: "from-emerald-600 to-teal-700 shadow-emerald-600/25",
    glow: "bg-emerald-300",
    dot: "bg-emerald-600",
    hoverBorder: "hover:border-emerald-300/70",
    stroke: "#059669",
  },
  {
    iconBg: "from-amber-500 to-orange-500 shadow-amber-500/25",
    glow: "bg-amber-400",
    dot: "bg-amber-500",
    hoverBorder: "hover:border-amber-300/70",
    stroke: "#d97706",
  },
  {
    iconBg: "from-cyan-500 to-teal-600 shadow-cyan-500/25",
    glow: "bg-cyan-400",
    dot: "bg-cyan-500",
    hoverBorder: "hover:border-cyan-300/70",
    stroke: "#0891b2",
  },
  {
    iconBg: "from-rose-500 to-red-600 shadow-rose-500/25",
    glow: "bg-rose-400",
    dot: "bg-rose-500",
    hoverBorder: "hover:border-rose-300/70",
    stroke: "#e11d48",
  },
  {
    iconBg: "from-[#102925] to-emerald-800 shadow-emerald-900/25",
    glow: "bg-primary-light",
    dot: "bg-primary",
    hoverBorder: "hover:border-emerald-300/70",
    stroke: "#1AA728",
  },
];

const MiniSparkline = ({ id, color, trendUp }) => {
  const gradId = `spark-grad-${id}`;
  const linePath = trendUp
    ? "M2 24 C 11 22, 16 15, 24 16 C 32 17, 37 9, 46 10 C 53 11, 58 4, 66 3"
    : "M2 5 C 12 6, 18 12, 26 11 C 35 10, 41 18, 49 17 C 55 16, 60 22, 66 24";
  const areaPath = `${linePath} L 66 28 L 2 28 Z`;

  return (
    <svg viewBox="0 0 68 28" fill="none" className="w-[72px] h-8 shrink-0" aria-hidden="true">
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
};

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, profileName } = useContext(AuthContext);
  const { dashboardData, setDashboardCached } = useAdmin();
  const [loading, setLoading] = useState(false);
  const [salesRange, setSalesRange] = useState("week");

  const fetchDashboardData = useCallback(
    async (range = "week", isManualRefresh = false) => {
      try {
        const response = await api.get("/dashboard", { params: { range } });
        if (hasLiveDashboardPayload(response.data)) {
          setDashboardCached(response.data);
        } else {
          setDashboardCached(buildDummyDashboardData(range));
        }
      } catch {
        setDashboardCached(buildDummyDashboardData(range));
        if (isManualRefresh) {
          toast.success("Showing demo dashboard data");
        }
      } finally {
        setLoading(false);
      }
    },
    [setDashboardCached]
  );

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const response = await api.get("/dashboard", { params: { range: "week" } });
        if (active) {
          setDashboardCached(
            hasLiveDashboardPayload(response.data)
              ? response.data
              : buildDummyDashboardData("week")
          );
        }
      } catch {
        if (active) {
          setDashboardCached(buildDummyDashboardData("week"));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, [setDashboardCached]);

  const getStatusStyle = (status) => {
    switch (status) {
      case "Delivered":
        return "bg-emerald-50 text-emerald-700 border border-emerald-200/80";
      case "Confirmed":
        return "bg-sky-50 text-sky-700 border border-sky-200/80";
      case "Shipped":
        return "bg-amber-50 text-amber-700 border border-amber-200/80";
      case "Packed":
      case "Out for Delivery":
        return "bg-indigo-50 text-indigo-700 border border-indigo-200/80";
      case "Order Placed":
      case "Pending":
        return "bg-green-light text-primary-dark border border-green-soft";
      case "Cancelled":
        return "bg-rose-50 text-rose-600 border border-rose-200/80";
      default:
        return "bg-slate-100 text-slate-600 border border-slate-200";
    }
  };

  const getStatIcon = (iconStr) => {
    switch (iconStr) {
      case "saree":
        return <FaCar size={18} />;
      case "bag":
        return <FiShoppingBag size={18} />;
      case "rupee":
        return <FaRupeeSign size={18} />;
      case "pending":
        return <FiClock size={18} />;
      case "truck":
        return <FaTruck size={18} />;
      case "users":
        return <FiUsers size={18} />;
      case "lowstock":
        return <FiAlertTriangle size={18} />;
      case "offer":
        return <FiTag size={18} />;
      default:
        return <FiBox size={18} />;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 min-h-[60vh]">
        <div className="w-11 h-11 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        <p className="text-slate-500 font-semibold text-sm">
          Loading DriveNow Dashboard...
        </p>
      </div>
    );
  }

  const activeDashboard = hasLiveDashboardPayload(dashboardData)
    ? dashboardData
    : buildDummyDashboardData(salesRange);

  const {
    isDemo = false,
    stats = [],
    recentOrders = [],
    topProducts = [],
    lowStockAlerts = [],
    revenueTrends = [],
    orderStatusCounts = {},
    upcomingTrips = [],
    driverSummary = { total: 0, available: 0, onTrip: 0, offDuty: 0, roster: [] },
    financialSummary = {
      totalRevenue: 0,
      totalExpenses: 0,
      netBalance: 0,
      paidAmount: 0,
      pendingAmount: 0,
      paidCount: 0,
      pendingCount: 0,
      totalVehicles: 0,
      activeVehicles: 0,
    },
  } = activeDashboard;

  const totalCollectionBase =
    (financialSummary.paidAmount || 0) + (financialSummary.pendingAmount || 0);
  const collectionPct =
    totalCollectionBase > 0
      ? Math.round(((financialSummary.paidAmount || 0) / totalCollectionBase) * 100)
      : 0;
  const fleetReadinessPct =
    financialSummary.totalVehicles > 0
      ? Math.round(((financialSummary.activeVehicles || 0) / financialSummary.totalVehicles) * 100)
      : 0;
  const driverReadyPct =
    driverSummary.total > 0
      ? Math.round(((driverSummary.available || 0) / driverSummary.total) * 100)
      : 0;
  const maxTopProductSales =
    topProducts.length > 0
      ? Math.max(...topProducts.map((p) => Number(p.sales) || 0), 1)
      : 1;

  const revenueValues = revenueTrends.map((t) => Number(t.revenue) || 0);
  const periodRevenueTotal = revenueValues.reduce((sum, val) => sum + val, 0);
  const periodRevenueAvg =
    revenueValues.length > 0 ? Math.round(periodRevenueTotal / revenueValues.length) : 0;
  const peakRevenueValue = revenueValues.length > 0 ? Math.max(...revenueValues) : 0;
  const peakBucket =
    revenueTrends.find((t) => (Number(t.revenue) || 0) === peakRevenueValue) || null;

  const barChartData = {
    labels:
      revenueTrends.length > 0
        ? revenueTrends.map((t) => t.month)
        : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    datasets: [
      {
        label: "Revenue",
        data:
          revenueTrends.length > 0
            ? revenueValues
            : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        backgroundColor:
          revenueTrends.length > 0
            ? revenueValues.map((val) =>
                val > 0 && val === peakRevenueValue ? "#1AA728" : "#0F766E",
              )
            : "#0F766E",
        hoverBackgroundColor: "#2ADB79",
        borderRadius: 10,
        borderSkipped: false,
        maxBarThickness: 38,
        categoryPercentage: 0.68,
        barPercentage: 0.78,
      },
    ],
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#002F28",
        titleColor: "#F5C45E",
        bodyColor: "#FFFFFF",
        borderColor: "rgba(245,196,94,0.35)",
        borderWidth: 1,
        padding: 12,
        cornerRadius: 12,
        displayColors: false,
        callbacks: {
          label: (context) => `Revenue: ₹${Number(context.parsed.y || 0).toLocaleString("en-IN")}`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        border: { display: false, dash: [4, 4] },
        ticks: {
          callback: (value) =>
            value >= 1000
              ? `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
              : `₹${value}`,
          color: "#64748b",
          font: { size: 11, weight: "600" },
        },
        grid: { color: "#eef2f1", drawBorder: false },
      },
      x: {
        border: { display: false },
        ticks: { color: "#475569", font: { size: 11, weight: "700" } },
        grid: { display: false, drawBorder: false },
      },
    },
  };

  const salesRangeOptions = [
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
    { value: "all", label: "All Time" },
  ];

  const statusLabels = [
    "Order Placed",
    "Confirmed",
    "Packed",
    "Shipped",
    "Delivered",
    "Cancelled",
  ];
  const statusColors = ["#2ADB79", "#0ea5e9", "#6366f1", "#f59e0b", "#1AA728", "#f43f5e"];
  const statusBgCols = [
    "bg-primary-light",
    "bg-sky-500",
    "bg-indigo-500",
    "bg-amber-500",
    "bg-primary",
    "bg-rose-500",
  ];

  const statusCounts = statusLabels.map((s) => orderStatusCounts[s] || 0);
  const totalOrders = statusCounts.reduce((a, b) => a + b, 0);

  const doughnutData = {
    labels:
      totalOrders > 0
        ? statusLabels.map((status) => bookingStatusLabels[status] || status)
        : ["No Bookings"],
    datasets: [
      {
        data: totalOrders > 0 ? statusCounts : [1],
        backgroundColor: totalOrders > 0 ? statusColors : ["#e2e8f0"],
        borderWidth: 2,
        borderColor: "#ffffff",
        hoverOffset: totalOrders > 0 ? 4 : 0,
        cutout: "74%",
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: totalOrders > 0,
        backgroundColor: "#002F28",
        titleColor: "#F5C45E",
        bodyColor: "#FFFFFF",
        borderColor: "rgba(245,196,94,0.35)",
        borderWidth: 1,
        padding: 10,
        cornerRadius: 10,
        callbacks: {
          label: (context) => {
            const count = Number(context.parsed || 0);
            const pct = totalOrders > 0 ? ((count / totalOrders) * 100).toFixed(1) : "0";
            return ` ${count} bookings (${pct}%)`;
          },
        },
      },
    },
  };

  const orderStats = statusLabels.map((label, i) => {
    const pctNum = totalOrders > 0 ? (statusCounts[i] / totalOrders) * 100 : 0;
    return {
      label: bookingStatusLabels[label] || label,
      count: statusCounts[i],
      pctNum,
      pct: `${pctNum.toFixed(1)}%`,
      color: statusBgCols[i],
    };
  });

  const quickActions = [
    {
      label: "Add Vehicle",
      desc: "Expand fleet",
      icon: <FaCar size={17} />,
      iconGradient: "from-[#002F28] to-[#004D40] shadow-emerald-950/20",
      hoverRing: "hover:border-[#004D40]/40 hover:bg-emerald-50/40",
      badgeText: "Fleet",
      path: "/admin/products/add",
    },
    {
      label: "New Bookings",
      desc: "Pending requests",
      icon: <FiShoppingBag size={17} />,
      iconGradient: "from-sky-500 to-blue-600 shadow-sky-500/25",
      hoverRing: "hover:border-sky-300 hover:bg-sky-50/40",
      badgeText: "Queue",
      path: "/admin/orders/new",
    },
    {
      label: "All Bookings",
      desc: "Track & dispatch",
      icon: <FaTruck size={17} />,
      iconGradient: "from-[#1AA728] to-emerald-600 shadow-emerald-500/25",
      hoverRing: "hover:border-emerald-300 hover:bg-emerald-50/40",
      badgeText: "Trips",
      path: "/admin/orders/all",
    },
    {
      label: "Drivers",
      desc: "Manage chauffeurs",
      icon: <FiCheckCircle size={17} />,
      iconGradient: "from-teal-500 to-emerald-700 shadow-teal-500/25",
      hoverRing: "hover:border-teal-300 hover:bg-teal-50/40",
      badgeText: "Team",
      path: "/admin/drivers",
    },
    {
      label: "Customers",
      desc: "Riders list",
      icon: <FiUsers size={17} />,
      iconGradient: "from-amber-500 to-orange-500 shadow-amber-500/25",
      hoverRing: "hover:border-amber-300 hover:bg-amber-50/40",
      badgeText: "Riders",
      path: "/admin/users/all",
    },
    {
      label: "Expenses",
      desc: "Fleet spending",
      icon: <FaRupeeSign size={16} />,
      iconGradient: "from-rose-500 to-red-600 shadow-rose-500/25",
      hoverRing: "hover:border-rose-300 hover:bg-rose-50/40",
      badgeText: "Finance",
      path: "/admin/expenses",
    },
  ];

  const adminDisplayName = profileName || user?.username || user?.name || "Admin";
  return (
    <div className="space-y-6 pb-8">
      {/* HERO SUMMARY BANNER */}
      <section className="relative overflow-hidden rounded-3xl bg-[#071210] border border-primary/35 min-h-[210px] sm:min-h-[250px] px-6 py-8 sm:px-9 sm:py-10 flex items-center text-white shadow-[0_18px_44px_rgba(7,18,16,0.22)]">
        {/* Banner Background Image & Scrims */}
        <img
          src="/images/dwelcome.png"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071210]/92 via-[#071210]/72 to-[#071210]/35" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071210]/75 via-transparent to-[#071210]/25" />

        <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/25 backdrop-blur-md border border-primary-light/40 text-[10px] font-bold uppercase tracking-wider text-primary-light">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-light animate-pulse" />
                {isDemo ? "Demo Preview" : "Live MySQL Operations"}
              </div>
              <button
                type="button"
                onClick={() => fetchDashboardData(salesRange, true)}
                className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-[10px] font-bold uppercase tracking-wider text-white transition cursor-pointer"
              >
                Refresh Live Data
              </button>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight drop-shadow-sm">
              Welcome back, <span className="text-primary-light">{adminDisplayName}</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/85 max-w-xl leading-relaxed drop-shadow-sm">
              Your complete mobility workspace is ready. Monitor live bookings, fleet availability,
              customer activity and revenue performance while keeping every trip moving smoothly.
            </p>
          </div>
        </div>
      </section>

      {/* TOP KPI GRID */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const theme = statCardThemes[i % statCardThemes.length];
          const trendText = String(stat.trend || "").replace("+", "").replace("↓", "").trim();

          return (
            <div
              key={i}
              className={`relative rounded-2xl p-5 bg-white/65 backdrop-blur-2xl border border-white/85 ${theme.hoverBorder} shadow-[0_8px_28px_rgba(16,41,37,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] hover:bg-white/85 hover:shadow-[0_16px_34px_rgba(16,41,37,0.1)] hover:-translate-y-1 transition-all duration-300 group overflow-hidden`}
            >
              {/* Frosted glass specular sheen & corner glow */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/65 via-transparent to-transparent" />
              <div
                className={`pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full blur-2xl opacity-20 group-hover:opacity-35 transition-opacity ${theme.glow}`}
              />

              <div className="relative flex flex-col gap-4">
                {/* Top row: Icon pod + Trend badge */}
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${theme.iconBg} text-white flex items-center justify-center shrink-0 ring-4 ring-white/75 shadow-md group-hover:scale-105 transition-transform duration-300`}
                  >
                    {getStatIcon(stat.icon)}
                  </div>

                  {trendText && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border backdrop-blur-sm ${
                        stat.trendUp
                          ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                          : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                      }`}
                    >
                      {stat.trendUp ? <FiTrendingUp size={11} /> : <FiTrendingDown size={11} />}
                      {trendText}
                    </span>
                  )}
                </div>

                {/* Middle row: Metric value + Area sparkline */}
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-2xl sm:text-[27px] font-black tracking-tight text-slate-900 leading-none tabular-nums truncate">
                      {stat.value}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-2">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme.dot}`} />
                      <p className="text-xs font-bold text-slate-600 truncate">
                        {stat.label}
                      </p>
                    </div>
                  </div>

                  <MiniSparkline id={i} color={theme.stroke} trendUp={Boolean(stat.trendUp)} />
                </div>

                {/* Footer meta */}
                <div className="pt-2.5 border-t border-slate-900/[0.06] flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>30-day trend</span>
                  <span className={stat.trendUp ? "text-emerald-600" : "text-rose-500"}>
                    {stat.trendUp ? "On track" : "Needs review"}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* QUICK ACTIONS */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#002F28] to-[#004D40] text-[#F5C45E] shadow-xs">
              <FiBox size={16} />
            </span>
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Quick Actions
              </h3>
              <p className="text-xs text-slate-500">
                Jump directly to common admin workflows
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#004D40]/15 bg-[#EAFBEE] px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#004D40]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1AA728]" />
            6 Shortcuts
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {quickActions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.path)}
              className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_4px_16px_rgba(16,41,37,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${action.hoverRing}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md transition-transform duration-200 group-hover:scale-105 ${action.iconGradient}`}
                >
                  {action.icon}
                </div>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100/80 text-slate-400 transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-[#004D40] group-hover:text-[#F5C45E]">
                  <FiArrowRight size={13} />
                </span>
              </div>

              <div className="mt-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {action.badgeText}
                </span>
                <p className="mt-0.5 truncate text-sm font-extrabold text-slate-800 group-hover:text-[#004D40]">
                  {action.label}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {action.desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ANALYTICS & LOW AVAILABILITY */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Booking Revenue Bar Chart */}
        <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs flex flex-col">
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#002F28] to-[#004D40] text-[#F5C45E] shadow-xs">
                <FaRupeeSign size={15} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Booking Revenue</h3>
                <p className="text-xs text-slate-500">
                  Revenue trend across the selected period
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {salesRangeOptions.map((option) => {
                const active = salesRange === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setSalesRange(option.value);
                      fetchDashboardData(option.value, true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#004D40] text-white shadow-xs"
                        : "text-slate-600 hover:text-[#004D40]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col">
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-xl border border-[#E2E8E5] bg-[#F8FAF9] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Period Total
                </p>
                <p className="mt-1 text-sm sm:text-base font-black text-[#004D40] truncate">
                  {formatInr(periodRevenueTotal)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-[#EAFBEE]/60 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Peak {peakBucket ? `(${peakBucket.month})` : ""}
                </p>
                <p className="mt-1 text-sm sm:text-base font-black text-[#168522] truncate">
                  {formatInr(peakRevenueValue)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8E5] bg-[#F8FAF9] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Average
                </p>
                <p className="mt-1 text-sm sm:text-base font-black text-slate-800 truncate">
                  {formatInr(periodRevenueAvg)}
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-[240px]">
              <Bar data={barChartData} options={barChartOptions} />
            </div>
          </div>
        </div>

        {/* Bookings Overview Doughnut */}
        <div className="lg:col-span-3 overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#1AA728] text-white shadow-xs">
                <FiShoppingBag size={15} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Bookings Overview</h3>
                <p className="text-xs text-slate-500">Status distribution</p>
              </div>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col">
            <div className="relative h-44 flex items-center justify-center mb-5">
              <Doughnut data={doughnutData} options={doughnutOptions} />
              <div className="absolute flex flex-col items-center pointer-events-none">
                <span className="text-2xl font-black text-[#002F28] leading-none">
                  {totalOrders.toLocaleString("en-IN")}
                </span>
                <span className="mt-1 rounded-full bg-[#EAFBEE] px-2 py-0.5 text-[10px] font-bold text-[#004D40]">
                  Total Bookings
                </span>
              </div>
            </div>

            <div className="space-y-2.5 mt-auto">
              {orderStats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-100 bg-[#F8FAF9]/70 px-3 py-2 transition-colors hover:border-[#004D40]/20 hover:bg-[#F8FAF9]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-700 font-bold min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.color}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-extrabold text-slate-900">{item.count}</span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        ({item.pct})
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className={`h-full rounded-full ${item.color} transition-all duration-500`}
                      style={{ width: `${Math.min(100, item.pctNum)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Low Vehicle Availability */}
        <div className="lg:col-span-3 overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xs">
                <FiAlertTriangle size={15} />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate">Low Availability</h3>
                <p className="text-xs text-slate-500 truncate">Booked, maintenance &amp; draft fleet</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/products/all")}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              <span>Fleet</span>
              <FiArrowRight size={12} />
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            {lowStockAlerts.length > 0 ? (
              <div className="space-y-2.5 overflow-y-auto max-h-[340px]">
                {lowStockAlerts.map((item, i) => {
                  const imageUrl = getDashboardImageUrl(item.img);
                  const badgeLabel =
                    item.alertType ||
                    (Number(item.stock) <= 0 ? "Unavailable" : "Draft");
                  const isMaintenance = badgeLabel === "Maintenance" || badgeLabel === "Unavailable";
                  const isBooked = badgeLabel === "Booked";
                  const badgeClasses = isMaintenance
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : isBooked
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-slate-100 text-slate-600 border-slate-200";
                  const subMeta = [item.registrationNumber || item.vehicleCode, item.category]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <button
                      key={item.id || i}
                      type="button"
                      onClick={() =>
                        navigate(item.id ? `/admin/products/add/${item.id}` : "/admin/products/all")
                      }
                      className="w-full flex items-center gap-3 rounded-xl border border-slate-100 bg-[#F8FAF9]/60 p-3 text-left transition hover:border-[#004D40]/25 hover:bg-white hover:shadow-xs cursor-pointer group"
                    >
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={item.name}
                          className="h-10 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                              item.name || "Vehicle"
                            )}&background=EAFBEE&color=004D40`;
                          }}
                        />
                      ) : (
                        <div className="h-10 w-12 rounded-xl bg-[#002F28] text-[#F5C45E] flex items-center justify-center shrink-0">
                          <FaCar size={16} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-slate-800 group-hover:text-[#004D40] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {subMeta || (Number(item.stock) <= 0 ? "Not bookable right now" : "Draft listing")}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold whitespace-nowrap ${badgeClasses}`}
                      >
                        {badgeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EAFBEE] text-[#004D40] flex items-center justify-center mb-3">
                  <FiCheckCircle size={22} />
                </div>
                <p className="text-xs font-extrabold text-slate-800">All vehicles available</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Every vehicle in your fleet is published and ready for booking.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate("/admin/products/all")}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAF9] py-2 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white cursor-pointer"
            >
              Manage Fleet Availability
            </button>
          </div>
        </div>
      </section>

      {/* BOTTOM ROW: RECENT BOOKINGS & POPULAR VEHICLES */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Bookings */}
        <div className="lg:col-span-8 overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#002F28] to-[#004D40] text-[#F5C45E] shadow-xs">
                <FiShoppingBag size={15} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Recent Bookings</h3>
                <p className="text-xs text-slate-500">Latest customer reservations</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/orders/all")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              <span>View All</span>
              <FiArrowRight size={13} />
            </button>
          </div>

          <div className="p-5 flex-1">
            <div className="overflow-hidden rounded-2xl border border-[#E2E8E5]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40] text-left">
                    <th className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Booking ID</th>
                    <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Customer</th>
                    <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Date</th>
                    <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Amount</th>
                    <th className="px-3 py-3.5 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Status</th>
                    <th className="px-4 py-3.5 text-center text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">Action</th>
                  </tr>
                </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.length > 0 ? (
                  recentOrders.map((order, i) => {
                    const orderIdSlug = String(order.bookingId || order.id || "").replace("#ORD-0", "");
                    const displayBookingId =
                      order.bookingCode ||
                      order.id ||
                      (order.numericId ? `DN-${String(order.numericId).padStart(5, "0")}` : "—");
                    return (
                      <tr
                        key={order.numericId || order.id || i}
                        className="hover:bg-green-light/25 transition-colors group"
                      >
                        <td className="py-3.5 px-4 font-extrabold text-[#004D40] text-xs whitespace-nowrap tracking-wide">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/orders/${order.numericId || orderIdSlug}`)}
                            className="cursor-pointer hover:underline text-left"
                          >
                            {displayBookingId}
                          </button>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-[#0a1915] text-primary-light flex items-center justify-center text-xs font-bold shrink-0">
                              {(order.customer || "G").charAt(0).toUpperCase()}
                            </div>
                            <span className="font-semibold text-slate-800 text-xs truncate max-w-[140px]">
                              {order.customer}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-slate-500 text-xs whitespace-nowrap">
                          {formatOrderDate(order.date)}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-slate-900 text-xs whitespace-nowrap">
                          {order.amount}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${getStatusStyle(
                              order.status
                            )}`}
                          >
                            {bookingStatusLabels[order.status] || order.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/orders/${order.numericId || orderIdSlug}`)}
                            aria-label={`View booking ${order.id}`}
                            className="w-8 h-8 rounded-xl bg-green-light text-primary-dark flex items-center justify-center mx-auto hover:bg-primary hover:text-white transition-all cursor-pointer"
                          >
                            <FiEye size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-slate-400 text-sm font-semibold"
                    >
                      No recent bookings found
                    </td>
                  </tr>
                )}
                </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Popular Vehicles */}
        <div className="lg:col-span-4 overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1AA728] to-emerald-600 text-white shadow-xs">
                <FaCar size={15} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Popular Vehicles</h3>
                <p className="text-xs text-slate-500">Top booked fleet</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/products/all")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              <span>View All</span>
              <FiArrowRight size={13} />
            </button>
          </div>

          <div className="p-5 space-y-3 flex-1">
            {topProducts.length > 0 ? (
              topProducts.map((item, i) => {
                const imageUrl = getDashboardImageUrl(item.img);
                const popularityPct = Math.max(
                  12,
                  Math.round(((Number(item.sales) || 0) / maxTopProductSales) * 100),
                );
                return (
                  <button
                    key={item.id || i}
                    type="button"
                    onClick={() =>
                      navigate(item.id ? `/admin/products/add/${item.id}` : "/admin/products/all")
                    }
                    className="w-full rounded-xl border border-slate-100 bg-[#F8FAF9]/60 p-3 text-left transition-all hover:border-[#004D40]/25 hover:bg-white hover:shadow-xs cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative shrink-0">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={item.name}
                            className="h-12 w-14 rounded-xl object-cover border border-slate-200"
                            onError={(event) => {
                              event.currentTarget.onerror = null;
                              event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                item.name || "Vehicle"
                              )}&background=EAFBEE&color=004D40`;
                            }}
                          />
                        ) : (
                          <div className="h-12 w-14 rounded-xl bg-[#002F28] text-[#F5C45E] flex items-center justify-center">
                            <FaCar size={18} />
                          </div>
                        )}
                        <span
                          className={`absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shadow ${
                            i === 0
                              ? "bg-gradient-to-br from-[#D4A017] to-[#F5C45E] text-[#002F28]"
                              : "bg-[#002F28] text-white"
                          }`}
                        >
                          {i + 1}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 group-hover:text-[#004D40] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {item.cat}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center rounded-lg bg-[#EAFBEE] px-2 py-0.5 text-xs font-black text-[#004D40]">
                          {item.sales} {Number(item.sales) === 1 ? "trip" : "trips"}
                        </span>
                        {Number(item.revenue || 0) > 0 && (
                          <p className="text-[10px] text-slate-500 font-bold mt-1">
                            {formatInr(item.revenue)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          i === 0
                            ? "bg-gradient-to-r from-[#D4A017] to-[#1AA728]"
                            : "bg-gradient-to-r from-[#004D40] to-[#0F766E]"
                        }`}
                        style={{ width: `${popularityPct}%` }}
                      />
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#004D40] flex items-center justify-center mb-2">
                  <FaCar size={18} />
                </div>
                <p className="text-xs font-bold text-slate-700">No vehicle booking data yet</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Top booked cars will rank here automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DISPATCH QUEUE & CHAUFFEUR ROSTER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upcoming & Active Dispatch */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8E5] shadow-xs overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#002F28] to-[#004D40] text-[#F5C45E] shadow-xs">
                <FaTruck size={15} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Active &amp; Upcoming Dispatch</h3>
                <p className="text-xs text-slate-500">Live rides and pending chauffeur assignments</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/orders/delivery")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              <span>View Dispatch</span>
              <FiArrowRight size={13} />
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {upcomingTrips.length > 0 ? (
              upcomingTrips.map((trip, idx) => (
                <div
                  key={trip.numericId || trip.id || idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#F8FAF9] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#004D40]">
                        {trip.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${getStatusStyle(
                          trip.status
                        )}`}
                      >
                        {bookingStatusLabels[trip.status] || trip.status}
                      </span>
                      {trip.driverName ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#004D40]">
                          <FiUserCheck size={10} />
                          {trip.driverName}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Needs Driver
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {trip.customer} · <span className="font-semibold text-slate-500">{trip.vehicle}</span>
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                      <FiMapPin size={12} className="text-[#0F766E] shrink-0" />
                      <span className="truncate">
                        {trip.pickupLocation} → {trip.dropLocation}
                      </span>
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                      {formatOrderDateTime(trip.pickupAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/orders/${trip.numericId || trip.id}`)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#004D40] hover:border-[#004D40] hover:bg-[#004D40] hover:text-white transition cursor-pointer"
                    >
                      <FiEye size={12} />
                      Manage
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-12 px-5 text-center">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#004D40] flex items-center justify-center mb-2">
                  <FiCheckCircle size={20} />
                </div>
                <p className="text-xs font-bold text-slate-700">No active dispatch items</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  New and confirmed rides will appear here for quick dispatch.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Chauffeur Availability & Roster */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8E5] shadow-xs overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#F8FAF9] via-white to-[#F8FAF9] px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#1AA728] text-white shadow-xs">
                <FiUserCheck size={16} />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Chauffeur Readiness</h3>
                <p className="text-xs text-slate-500">{driverSummary.total} active drivers in team</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/drivers/assigned")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              <span>Assign Drivers</span>
              <FiArrowRight size={13} />
            </button>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-emerald-200/80 bg-[#EAFBEE]/60 p-3 text-center">
                <p className="text-lg font-black text-[#004D40] leading-none">
                  {driverSummary.available}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Available
                </p>
              </div>
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-center">
                <p className="text-lg font-black text-amber-800 leading-none">
                  {driverSummary.onTrip}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  On Trip
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                <p className="text-lg font-black text-slate-700 leading-none">
                  {driverSummary.offDuty}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Off Duty
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                <span className="text-slate-500">Dispatch Readiness</span>
                <span className="text-[#004D40]">{driverReadyPct}% available</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#004D40] to-[#1AA728] transition-all duration-500"
                  style={{ width: `${driverReadyPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2.5 flex-1">
              {(driverSummary.roster || []).length > 0 ? (
                driverSummary.roster.map((driver) => {
                  const portraitUrl = getDashboardImageUrl(driver.portrait);
                  const isAvailable = driver.availability === "Available";
                  const isOnTrip =
                    driver.availability === "On Trip" || driver.availability === "Busy";
                  return (
                    <div
                      key={driver.id || driver.driverCode}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 hover:border-[#004D40]/25 hover:bg-[#F8FAF9] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {portraitUrl ? (
                          <img
                            src={portraitUrl}
                            alt={driver.name}
                            className="h-9 w-9 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-xl bg-[#002F28] text-[#F5C45E] flex items-center justify-center text-xs font-extrabold shrink-0">
                            {(driver.name || "D").charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{driver.name}</p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                            <span className="font-mono font-semibold text-[#004D40]">
                              {driver.driverCode}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                              <FiStar size={10} />
                              {Number(driver.rating || 4.8).toFixed(1)}
                            </span>
                            <span>·</span>
                            <span className="truncate">{driver.city}</span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                          isAvailable
                            ? "border-emerald-200 bg-[#EAFBEE] text-[#004D40]"
                            : isOnTrip
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {driver.availability}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="py-6 text-center text-xs font-semibold text-slate-400">
                  No active chauffeurs added yet
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* TREASURY, PAYMENT COLLECTION & FLEET READINESS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Revenue vs Expenses */}
        <div className="relative overflow-hidden rounded-2xl border border-[#004D40] bg-gradient-to-br from-[#002F28] via-[#004D40] to-[#0F766E] p-5 text-white shadow-sm flex flex-col justify-between">
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#F5C45E]/15 blur-2xl" />
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5C45E]">
                Treasury Overview
              </span>
              <button
                type="button"
                onClick={() => navigate("/admin/funds")}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20 transition cursor-pointer"
              >
                Funds <FiArrowRight size={11} />
              </button>
            </div>
            <p className="mt-3 text-2xl font-black tracking-tight">
              {formatInr(financialSummary.netBalance)}
            </p>
            <p className="text-xs text-emerald-100/80">Net operating balance (Revenue − Expenses)</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-xs">
            <div>
              <p className="text-emerald-100/70">Booking Revenue</p>
              <p className="mt-0.5 text-sm font-extrabold text-white">
                {formatInr(financialSummary.totalRevenue)}
              </p>
            </div>
            <div>
              <p className="text-emerald-100/70">Fleet Expenses</p>
              <p className="mt-0.5 text-sm font-extrabold text-[#F5C45E]">
                {formatInr(financialSummary.totalExpenses)}
              </p>
            </div>
          </div>
        </div>

        {/* Payment Collection Health */}
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#004D40]">
                  <FiCreditCard size={15} />
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">Payment Collection</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate("/admin/orders/billing")}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
              >
                Billing <FiArrowRight size={12} />
              </button>
            </div>

            <div className="mt-4 flex items-end justify-between">
              <div>
                <p className="text-2xl font-black text-slate-900">{collectionPct}%</p>
                <p className="text-xs text-slate-500">Collected of total active fares</p>
              </div>
              <span className="rounded-lg bg-[#EAFBEE] px-2.5 py-1 text-[11px] font-bold text-[#004D40]">
                {financialSummary.paidCount} Paid
              </span>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1AA728] to-emerald-500 transition-all duration-500"
                style={{ width: `${collectionPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
            <div>
              <p className="text-slate-400 font-semibold">Paid Amount</p>
              <p className="mt-0.5 font-extrabold text-emerald-700">
                {formatInr(financialSummary.paidAmount)}
              </p>
            </div>
            <div>
              <p className="text-slate-400 font-semibold">
                Pending ({financialSummary.pendingCount})
              </p>
              <p className="mt-0.5 font-extrabold text-amber-700">
                {formatInr(financialSummary.pendingAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Fleet Readiness */}
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <FaCar size={15} />
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">Fleet Readiness</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate("/admin/products/all")}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#004D40] hover:underline cursor-pointer"
              >
                All Vehicles <FiArrowRight size={12} />
              </button>
            </div>

            <div className="mt-4 flex items-end justify-between">
              <div>
                <p className="text-2xl font-black text-slate-900">{fleetReadinessPct}%</p>
                <p className="text-xs text-slate-500">Vehicles published &amp; bookable</p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                {financialSummary.activeVehicles} / {financialSummary.totalVehicles}
              </span>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#004D40] to-[#0F766E] transition-all duration-500"
                style={{ width: `${fleetReadinessPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="font-semibold text-slate-500">
              {Math.max(0, (financialSummary.totalVehicles || 0) - (financialSummary.activeVehicles || 0))}{" "}
              vehicles in draft / maintenance
            </span>
            <button
              type="button"
              onClick={() => navigate("/admin/reports")}
              className="font-bold text-[#004D40] hover:underline cursor-pointer"
            >
              Reports →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
