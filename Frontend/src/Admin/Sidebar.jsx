import { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CarFront,
  ClipboardList,
  Users,
  MessageSquare,
  X,
  ChevronDown,
  ChevronLeft,
  Home,
  PlusCircle,
  List,
  Layers,
  Truck,
  XCircle,
  Archive,
  Handshake,
  Video,
  Image,
  CreditCard,
  BarChart3,
  Receipt,
  LogOut,
  ExternalLink,
} from "lucide-react";

import { useAuth } from "../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../utils/media";
import api from "../api";

/* ================= NAV SECTIONS ================= */
const navSections = [
  {
    title: "Overview",
    items: [
      { path: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    title: "Operations",
    items: [
      {
        label: "Bookings",
        icon: ClipboardList,
        children: [
          { path: "/admin/orders/new", label: "New Bookings", icon: List },
          { path: "/admin/orders/all", label: "All Bookings", icon: Archive },
          { path: "/admin/orders/delivery", label: "Upcoming Rides", icon: Truck },
          { path: "/admin/orders/cancelled", label: "Cancelled Bookings", icon: XCircle },
        ],
      },
      {
        label: "Fleet",
        icon: CarFront,
        children: [
          { path: "/admin/products/all", label: "All Vehicles", icon: List },
          { path: "/admin/products/add", label: "Add Vehicle", icon: PlusCircle },
          { path: "/admin/products/category", label: "Vehicle Types", icon: Layers },
          { path: "/admin/products/stock", label: "Availability", icon: Archive },
        ],
      },
      { path: "/admin/orders/billing", label: "Booking Payments", icon: CreditCard },
      { path: "/admin/drivers", label: "Drivers & Employees", icon: Users },
      { path: "/admin/users/all", label: "Riders & Customers", icon: Users },
    ],
  },
  {
    title: "Finance",
    items: [
      { path: "/admin/reports", label: "Reports", icon: BarChart3 },
      { path: "/admin/expenses", label: "Expenses", icon: Receipt },
    ],
  },
  {
    title: "Partners & Media",
    items: [
      {
        label: "Fleet Partners",
        icon: Handshake,
        children: [
          { path: "/admin/dealers", label: "Partner List", icon: List },
          { path: "/admin/invoices/add", label: "Partner Invoice", icon: PlusCircle },
        ],
      },
    ],
  },
  {
    title: "Content",
    items: [
      {
        label: "Marketing & Media",
        icon: Image,
        children: [
          { path: "/admin/banners", label: "Travel Promotions", icon: Image },
          { path: "/admin/videos", label: "Fleet Gallery", icon: Video },
          { path: "/admin/reviews", label: "Ride Reviews", icon: MessageSquare },
        ],
      },
    ],
  },
];

const allNavItems = navSections.flatMap((section) => section.items);

/* ================= SIDEBAR ================= */
const Sidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { user, profileName, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [logoError, setLogoError] = useState(false);
  const [orderCounts, setOrderCounts] = useState({
    all: 0,
    new: 0,
    delivery: 0,
    cancelled: 0,
  });

  /* ================= FETCH ORDER COUNTS ================= */
  useEffect(() => {
    const fetchOrderCounts = async () => {
      try {
        const response = await api.get("/orders");
        const orders = Array.isArray(response.data)
          ? response.data
          : response.data?.data || [];

        const counts = {
          all: orders.length,
          new: orders.filter(
            (o) => o.status === "New Order" || o.status === "Order Placed"
          ).length,
          delivery: orders.filter(
            (o) =>
              o.status === "Delivery" ||
              o.status === "Shipped" ||
              o.status === "Driver Assigned" ||
              o.status === "Trip in Progress"
          ).length,
          cancelled: orders.filter((o) => o.status === "Cancelled").length,
        };

        setOrderCounts(counts);
      } catch (error) {
        console.error("Error fetching order counts:", error);
      }
    };

    fetchOrderCounts();
    const interval = setInterval(fetchOrderCounts, 30000);
    return () => clearInterval(interval);
  }, []);

  /* ================= HELPERS & LOGIC ================= */
  const isActiveRoute = (item) => {
    const currentPath = location.pathname;

    if (item.path === "/" || item.path === "/admin" || item.exact) {
      return currentPath === item.path;
    }

    if (item.children) {
      return item.children.some(
        (child) =>
          currentPath === child.path || currentPath.startsWith(child.path + "/")
      );
    }

    if (item.path) {
      return currentPath === item.path || currentPath.startsWith(item.path + "/");
    }

    return false;
  };

  const [openMenu, setOpenMenu] = useState(() => {
    const activeItem = allNavItems.find(
      (item) => item.children && isActiveRoute(item)
    );
    return activeItem ? activeItem.label : null;
  });

  const toggleMenu = (label) => {
    if (collapsed) {
      onToggleCollapse?.();
      setOpenMenu(label);
      return;
    }
    setOpenMenu((prev) => (prev === label ? null : label));
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const getSubBadge = (label) => {
    if (label === "New Bookings") {
      return {
        count: orderCounts.new,
        tone: "bg-primary/25 text-primary-light border-primary/40",
      };
    }
    if (label === "All Bookings") {
      return {
        count: orderCounts.all,
        tone: "bg-white/10 text-white/80 border-white/15",
      };
    }
    if (label === "Upcoming Rides") {
      return {
        count: orderCounts.delivery,
        tone: "bg-amber-500/15 text-amber-300 border-amber-400/30",
      };
    }
    if (label === "Cancelled Bookings") {
      return {
        count: orderCounts.cancelled,
        tone: "bg-rose-500/15 text-rose-300 border-rose-400/30",
      };
    }
    return { count: 0, tone: "" };
  };

  const displayName = profileName || "Admin User";
  const displayRole = role
    ? `${role.charAt(0).toUpperCase()}${role.slice(1)}`
    : "Super Admin";

  return (
    <>
      {/* ========== MOBILE OVERLAY ========== */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity duration-300 ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
      />

      {/* ========== SIDEBAR ========== */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-full
          bg-gradient-to-b from-[#0a1915] via-[#071210] to-[#050c0a]
          border-r border-white/[0.08]
          shadow-[8px_0_32px_rgba(0,0,0,0.22)]
          font-sans flex flex-col transition-all duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
          ${collapsed ? "lg:w-20 w-72" : "w-72 lg:w-80"}
        `}
      >
        {/* Ambient top emerald glow */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-primary/15 via-primary-light/[0.04] to-transparent" />

        {/* ========== BRAND HEADER ========== */}
        <div
          className={`relative flex items-center border-b border-white/[0.08] h-[72px] shrink-0 transition-all duration-300 ${
            collapsed ? "lg:justify-center lg:px-3 px-4 justify-between" : "px-4 justify-between"
          }`}
        >
          <NavLink
            to="/admin"
            onClick={() => isOpen && onClose()}
            className={`flex items-center gap-3 min-w-0 group ${
              collapsed ? "lg:justify-center" : ""
            }`}
          >
            <div className="relative w-11 h-11 rounded-2xl bg-[#06130d] border border-primary-light/45 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(42,219,121,0.22)] overflow-hidden group-hover:border-primary-light group-hover:shadow-[0_0_24px_rgba(42,219,121,0.38)] transition-all duration-200">
              {logoError ? (
                <CarFront className="w-6 h-6 text-primary-light" />
              ) : (
                <img
                  src="/images/tab.png"
                  alt="DriveNow Logo"
                  className="w-full h-full object-cover object-center scale-[1.16]"
                  onError={() => setLogoError(true)}
                />
              )}
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xl font-black italic tracking-tight text-white leading-none truncate">
                  Drive<span className="text-primary-light">Now</span>
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-primary-light/75 truncate">
                  Admin Console
                </p>
              </div>
            )}
          </NavLink>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 lg:hidden border border-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ========== COLLAPSE BUTTON ========== */}
        <button
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="
            hidden lg:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-50
            w-7 h-7 rounded-full
            bg-[#0d1f1b] border border-white/15
            shadow-[0_4px_14px_rgba(0,0,0,0.35)]
            items-center justify-center
            text-white/75 hover:text-primary-light hover:border-primary-light/50 hover:scale-105
            transition-all duration-200 cursor-pointer
          "
        >
          <ChevronLeft
            className={`w-3.5 h-3.5 transition-transform duration-300 ${
              collapsed ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* ========== NAVIGATION ========== */}
        <nav className="flex-1 px-3 py-5 space-y-5 overflow-y-auto hide-scrollbar">
          {navSections.map((section, sectionIdx) => (
            <div key={section.title} className="space-y-1.5">
              {/* Section Heading */}
              {!collapsed ? (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
                  {section.title}
                </p>
              ) : (
                sectionIdx > 0 && (
                  <div className="mx-3 my-2 border-t border-white/[0.07]" />
                )
              )}

              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;

                  /* ===== DROPDOWN ITEM ===== */
                  if (item.children) {
                    const isMenuOpen = !collapsed && openMenu === item.label;
                    const isAnyChildActive = isActiveRoute(item);
                    const isHighlighted = isMenuOpen || isAnyChildActive;

                    return (
                      <div key={item.label} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => toggleMenu(item.label)}
                          title={collapsed ? item.label : undefined}
                          className={`
                            group relative w-full flex items-center rounded-xl transition-all duration-200 cursor-pointer
                            ${collapsed ? "lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2.5 gap-3" : "px-3 py-2.5 gap-3"}
                            ${
                              isAnyChildActive
                                ? "bg-gradient-to-r from-primary/20 via-primary/10 to-transparent text-white border border-primary/30 shadow-sm shadow-primary/10"
                                : isMenuOpen
                                ? "bg-white/[0.06] text-white border border-white/[0.08]"
                                : "text-white/60 hover:bg-white/[0.05] hover:text-white border border-transparent"
                            }
                          `}
                        >
                          {isAnyChildActive && (
                            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-primary-light shadow-[0_0_10px_#2ADB79]" />
                          )}

                          <span
                            className={`relative flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                              isHighlighted
                                ? "bg-primary/20 text-primary-light"
                                : "bg-white/[0.04] text-white/60 group-hover:text-white group-hover:bg-white/[0.08]"
                            }`}
                          >
                            <Icon className="w-[17px] h-[17px]" />
                            {collapsed &&
                              item.label === "Bookings" &&
                              orderCounts.all > 0 && (
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-light ring-2 ring-[#071210]" />
                              )}
                          </span>

                          {!collapsed && (
                            <>
                              <span className="flex-1 text-left text-[13px] font-semibold tracking-wide truncate">
                                {item.label}
                              </span>

                              {item.label === "Bookings" && orderCounts.all > 0 && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-primary/20 text-primary-light border border-primary/30">
                                  {orderCounts.all}
                                </span>
                              )}

                              <ChevronDown
                                className={`w-4 h-4 text-white/45 transition-transform duration-200 ${
                                  isMenuOpen ? "rotate-180 text-primary-light" : ""
                                }`}
                              />
                            </>
                          )}
                        </button>

                        {/* ===== SUB MENU ===== */}
                        {!collapsed && (
                          <div
                            className={`grid transition-all duration-300 ease-in-out ${
                              isMenuOpen
                                ? "grid-rows-[1fr] opacity-100"
                                : "grid-rows-[0fr] opacity-0"
                            }`}
                          >
                            <div className="overflow-hidden">
                              <div className="ml-6 pl-3 pt-1 pb-1 space-y-1">
                                {item.children.map((sub) => {
                                  const SubIcon = sub.icon;
                                  const subActive =
                                    location.pathname === sub.path ||
                                    (sub.path !== "/admin" &&
                                      location.pathname.startsWith(sub.path + "/"));
                                  const { count: badgeCount, tone } = getSubBadge(
                                    sub.label
                                  );

                                  return (
                                    <NavLink
                                      key={sub.path}
                                      to={sub.path}
                                      onClick={() => isOpen && onClose()}
                                      className={`
                                        flex items-center gap-2.5 px-3 py-3.5 rounded-lg text-xs font-medium transition-all duration-150
                                        ${
                                          subActive
                                            ? "bg-primary/15 text-primary-light border border-primary/25 font-semibold"
                                            : "text-white/50 hover:text-white hover:bg-white/[0.04] border border-transparent"
                                        }
                                      `}
                                    >
                                      <SubIcon
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          subActive ? "text-primary-light" : "text-white/40"
                                        }`}
                                      />
                                      <span className="flex-1 truncate">{sub.label}</span>
                                      {badgeCount > 0 && (
                                        <span
                                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full border ${tone}`}
                                        >
                                          {badgeCount}
                                        </span>
                                      )}
                                    </NavLink>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }

                  /* ===== NORMAL ITEM ===== */
                  const isActive = isActiveRoute(item);

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.exact}
                      title={collapsed ? item.label : undefined}
                      onClick={() => {
                        setOpenMenu(null);
                        if (isOpen) onClose();
                      }}
                      className={`
                        group relative flex items-center rounded-xl transition-all duration-200
                        ${collapsed ? "lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2.5 gap-3" : "px-3 py-2.5 gap-3"}
                        ${
                          isActive
                            ? "bg-gradient-to-r from-primary/20 via-primary/10 to-transparent text-white border border-primary/30 shadow-sm shadow-primary/10"
                            : "text-white/60 hover:bg-white/[0.05] hover:text-white border border-transparent"
                        }
                      `}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-primary-light shadow-[0_0_10px_#2ADB79]" />
                      )}

                      <span
                        className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                          isActive
                            ? "bg-primary/20 text-primary-light"
                            : "bg-white/[0.04] text-white/60 group-hover:text-white group-hover:bg-white/[0.08]"
                        }`}
                      >
                        <Icon className="w-[17px] h-[17px]" />
                      </span>

                      {!collapsed && (
                        <span className="flex-1 text-[13px] font-semibold tracking-wide truncate">
                          {item.label}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ========== FOOTER: CUSTOMER SITE & PROFILE ========== */}
        <div className="px-3 pb-4 pt-3 border-t border-white/[0.08] space-y-2.5 bg-black/20 shrink-0">
          <NavLink
            to="/"
            title={collapsed ? "Customer Site" : undefined}
            onClick={() => isOpen && onClose()}
            className={`group flex items-center rounded-xl text-white/65 hover:text-white hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/15 transition-all duration-200 ${
              collapsed
                ? "lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2 gap-3"
                : "px-3 py-2 gap-3"
            }`}
          >
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.04] text-primary-light shrink-0 group-hover:bg-primary/20 transition-colors">
              <Home className="w-4 h-4" />
            </span>
            {!collapsed && (
              <>
                <span className="flex-1 text-xs font-semibold tracking-wide truncate">
                  Customer Site
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-white/35 group-hover:text-primary-light transition-colors" />
              </>
            )}
          </NavLink>

          {/* Profile Card */}
          <div
            className={`flex items-center rounded-2xl bg-white/[0.04] border border-white/[0.08] transition-all ${
              collapsed ? "lg:justify-center lg:p-2 p-2.5 gap-3" : "p-2.5 gap-3"
            }`}
          >
            <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-primary-light/30">
              {user?.profile_image ? (
                <img
                  src={resolveMediaUrl(user.profile_image)}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-bold text-white text-sm">
                  {displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-primary-light ring-2 ring-[#071210]" />
            </div>

            {!collapsed && (
              <>
                <div className="overflow-hidden flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-white truncate">
                    {displayName}
                  </p>
                  <p className="text-[10px] text-primary-light/80 font-semibold uppercase tracking-wider truncate">
                    {displayRole}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 rounded-lg text-white/45 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
