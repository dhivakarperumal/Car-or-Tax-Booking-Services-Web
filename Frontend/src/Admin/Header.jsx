import { useState, useRef, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import api from "../api";
import {
  Menu,
  Search,
  Bell,
  User,
  LogOut,
  ChevronDown,
  ShoppingBag,
  Package,
  X,
  AlertTriangle,
  ArrowRight,
  LayoutDashboard,
  CarFront,
  ClipboardList,
  Users,
  CreditCard,
  Handshake,
  Image,
  Video,
  MessageSquare,
  BarChart3,
  Receipt,
  Settings,
  Calendar,
} from "lucide-react";

import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";

const backendUrl = (import.meta.env.VITE_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const extractList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const getHeaderProductImage = (product) => {
  const getFirstImage = (value) => {
    if (!value) return "";
    if (Array.isArray(value)) return value[0] || "";
    if (typeof value !== "string") return "";

    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed[0] || "" : parsed || "";
    } catch {
      return value;
    }
  };

  let variants = product.variants;
  if (typeof variants === "string") {
    try {
      variants = JSON.parse(variants);
    } catch {
      variants = [];
    }
  }
  const image = getFirstImage(variants?.[0]?.images) || getFirstImage(product.images);
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Vehicle")}&background=102925&color=2ADB79`;

  if (!image || /^(https?:|data:|blob:)/i.test(image)) return image || fallback;
  return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
};

const pageMeta = {
  "/admin": { title: "Dashboard", subtitle: "Fleet & booking overview", icon: LayoutDashboard },
  "/admin/products/all": { title: "All Vehicles", subtitle: "Manage fleet catalog", icon: CarFront },
  "/admin/products/add": { title: "Add Vehicle", subtitle: "Register a new vehicle", icon: CarFront },
  "/admin/products/edit": { title: "Edit Vehicle", subtitle: "Update vehicle specs", icon: CarFront },
  "/admin/products/category": { title: "Vehicle Types", subtitle: "Fleet categories", icon: CarFront },
  "/admin/products/stock": { title: "Fleet Availability", subtitle: "Live vehicle stock", icon: CarFront },
  "/admin/products/stock/add": { title: "Update Availability", subtitle: "Adjust fleet availability", icon: CarFront },
  "/admin/products": { title: "Fleet", subtitle: "Vehicle management", icon: CarFront },
  "/admin/orders/billing": { title: "Booking Payments", subtitle: "Invoices & transactions", icon: CreditCard },
  "/admin/orders/shop-create": { title: "Create Booking", subtitle: "New reservation", icon: ClipboardList },
  "/admin/orders/new": { title: "New Bookings", subtitle: "Pending ride requests", icon: ClipboardList },
  "/admin/orders/all": { title: "All Bookings", subtitle: "Complete ride history", icon: ClipboardList },
  "/admin/orders/delivery": { title: "Upcoming Rides", subtitle: "Dispatched & active trips", icon: ClipboardList },
  "/admin/orders/cancelled": { title: "Cancelled Bookings", subtitle: "Cancelled reservations", icon: ClipboardList },
  "/admin/orders": { title: "Bookings", subtitle: "Trip operations", icon: ClipboardList },
  "/admin/users/all": { title: "Riders & Customers", subtitle: "Registered accounts", icon: Users },
  "/admin/drivers": { title: "Drivers & Employees", subtitle: "Manage chauffeurs & staff", icon: Users },
  "/admin/drivers/add": { title: "Add New Driver", subtitle: "Driver onboarding & KYC", icon: Users },
  "/admin/users/new": { title: "New Users", subtitle: "Recent sign-ups", icon: Users },
  "/admin/banners": { title: "Travel Promotions", subtitle: "Campaign banners", icon: Image },
  "/admin/videos": { title: "Fleet Gallery", subtitle: "Showcase videos", icon: Video },
  "/admin/dealers": { title: "Fleet Partners", subtitle: "Partner network", icon: Handshake },
  "/admin/dealers/add": { title: "Add Fleet Partner", subtitle: "Onboard new partner", icon: Handshake },
  "/admin/invoices/add": { title: "Partner Invoice", subtitle: "Partner billing", icon: Handshake },
  "/admin/reviews": { title: "Ride Reviews", subtitle: "Customer feedback", icon: MessageSquare },
  "/admin/reports": { title: "Reports", subtitle: "Analytics & exports", icon: BarChart3 },
  "/admin/expenses": { title: "Expenses", subtitle: "Track fleet and operating costs", icon: Receipt },
  "/admin/settings": { title: "Settings", subtitle: "System preferences", icon: Settings },
  "/admin/profile": { title: "Profile", subtitle: "Account details", icon: User },
  "/admin/settings/profile": { title: "Profile", subtitle: "Account details", icon: User },
};

const getOrderStatusBadgeClass = (status) => {
  switch (status) {
    case "Order Placed":
    case "New Order":
      return "bg-primary/20 text-primary-light border-primary/35";
    case "Delivered":
      return "bg-emerald-500/20 text-emerald-300 border-emerald-400/35";
    case "Cancelled":
      return "bg-rose-500/20 text-rose-300 border-rose-400/35";
    default:
      return "bg-amber-500/20 text-amber-300 border-amber-400/35";
  }
};

const Header = ({ onMenuClick }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [notifications, setNotifications] = useState({ today: [], earlier: [] });
  const [unreadCount, setUnreadCount] = useState(0);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [allOrders, setAllOrders] = useState([]);

  const desktopSearchRef = useRef(null);
  const desktopSearchInputRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  // Low stock state
  const [lowStockItems, setLowStockItems] = useState([]);
  const [showLowStock, setShowLowStock] = useState(false);
  const lowStockRef = useRef(null);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const { user, profileName, role, email, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (showMobileSearch && mobileSearchInputRef.current) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 100);
    }
  }, [showMobileSearch]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth >= 768) {
          desktopSearchInputRef.current?.focus();
        } else {
          setShowMobileSearch(true);
        }
      }
      if (e.key === "Escape") {
        setShowSearchResults(false);
        setShowNotifications(false);
        setShowLowStock(false);
        setShowDropdown(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const getCurrentPageMeta = () => {
    if (pageMeta[location.pathname]) return pageMeta[location.pathname];
    for (const [path, meta] of Object.entries(pageMeta)) {
      if (location.pathname.startsWith(path + "/")) return meta;
    }
    return pageMeta["/admin"];
  };

  const currentMeta = getCurrentPageMeta();
  const PageIcon = currentMeta.icon;

  const handleLogout = async () => {
    try {
      setShowDropdown(false);
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await api.get("/orders");
        const data = extractList(response.data);

        const pendingOrders = data.filter(
          (o) => o.status?.trim() === "Order Placed" || o.status?.trim() === "New Order"
        );

        const nowLocal = new Date();
        const todayY = nowLocal.getFullYear();
        const todayM = nowLocal.getMonth();
        const todayD = nowLocal.getDate();

        const isSameDay = (dateValue) => {
          if (!dateValue) return false;
          const d = new Date(dateValue);
          if (Number.isNaN(d.getTime())) return false;
          return (
            d.getFullYear() === todayY &&
            d.getMonth() === todayM &&
            d.getDate() === todayD
          );
        };

        const categorized = pendingOrders.reduce(
          (acc, order) => {
            const dateVal = order.created_at || order.order_date || order.date || null;
            if (isSameDay(dateVal)) {
              acc.today.push(order);
            } else {
              acc.earlier.push(order);
            }
            return acc;
          },
          { today: [], earlier: [] }
        );

        setNotifications(categorized);
        setUnreadCount(pendingOrders.length);
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const loadAllOrders = async () => {
      try {
        const res = await api.get("/orders");
        setAllOrders(extractList(res.data));
      } catch (e) {
        console.error("Failed to preload orders for search", e);
      }
    };
    loadAllOrders();
  }, []);

  const handleSearchInput = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    setSearchLoading(true);
    const lower = q.toLowerCase().trim();
    const matched = allOrders
      .filter((o) => {
        const orderId = `ORD-0${o.id}`;
        const name = (o.customer_name || "").toLowerCase();
        const phone = (o.customer_phone || "").toLowerCase();
        return (
          orderId.toLowerCase().includes(lower) ||
          String(o.id).includes(lower) ||
          name.includes(lower) ||
          phone.includes(lower)
        );
      })
      .slice(0, 6);
    setSearchResults(matched);
    setShowSearchResults(true);
    setSearchLoading(false);
  };

  const handleSearchResultClick = (orderId) => {
    navigate(`/admin/orders/${orderId}`);
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchResults(false);
    setShowMobileSearch(false);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults([]);
    setShowSearchResults(false);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      const clickedInsideDesktopSearch = desktopSearchRef.current?.contains(e.target);
      const clickedInsideMobileSearch = mobileSearchRef.current?.contains(e.target);
      if (!clickedInsideDesktopSearch && !clickedInsideMobileSearch) {
        setShowSearchResults(false);
      }
      if (lowStockRef.current && !lowStockRef.current.contains(e.target)) {
        setShowLowStock(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchLowStockProducts = async () => {
      try {
        const res = await api.get("/products");
        const products = extractList(res.data);
        const alerts = products
          .filter((p) => {
            const stock = parseInt(p.total_stock ?? p.stock ?? 0, 10);
            return stock <= 10;
          })
          .sort((a, b) => {
            const sa = parseInt(a.total_stock ?? a.stock ?? 0, 10);
            const sb = parseInt(b.total_stock ?? b.stock ?? 0, 10);
            return sa - sb;
          });
        setLowStockItems(alerts);
      } catch (e) {
        console.error("Failed to fetch low stock", e);
      }
    };

    fetchLowStockProducts();
    const interval = setInterval(fetchLowStockProducts, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleNotificationClick = (orderId) => {
    navigate(`/admin/orders/${orderId}`);
    setShowNotifications(false);
  };

  const toggleLowStock = () => {
    setShowLowStock((prev) => !prev);
    setShowNotifications(false);
    setShowDropdown(false);
    setShowSearchResults(false);
  };

  const toggleNotifications = () => {
    setShowNotifications((prev) => !prev);
    setShowLowStock(false);
    setShowDropdown(false);
    setShowSearchResults(false);
  };

  const toggleProfileDropdown = () => {
    setShowDropdown((prev) => !prev);
    setShowLowStock(false);
    setShowNotifications(false);
    setShowSearchResults(false);
  };

  const userName = profileName || "Admin";
  const userRole = role
    ? role.charAt(0).toUpperCase() + role.slice(1)
    : "Administrator";

  const [todayLabel] = useState(() =>
    new Date().toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    })
  );

  const renderSearchResultsDropdown = () => {
    if (!showSearchResults) return null;

    return (
      <div className="absolute top-full left-0 right-0 mt-2.5 bg-[#0b1915] border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] z-[200] overflow-hidden">
        {searchLoading ? (
          <div className="px-4 py-3 text-xs text-white/60 font-semibold">
            Searching bookings...
          </div>
        ) : searchResults.length > 0 ? (
          <div className="divide-y divide-white/[0.07] max-h-[320px] overflow-y-auto">
            <div className="px-4 py-2 bg-white/[0.04] flex items-center justify-between">
              <p className="text-[10px] font-bold text-primary-light uppercase tracking-wider">
                {searchResults.length} Result{searchResults.length > 1 ? "s" : ""} found
              </p>
            </div>
            {searchResults.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => handleSearchResultClick(order.id)}
                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary-light/30 flex items-center justify-center text-primary-light text-xs font-bold shrink-0">
                  {(order.customer_name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white truncate">
                      {order.customer_name || "Unknown"}
                    </p>
                    <span className="text-[10px] font-bold text-primary-light bg-primary/20 px-1.5 py-0.5 rounded-md shrink-0">
                      ORD-0{order.id}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-white/50 font-medium truncate">
                      {order.customer_phone || "No phone"}
                    </span>
                    <span className="text-[10px] text-white/25">•</span>
                    <span className="text-[11px] font-bold text-primary-light">
                      ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wide shrink-0 ${getOrderStatusBadgeClass(
                    order.status
                  )}`}
                >
                  {order.status}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="px-4 py-6 text-center">
            <Search className="w-6 h-6 text-white/25 mx-auto mb-2" />
            <p className="text-xs font-bold text-white/80">No bookings found</p>
            <p className="text-[11px] text-white/45 mt-0.5">
              Try customer name, phone, or booking ID
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0a1915] via-[#081512] to-[#0a1c17] border-b border-white/[0.08] shadow-[0_6px_28px_rgba(0,0,0,0.22)]">
      {/* Top subtle emerald accent line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-primary-light/40 via-primary/20 to-transparent" />

      <div className="flex items-center justify-between h-[72px] px-4 sm:px-6 gap-3">
        {/* LEFT: MOBILE MENU + ICON + PAGE TITLE */}
        <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden flex items-center justify-center w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-primary/20 text-white/80 hover:text-primary-light border border-white/10 transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/25 to-primary-dark border border-primary-light/30 text-primary-light shrink-0 shadow-[0_0_16px_rgba(42,219,121,0.14)]">
            <PageIcon className="w-[18px] h-[18px]" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate leading-none">
                {currentMeta.title}
              </h1>
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/15 text-primary-light border border-primary/30">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-light animate-pulse" />
                Live
              </span>
            </div>
            <p className="hidden sm:flex items-center gap-1.5 text-[11px] text-white/50 font-medium mt-1 truncate">
              <span>{currentMeta.subtitle}</span>
              <span className="text-white/25">•</span>
              <span className="text-primary-light/85 font-semibold">Hi, {userName}</span>
            </p>
          </div>
        </div>

        {/* RIGHT: SEARCH, DATE CHIP, ALERTS, NOTIFICATIONS & PROFILE */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* DESKTOP INLINE SEARCH */}
          <div className="hidden md:block relative w-60 lg:w-72" ref={desktopSearchRef}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              ref={desktopSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={handleSearchInput}
              onFocus={() => searchQuery && setShowSearchResults(true)}
              placeholder="Search bookings, rider, phone..."
              className="w-full h-10 bg-white/[0.06] hover:bg-white/[0.09] focus:bg-white/[0.1] border border-white/[0.1] rounded-xl pl-10 pr-14 text-xs font-medium text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-primary-light/25 focus:border-primary-light/50 transition-all"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-white/40 bg-white/[0.06] border border-white/10 absolute right-2.5 top-1/2 -translate-y-1/2">
                Ctrl K
              </kbd>
            )}
            {renderSearchResultsDropdown()}
          </div>

          {/* DATE CHIP */}
          <div className="hidden xl:flex items-center gap-1.5 h-10 px-3 rounded-xl bg-white/[0.05] border border-white/[0.09] text-white/70 text-xs font-semibold">
            <Calendar className="w-3.5 h-3.5 text-primary-light" />
            <span>{todayLabel}</span>
          </div>

          {/* MOBILE SEARCH TOGGLE */}
          <button
            type="button"
            onClick={() => setShowMobileSearch((prev) => !prev)}
            aria-label="Search bookings"
            className={`md:hidden flex items-center justify-center w-10 h-10 rounded-xl border transition-all active:scale-95 cursor-pointer ${
              showMobileSearch
                ? "bg-primary/20 text-primary-light border-primary-light/40"
                : "bg-white/[0.06] text-white/75 border-white/10 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          {/* LOW AVAILABILITY ALERT */}
          <div className="relative" ref={lowStockRef}>
            <button
              type="button"
              onClick={toggleLowStock}
              title="Low Vehicle Availability Alerts"
              aria-label="Low Vehicle Availability Alerts"
              className={`relative flex items-center justify-center w-10 h-10 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                showLowStock
                  ? "bg-amber-500/20 text-amber-300 border-amber-400/50 ring-2 ring-amber-400/20"
                  : "bg-white/[0.06] text-amber-300/90 border-white/10 hover:bg-amber-500/15 hover:border-amber-400/35"
              }`}
            >
              <AlertTriangle className="w-[18px] h-[18px]" />
              {lowStockItems.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 ring-2 ring-[#081512] shadow-sm">
                  {lowStockItems.length > 9 ? "9+" : lowStockItems.length}
                </span>
              )}
            </button>

            {showLowStock && (
              <div className="absolute right-0 mt-3 w-[min(20rem,calc(100vw-2rem))] bg-[#0b1915] border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] z-50 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-amber-500/10">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-300">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                      Low Availability
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full">
                    {lowStockItems.length} Alert{lowStockItems.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.07]">
                  {lowStockItems.length > 0 ? (
                    lowStockItems.map((product) => {
                      const stock = parseInt(product.total_stock ?? product.stock ?? 0, 10);
                      const isOut = stock <= 0;
                      const img = getHeaderProductImage(product);
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => {
                            navigate("/admin/products/stock");
                            setShowLowStock(false);
                          }}
                          className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0">
                            <img
                              src={img}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                  product.name || "Vehicle"
                                )}&background=102925&color=2ADB79`;
                              }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {product.name}
                            </p>
                            <p className="text-[10px] text-white/45 font-semibold uppercase tracking-wider truncate mt-0.5">
                              {product.category || product.product_code || "—"}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`text-sm font-bold leading-none ${
                                isOut ? "text-rose-400" : "text-amber-300"
                              }`}
                            >
                              {stock}
                            </p>
                            <span
                              className={`inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                isOut
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {isOut ? "Out" : "Low"}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-6 py-10 text-center">
                      <Package className="mx-auto w-9 h-9 text-white/25 mb-2" />
                      <p className="text-xs font-semibold text-white/60">
                        All fleet stock is healthy
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  to="/admin/products/stock"
                  onClick={() => setShowLowStock(false)}
                  className="flex items-center justify-center gap-1.5 w-full py-3 text-[11px] font-bold text-amber-300 uppercase tracking-wider bg-amber-500/10 hover:bg-amber-500/20 transition-colors border-t border-white/10"
                >
                  <span>View Fleet Availability</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* NOTIFICATIONS */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={toggleNotifications}
              aria-label="Booking notifications"
              title="New Bookings"
              className={`relative flex items-center justify-center w-10 h-10 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                showNotifications
                  ? "bg-primary/20 text-primary-light border-primary-light/50 ring-2 ring-primary-light/20"
                  : "bg-white/[0.06] text-primary-light/90 border-white/10 hover:bg-primary/15 hover:border-primary-light/35"
              }`}
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-primary-light text-[10px] font-extrabold text-[#071210] ring-2 ring-[#081512] shadow-sm">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-3 w-[min(21rem,calc(100vw-2rem))] bg-[#0b1915] border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] z-50 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-primary/10">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center text-primary-light">
                      <Bell className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                      New Bookings
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-primary/20 text-primary-light border border-primary/35 px-2 py-0.5 rounded-full">
                    {(notifications.today?.length || 0) + (notifications.earlier?.length || 0)} Pending
                  </span>
                </div>

                <div className="max-h-[400px] overflow-y-auto">
                  {notifications.today?.length > 0 || notifications.earlier?.length > 0 ? (
                    <div className="divide-y divide-white/[0.07]">
                      {notifications.today?.length > 0 && (
                        <>
                          <div className="px-4 py-2 bg-[#0e201b] sticky top-0 z-10">
                            <p className="text-[10px] font-bold text-primary-light uppercase tracking-wider">
                              Today&apos;s Bookings
                            </p>
                          </div>
                          {notifications.today.map((order) => (
                            <button
                              key={order.id}
                              type="button"
                              onClick={() => handleNotificationClick(order.id)}
                              className="w-full px-4 py-3 flex items-start gap-3 hover:bg-white/[0.05] transition-colors text-left group cursor-pointer"
                            >
                              <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary-light/25 flex items-center justify-center text-primary-light shrink-0 group-hover:scale-105 transition-transform">
                                <ShoppingBag className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-0.5">
                                  <p className="text-xs font-bold text-white">
                                    ORD-0{order.id}
                                  </p>
                                  <p className="text-xs text-primary-light font-bold">
                                    ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                  </p>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11px] text-white/55 font-medium truncate">
                                    {order.customer_name || "New Customer"}
                                  </p>
                                  <span className="text-[9px] bg-primary/20 text-primary-light font-bold px-1.5 py-0.5 rounded uppercase shrink-0">
                                    {order.status}
                                  </span>
                                </div>
                              </div>
                            </button>
                          ))}
                        </>
                      )}

                      {notifications.earlier?.length > 0 && (
                        <>
                          <div className="px-4 py-2 bg-[#0e201b] sticky top-0 z-10">
                            <p className="text-[10px] font-bold text-white/45 uppercase tracking-wider">
                              Earlier Pending
                            </p>
                          </div>
                          {notifications.earlier.map((order) => {
                            const createdDate = order.created_at ? new Date(order.created_at) : null;
                            const hasValidDate = createdDate && !Number.isNaN(createdDate.getTime());

                            return (
                              <button
                                key={order.id}
                                type="button"
                                onClick={() => handleNotificationClick(order.id)}
                                className="w-full px-4 py-3 flex items-start gap-3 hover:bg-white/[0.05] transition-colors text-left group cursor-pointer"
                              >
                                <div className="w-9 h-9 rounded-xl bg-white/[0.06] flex items-center justify-center text-white/60 shrink-0 group-hover:scale-105 transition-transform">
                                  <ShoppingBag className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="text-xs font-bold text-white">
                                      #ORD-0{order.id}
                                    </p>
                                    <p className="text-xs text-white/80 font-bold">
                                      ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                    </p>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-[11px] text-white/50 font-medium truncate">
                                      {order.customer_name || "New Customer"}
                                    </p>
                                    <span className="text-[9px] bg-white/10 text-white/75 font-bold px-1.5 py-0.5 rounded uppercase shrink-0">
                                      {order.status}
                                    </span>
                                  </div>
                                  {hasValidDate && (
                                    <p className="text-[10px] text-white/35 font-medium mt-1.5 flex items-center justify-between">
                                      <span>{createdDate.toLocaleDateString()}</span>
                                      <span>
                                        {createdDate.toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </span>
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="px-6 py-10 text-center text-white/40">
                      <Package className="mx-auto w-9 h-9 text-white/20 mb-2" />
                      <p className="text-xs font-semibold text-white/60">
                        All bookings processed
                      </p>
                    </div>
                  )}
                </div>

                {(notifications.today?.length > 0 || notifications.earlier?.length > 0) && (
                  <Link
                    to="/admin/orders/new"
                    onClick={() => setShowNotifications(false)}
                    className="flex items-center justify-center gap-1.5 w-full py-3 text-[11px] font-bold text-primary-light uppercase tracking-wider bg-primary/15 hover:bg-primary/25 transition-colors border-t border-white/10"
                  >
                    <span>View New Bookings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:block h-6 w-px bg-white/10 mx-0.5" />

          {/* PROFILE */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={toggleProfileDropdown}
              aria-label="Account menu"
              className={`flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-2xl border transition-all active:scale-95 cursor-pointer ${
                showDropdown
                  ? "bg-primary/15 border-primary-light/45 ring-2 ring-primary-light/20"
                  : "bg-white/[0.06] border-white/10 hover:bg-white/10 hover:border-white/20"
              }`}
            >
              <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-white text-xs font-bold ring-1 ring-primary-light/35 overflow-hidden shrink-0">
                {user?.profile_image ? (
                  <img
                    src={resolveMediaUrl(user.profile_image)}
                    alt={userName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  userName.charAt(0).toUpperCase()
                )}
              </div>

              <div className="hidden md:block text-left leading-tight max-w-[120px]">
                <p className="text-xs font-bold text-white truncate">{userName}</p>
                <p className="text-[10px] text-primary-light font-semibold uppercase tracking-wider truncate">
                  {userRole}
                </p>
              </div>

              <ChevronDown
                className={`hidden sm:block w-3.5 h-3.5 text-white/50 transition-transform duration-200 ${
                  showDropdown ? "rotate-180 text-primary-light" : ""
                }`}
              />
            </button>

            {showDropdown && (
              <div className="absolute right-0 mt-3 w-56 bg-[#0b1915] border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] z-50 p-1.5 overflow-hidden">
                <div className="px-3 py-2.5 border-b border-white/10 mb-1">
                  <p className="text-xs font-bold text-white truncate">{userName}</p>
                  <p className="text-[11px] text-white/50 truncate mt-0.5">
                    {email || userRole}
                  </p>
                </div>

                <Link
                  to="/admin/profile"
                  onClick={() => setShowDropdown(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/[0.07] hover:text-primary-light text-xs font-semibold text-white/80 transition-colors"
                >
                  <User className="w-4 h-4 text-primary-light/80" />
                  <span>Profile</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-500/15 text-xs font-semibold text-rose-400 w-full transition-colors cursor-pointer mt-0.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE SEARCH DRAWER */}
      {showMobileSearch && (
        <div className="md:hidden px-4 pb-3 pt-2 border-t border-white/[0.08] bg-[#081512]">
          <div className="relative" ref={mobileSearchRef}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={handleSearchInput}
              onFocus={() => searchQuery && setShowSearchResults(true)}
              placeholder="Search bookings, rider, phone..."
              className="w-full h-10 bg-white/[0.07] border border-white/15 rounded-xl pl-10 pr-8 text-xs font-medium text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-primary-light/25 focus:border-primary-light/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-white/50 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {renderSearchResultsDropdown()}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
