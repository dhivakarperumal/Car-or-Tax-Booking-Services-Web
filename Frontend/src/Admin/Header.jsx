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
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(product.name || "Vehicle")}&background=EAFBEE&color=1AA728`;

  if (!image || /^(https?:|data:|blob:)/i.test(image)) return image || fallback;
  return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
};

const pageTitles = {
  "/admin": "Dashboard",
  "/admin/products/all": "All Vehicles",
  "/admin/products/add": "Add Vehicle",
  "/admin/products/edit": "Edit Vehicle",
  "/admin/products/category": "Vehicle Types",
  "/admin/products/stock": "Fleet Availability",
  "/admin/products/stock/add": "Update Availability",
  "/admin/products": "Fleet",
  "/admin/orders/billing": "Booking Payments",
  "/admin/orders/shop-create": "Create Booking",
  "/admin/orders/new": "New Bookings",
  "/admin/orders/all": "All Bookings",
  "/admin/orders/delivery": "Upcoming Rides",
  "/admin/orders/cancelled": "Cancelled Bookings",
  "/admin/orders": "Bookings",
  "/admin/users/all": "Riders & Customers",
  "/admin/users/new": "New Users",
  "/admin/banners": "Travel Promotions",
  "/admin/videos": "Fleet Gallery",
  "/admin/dealers": "Fleet Partners",
  "/admin/dealers/add": "Add Fleet Partner",
  "/admin/invoices/add": "Partner Invoice",
  "/admin/reviews": "Ride Reviews",
  "/admin/reports": "Reports",
  "/admin/settings": "Settings",
  "/admin/profile": "Profile",
  "/admin/settings/profile": "Profile",
};

const getOrderStatusBadgeClass = (status) => {
  switch (status) {
    case "Order Placed":
    case "New Order":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Delivered":
      return "bg-green-light text-primary-dark border-green-soft";
    case "Cancelled":
      return "bg-rose-50 text-rose-600 border-rose-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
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
  const mobileSearchRef = useRef(null);

  // Low stock state
  const [lowStockItems, setLowStockItems] = useState([]);
  const [showLowStock, setShowLowStock] = useState(false);
  const lowStockRef = useRef(null);

  const mobileSearchInputRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const { user, profileName, role, email, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (showMobileSearch && mobileSearchInputRef.current) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 120);
    }
  }, [showMobileSearch]);

  const getPageTitle = () => {
    if (pageTitles[location.pathname]) return pageTitles[location.pathname];
    for (const [path, title] of Object.entries(pageTitles)) {
      if (location.pathname.startsWith(path + "/")) return title;
    }
    return "Dashboard";
  };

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

  const renderSearchResultsDropdown = () => {
    if (!showSearchResults) return null;

    return (
      <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-900/10 z-[200] overflow-hidden">
        {searchLoading ? (
          <div className="px-4 py-3 text-xs text-slate-400 font-semibold">
            Searching bookings...
          </div>
        ) : searchResults.length > 0 ? (
          <div className="divide-y divide-slate-100 max-h-[320px] overflow-y-auto">
            <div className="px-4 py-2 bg-slate-50/80 flex items-center justify-between">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {searchResults.length} Result{searchResults.length > 1 ? "s" : ""} found
              </p>
            </div>
            {searchResults.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => handleSearchResultClick(order.id)}
                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-green-light/50 transition-colors text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-dark flex items-center justify-center text-primary-light text-xs font-bold shrink-0">
                  {(order.customer_name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {order.customer_name || "Unknown"}
                    </p>
                    <span className="text-[10px] font-bold text-primary-dark bg-green-light px-1.5 py-0.5 rounded-md shrink-0">
                      ORD-0{order.id}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-slate-400 font-medium truncate">
                      {order.customer_phone || "No phone"}
                    </span>
                    <span className="text-[10px] text-slate-300">•</span>
                    <span className="text-[11px] font-bold text-primary">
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
            <Search className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-500">No bookings found</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Try customer name, phone, or booking ID
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_12px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between h-[72px] px-4 sm:px-6 gap-3">
        {/* LEFT: MOBILE MENU + PAGE TITLE */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="lg:hidden flex items-center justify-center w-10 h-10 rounded-xl bg-white hover:bg-green-light/60 text-slate-700 hover:text-primary border border-slate-200/90 transition-all active:scale-95 shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight truncate leading-none">
                {getPageTitle()}
              </h1>
            </div>
            <p className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 font-medium mt-1 truncate">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary-light" />
              <span>
                Welcome back, <span className="font-semibold text-slate-700">{userName}</span>
              </span>
            </p>
          </div>
        </div>

        {/* RIGHT: SEARCH, ALERTS, NOTIFICATIONS & PROFILE */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* DESKTOP INLINE SEARCH */}
          <div className="hidden md:block relative w-60 lg:w-72" ref={desktopSearchRef}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchInput}
              onFocus={() => searchQuery && setShowSearchResults(true)}
              placeholder="Search booking ID, name, phone..."
              className="w-full h-10 bg-slate-50/90 hover:bg-slate-100/70 focus:bg-white border border-slate-200/90 rounded-xl pl-10 pr-8 text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {renderSearchResultsDropdown()}
          </div>

          {/* MOBILE SEARCH TOGGLE */}
          <button
            type="button"
            onClick={() => setShowMobileSearch((prev) => !prev)}
            aria-label="Search bookings"
            className={`md:hidden flex items-center justify-center w-10 h-10 rounded-xl border transition-all active:scale-95 cursor-pointer ${
              showMobileSearch
                ? "bg-green-light text-primary border-primary/40 ring-4 ring-primary/10"
                : "bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:text-slate-900"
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
                  ? "bg-amber-50 text-amber-600 border-amber-300 ring-4 ring-amber-500/10"
                  : "bg-white text-slate-600 border-slate-200/90 hover:bg-amber-50/70 hover:text-amber-600 hover:border-amber-200"
              }`}
            >
              <AlertTriangle className="w-[18px] h-[18px]" />
              {lowStockItems.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white ring-2 ring-white shadow-sm">
                  {lowStockItems.length > 9 ? "9+" : lowStockItems.length}
                </span>
              )}
            </button>

            {showLowStock && (
              <div className="absolute right-0 mt-3 w-[min(20rem,calc(100vw-2rem))] bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-900/10 z-50 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between bg-amber-50/70">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Low Availability
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                    {lowStockItems.length} Alert{lowStockItems.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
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
                          className="w-full px-4 py-3 flex items-center gap-3 hover:bg-amber-50/40 transition-colors text-left cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0">
                            <img
                              src={img}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              onError={(event) => {
                                event.currentTarget.onerror = null;
                                event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                  product.name || "Vehicle"
                                )}&background=EAFBEE&color=1AA728`;
                              }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {product.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider truncate mt-0.5">
                              {product.category || product.product_code || "—"}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`text-sm font-bold leading-none ${
                                isOut ? "text-rose-600" : "text-amber-600"
                              }`}
                            >
                              {stock}
                            </p>
                            <span
                              className={`inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                isOut
                                  ? "bg-rose-100 text-rose-600"
                                  : "bg-amber-100 text-amber-700"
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
                      <Package className="mx-auto w-9 h-9 text-slate-300 mb-2" />
                      <p className="text-xs font-semibold text-slate-500">
                        All fleet stock is healthy
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  to="/admin/products/stock"
                  onClick={() => setShowLowStock(false)}
                  className="flex items-center justify-center gap-1.5 w-full py-3 text-[11px] font-bold text-amber-700 uppercase tracking-wider bg-amber-50/70 hover:bg-amber-100/70 transition-colors border-t border-slate-100"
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
                  ? "bg-green-light text-primary border-primary/40 ring-4 ring-primary/10"
                  : "bg-white text-slate-600 border-slate-200/90 hover:bg-green-light/70 hover:text-primary hover:border-primary/30"
              }`}
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white ring-2 ring-white shadow-sm">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-3 w-[min(21rem,calc(100vw-2rem))] bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-900/10 z-50 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-green-light flex items-center justify-center text-primary">
                      <Bell className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      New Bookings
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold bg-green-light text-primary-dark px-2 py-0.5 rounded-full">
                    {(notifications.today?.length || 0) + (notifications.earlier?.length || 0)} Pending
                  </span>
                </div>

                <div className="max-h-[400px] overflow-y-auto">
                  {notifications.today?.length > 0 || notifications.earlier?.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {notifications.today?.length > 0 && (
                        <>
                          <div className="px-4 py-2 bg-slate-50/90 sticky top-0 z-10 backdrop-blur-sm">
                            <p className="text-[10px] font-bold text-primary uppercase tracking-wider">
                              Today&apos;s Bookings
                            </p>
                          </div>
                          {notifications.today.map((order) => (
                            <button
                              key={order.id}
                              type="button"
                              onClick={() => handleNotificationClick(order.id)}
                              className="w-full px-4 py-3 flex items-start gap-3 hover:bg-green-light/40 transition-colors text-left group cursor-pointer"
                            >
                              <div className="w-9 h-9 rounded-xl bg-green-light flex items-center justify-center text-primary shrink-0 group-hover:scale-105 transition-transform">
                                <ShoppingBag className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-0.5">
                                  <p className="text-xs font-bold text-slate-800">
                                    ORD-0{order.id}
                                  </p>
                                  <p className="text-xs text-primary font-bold">
                                    ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                  </p>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11px] text-slate-500 font-medium truncate">
                                    {order.customer_name || "New Customer"}
                                  </p>
                                  <span className="text-[9px] bg-green-light text-primary-dark font-bold px-1.5 py-0.5 rounded uppercase shrink-0">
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
                          <div className="px-4 py-2 bg-slate-50/90 sticky top-0 z-10 backdrop-blur-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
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
                                className="w-full px-4 py-3 flex items-start gap-3 hover:bg-slate-50 transition-colors text-left group cursor-pointer"
                              >
                                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 shrink-0 group-hover:scale-105 transition-transform">
                                  <ShoppingBag className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <p className="text-xs font-bold text-slate-800">
                                      #ORD-0{order.id}
                                    </p>
                                    <p className="text-xs text-slate-700 font-bold">
                                      ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                                    </p>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-[11px] text-slate-500 font-medium truncate">
                                      {order.customer_name || "New Customer"}
                                    </p>
                                    <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded uppercase shrink-0">
                                      {order.status}
                                    </span>
                                  </div>
                                  {hasValidDate && (
                                    <p className="text-[10px] text-slate-400 font-medium mt-1.5 flex items-center justify-between">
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
                    <div className="px-6 py-10 text-center text-slate-400">
                      <Package className="mx-auto w-9 h-9 text-slate-300 mb-2" />
                      <p className="text-xs font-semibold text-slate-500">
                        All bookings processed
                      </p>
                    </div>
                  )}
                </div>

                {(notifications.today?.length > 0 || notifications.earlier?.length > 0) && (
                  <Link
                    to="/admin/orders/new"
                    onClick={() => setShowNotifications(false)}
                    className="flex items-center justify-center gap-1.5 w-full py-3 text-[11px] font-bold text-primary uppercase tracking-wider bg-green-light/60 hover:bg-green-light transition-colors border-t border-slate-100"
                  >
                    <span>View New Bookings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:block h-6 w-px bg-slate-200/80 mx-0.5" />

          {/* PROFILE */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={toggleProfileDropdown}
              aria-label="Account menu"
              className={`flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-2xl border transition-all active:scale-95 cursor-pointer ${
                showDropdown
                  ? "bg-green-light/50 border-primary/40 ring-4 ring-primary/10"
                  : "bg-white border-slate-200/90 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-white text-xs font-bold shadow-sm overflow-hidden shrink-0">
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
                <p className="text-xs font-bold text-slate-800 truncate">{userName}</p>
                <p className="text-[10px] text-primary font-semibold uppercase tracking-wider truncate">
                  {userRole}
                </p>
              </div>

              <ChevronDown
                className={`hidden sm:block w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  showDropdown ? "rotate-180 text-primary" : ""
                }`}
              />
            </button>

            {showDropdown && (
              <div className="absolute right-0 mt-3 w-56 bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-900/10 z-50 p-1.5 overflow-hidden">
                <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                  <p className="text-xs font-bold text-slate-900 truncate">{userName}</p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {email || userRole}
                  </p>
                </div>

                <Link
                  to="/admin/profile"
                  onClick={() => setShowDropdown(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-green-light/60 hover:text-primary-dark text-xs font-semibold text-slate-700 transition-colors"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  <span>Profile</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-50 text-xs font-semibold text-rose-600 w-full transition-colors cursor-pointer mt-0.5"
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
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-slate-100 bg-white">
          <div className="relative" ref={mobileSearchRef}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={handleSearchInput}
              onFocus={() => searchQuery && setShowSearchResults(true)}
              placeholder="Search booking ID, name, phone..."
              className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-8 text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700"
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
