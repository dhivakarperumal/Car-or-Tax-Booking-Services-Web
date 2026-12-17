import React, { useContext, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import {
  ArrowRight,
  CalendarCheck,
  CarFront,
  ChevronDown,
  ChevronRight,
  FileText,
  Home,
  LayoutGrid,
  LoaderCircle,
  LogIn,
  LogOut,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  User,
  Users,
  X,
} from "lucide-react";
import PageContainer from "./PageContainer";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { FiChevronDown } from "react-icons/fi";

const MobileMenuIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <line x1="4" y1="6.5" x2="20" y2="6.5" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="11.5" y1="17.5" x2="20" y2="17.5" />
  </svg>
);

const MobileDrawerLink = ({ to, end = false, icon: Icon, label, forceActive = false, badge, onClick }) => (
  <NavLink
    to={to}
    end={end}
    onClick={onClick}
    className={({ isActive }) => {
      const active = isActive || forceActive;
      return `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
        active
          ? "bg-green-light font-bold text-primary-dark ring-1 ring-primary/25"
          : "font-semibold text-slate-700 hover:bg-slate-50"
      }`;
    }}
  >
    {({ isActive }) => {
      const active = isActive || forceActive;
      return (
        <>
          <span className="flex items-center gap-3">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                active ? "bg-primary text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              <Icon size={16} aria-hidden="true" />
            </span>
            {label}
          </span>
          {badge || (
            <ChevronRight size={16} className={active ? "text-primary" : "text-slate-400"} aria-hidden="true" />
          )}
        </>
      );
    }}
  </NavLink>
);

const MobileSubLink = ({ to, label, onClick }) => (
  <NavLink
    to={to}
    onClick={onClick}
    className={({ isActive }) =>
      `flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition ${
        isActive
          ? "bg-primary text-white shadow-xs"
          : "text-slate-600 hover:bg-white hover:text-primary-dark"
      }`
    }
  >
    <span className="truncate">{label}</span>
    <ChevronRight size={14} className="shrink-0 opacity-75" aria-hidden="true" />
  </NavLink>
);

const Navbar = () => {

  const { user, logout } = useContext(AuthContext);
  const accountName = user?.username || user?.name || user?.email || "";
  const accountInitial = accountName.trim().charAt(0).toUpperCase();
  const [mobilePages, setMobilePages] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isFleetActive = pathname.startsWith("/category");
  const isCarsActive = pathname === "/shop" || pathname === "/cars" || pathname === "/vehicles";

  const [mobileMenuPath, setMobileMenuPath] = useState(null);
  const mobileMenu = mobileMenuPath === pathname;
  const [drawerTop, setDrawerTop] = useState(69);
  const [userMenu, setUserMenu] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchVehicles, setSearchVehicles] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchLoaded, setSearchLoaded] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoryMenu, setCategoryMenu] = useState(false);
  const [mobileCategory, setMobileCategory] = useState(false);

  const navRef = useRef();
  const menuRef = useRef();
  const categoryRef = useRef();
  const searchRef = useRef();
  const searchInputRef = useRef();

  const closeMobileMenu = () => {
    setMobileMenuPath(null);
    setMobileCategory(false);
    setMobilePages(false);
  };

  const syncDrawerTop = () => {
    const bottom = navRef.current?.getBoundingClientRect().bottom;
    if (typeof bottom === "number") {
      setDrawerTop(Math.max(0, Math.round(bottom)));
    }
  };

  const toggleMobileMenu = () => {
    if (mobileMenu) {
      closeMobileMenu();
      return;
    }
    setSearchOpen(false);
    setCategoryMenu(false);
    setUserMenu(false);
    setMobileCategory(false);
    setMobilePages(false);
    syncDrawerTop();
    setMobileMenuPath(pathname);
  };

  const confirmLogout = () => {
    logout();
    setLogoutConfirm(false);
    setUserMenu(false);
    closeMobileMenu();
    navigate("/login", { replace: true });
  };

  // Lock background scroll and keep drawer aligned below navbar on resize
  useEffect(() => {
    if (!mobileMenu) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("resize", syncDrawerTop);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("resize", syncDrawerTop);
    };
  }, [mobileMenu]);

  // Close dropdown when clicking outside
  useEffect(() => {

    const handler = (e) => {

      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenu(false);
      }

      if (categoryRef.current && !categoryRef.current.contains(e.target)) {
        setCategoryMenu(false);
      }

      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }

    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setCategoryMenu(false);
        setUserMenu(false);
        closeMobileMenu();
      }
    };

    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKeyDown);
    };

  }, []);

  // Fetch categories
  useEffect(() => {

    const fetchCategories = async () => {
      try {
        const res = await api.get("/categories");
        const list = Array.isArray(res.data)
          ? res.data.filter(
              (cat) => cat?.status !== "Inactive" && typeof cat?.name === "string" && cat.name.trim(),
            )
          : [];
        setCategories(list);
      } catch (error) {
        console.error(error);
      }
    };

    fetchCategories();

  }, []);

  const navItemStyle = (active) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-all duration-200 xl:px-3.5 ${
      active
        ? "bg-primary font-bold text-white shadow-sm shadow-primary/25"
        : "font-semibold text-slate-600 hover:bg-white hover:text-primary"
    }`;

  const navClass = ({ isActive }) => navItemStyle(isActive);

  const openSearchPanel = () => {
    const nextOpen = !searchOpen;
    setSearchOpen(nextOpen);
    setCategoryMenu(false);
    setUserMenu(false);
    if (nextOpen) {
      closeMobileMenu();
    }
    if (nextOpen && !searchLoaded && !searchLoading) {
      setSearchLoading(true);
      api.get("/vehicles/public")
        .then(({ data }) => {
          if (Array.isArray(data)) {
            setSearchVehicles(data);
          }
          setSearchLoaded(true);
        })
        .catch((error) => {
          console.error("Could not load vehicles for search:", error);
        })
        .finally(() => {
          setSearchLoading(false);
        });
    }
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchingVehicles = trimmedQuery
    ? searchVehicles.filter((vehicle) => {
        const haystack = [
          vehicle.name,
          vehicle.brand,
          vehicle.model,
          vehicle.variant,
          vehicle.category,
          vehicle.vehicle_type,
          vehicle.fuel_type,
          vehicle.transmission,
          vehicle.vehicle_location,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(trimmedQuery);
      })
    : searchVehicles.slice(0, 4);

  const handleSearch = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) {
      searchInputRef.current?.focus();
      return;
    }
    navigate(`/shop?search=${encodeURIComponent(query)}`);
    setSearchOpen(false);
  };

  return (

    <nav ref={navRef} className="sticky top-0 z-[95] border-b border-green-soft bg-white/95 shadow-sm backdrop-blur">
      <PageContainer>
        <div className="flex min-h-[68px] items-center justify-between gap-2 sm:min-h-[72px] sm:gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="Car and taxi booking home"
          >
            <img
              src="/images/logo.png"
              alt="DriveNow car booking platform"
              className="h-12 w-[114px] object-contain sm:h-14 sm:w-[130px] lg:h-16 lg:w-[140px]"
            />
          </Link>

          <div className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/90 p-1 lg:flex">
            <NavLink to="/" end className={navClass}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => navItemStyle(isActive || isCarsActive)}>
              Cars &amp; Rides
            </NavLink>

            <div className="relative" ref={categoryRef}>
              <button
                type="button"
                onClick={() => {
                  setCategoryMenu(!categoryMenu);
                }}
                className={navItemStyle(isFleetActive || categoryMenu)}
                aria-expanded={categoryMenu}
              >
                Fleet
                <FiChevronDown className={`transition-transform duration-200 ${categoryMenu ? "rotate-180" : ""}`} />
              </button>
              {categoryMenu && (
                <div className="absolute left-0 top-full z-50 mt-2.5 max-h-80 w-56 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10">
                  {categories.map((cat) => (
                    <NavLink
                      key={cat.id || cat.catId || cat.name}
                      to={`/category/${encodeURIComponent(cat.slug || cat.name)}`}
                      onClick={() => setCategoryMenu(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                          isActive
                            ? "bg-green-light font-bold text-primary-dark"
                            : "font-medium text-slate-700 hover:bg-slate-50 hover:text-primary"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="truncate">{cat.name}</span>
                          {isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                        </>
                      )}
                    </NavLink>
                  ))}
                  {categories.length === 0 && (
                    <span className="block px-3.5 py-2.5 text-sm text-slate-500">Explore our cars and rides</span>
                  )}
                </div>
              )}
            </div>

            <NavLink to="/rental-offers" className={navClass}>
              {({ isActive }) => (
                <>
                  <span>Rental Offers</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-wide ${
                      isActive
                        ? "bg-white text-primary-dark"
                        : "bg-rose-500 text-white"
                    }`}
                  >
                    Hot
                  </span>
                </>
              )}
            </NavLink>
            <NavLink to="/about" className={navClass}>About Us</NavLink>
            <NavLink to="/contactus" className={navClass}>Contact Us</NavLink>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-slate-800 sm:gap-3">
            <div className="relative" ref={searchRef}>
              <button
                type="button"
                onClick={openSearchPanel}
                aria-label={searchOpen ? "Close search" : "Search cars and rides"}
                aria-expanded={searchOpen}
                className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  searchOpen
                    ? "border-primary bg-primary text-white shadow-primary/25"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/30 hover:bg-green-light hover:text-primary"
                }`}
              >
                {searchOpen ? <X size={19} aria-hidden="true" /> : <Search size={19} aria-hidden="true" />}
              </button>

              {searchOpen && (
                <div className="fixed inset-x-3 top-[74px] z-50 mx-auto flex max-h-[calc(100dvh-90px)] max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.18)] ring-1 ring-slate-950/5 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:max-h-[80vh] sm:w-[420px]">
                  <form onSubmit={handleSearch} className="border-b border-slate-100 p-3">
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 transition focus-within:border-primary focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10">
                      <Search size={17} className="shrink-0 text-primary" aria-hidden="true" />
                      <input
                        ref={searchInputRef}
                        autoFocus
                        type="text"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search model, brand, SUV, diesel…"
                        aria-label="Search cars and rides"
                        className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:font-medium placeholder:text-slate-400"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            searchInputRef.current?.focus();
                          }}
                          aria-label="Clear search text"
                          className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          <X size={14} />
                        </button>
                      )}
                      <button
                        type="submit"
                        className="shrink-0 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-primary-dark"
                      >
                        Search
                      </button>
                    </div>
                  </form>

                  {/* Quick Category Chips */}
                  {categories.length > 0 && !trimmedQuery && (
                    <div className="border-b border-slate-100 bg-slate-50/50 px-3.5 py-2.5">
                      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <Sparkles size={12} className="text-primary" aria-hidden="true" />
                        Browse Categories
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {categories.slice(0, 6).map((cat) => (
                          <Link
                            key={cat.id || cat.catId || cat.name}
                            to={`/category/${encodeURIComponent(cat.slug || cat.name)}`}
                            onClick={() => setSearchOpen(false)}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 transition hover:border-primary/40 hover:bg-green-light hover:text-primary-dark"
                          >
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Live Matching Vehicles */}
                  <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:max-h-72">
                    {searchLoading ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold text-slate-500">
                        <LoaderCircle size={16} className="animate-spin text-primary" aria-hidden="true" />
                        Searching fleet…
                      </div>
                    ) : matchingVehicles.length === 0 ? (
                      <div className="px-4 py-6 text-center">
                        <CarFront size={28} className="mx-auto text-slate-300" aria-hidden="true" />
                        <p className="mt-2 text-xs font-bold text-slate-700">
                          No cars found for &ldquo;{searchQuery.trim()}&rdquo;
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Try another model, brand, or browse all vehicles.
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          {trimmedQuery ? `Matching Rides (${matchingVehicles.length})` : "Popular Rides"}
                        </p>
                        <div className="space-y-1">
                          {matchingVehicles.slice(0, 5).map((vehicle) => {
                            const mainImg = vehicle.images?.find((img) => img.isMain) || vehicle.images?.[0];
                            const imgUrl = typeof mainImg === "string" ? mainImg : mainImg?.url;
                            const vName = vehicle.name || [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ");
                            const priceText = new Intl.NumberFormat("en-IN", {
                              style: "currency",
                              currency: "INR",
                              maximumFractionDigits: 0,
                            }).format(Number(vehicle.price_per_day) || 0);

                            return (
                              <Link
                                key={vehicle.id}
                                to={`/vehicles/${encodeURIComponent(vehicle.id)}`}
                                onClick={() => setSearchOpen(false)}
                                className="group flex items-center gap-3 rounded-xl p-2 transition hover:bg-green-light/60"
                              >
                                <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                                  {imgUrl ? (
                                    <img
                                      src={resolveMediaUrl(imgUrl)}
                                      alt={vName}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                                      <CarFront size={18} aria-hidden="true" />
                                    </div>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-bold text-slate-800 group-hover:text-primary-dark">
                                    {vName}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {[vehicle.category, vehicle.transmission, vehicle.fuel_type].filter(Boolean).join(" · ")}
                                  </p>
                                </div>
                                <span className="shrink-0 text-xs font-extrabold text-primary-dark">
                                  {priceText}
                                  <span className="block text-right text-[10px] font-medium text-slate-400">/day</span>
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Footer Action */}
                  <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                    <Link
                      to={trimmedQuery ? `/shop?search=${encodeURIComponent(searchQuery.trim())}` : "/shop"}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center justify-between text-xs font-extrabold text-primary hover:text-primary-dark"
                    >
                      <span>
                        {trimmedQuery
                          ? `View all results for "${searchQuery.trim()}"`
                          : "Browse all Cars & Rides"}
                      </span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenu(!userMenu)}
                  aria-label={`Open account menu for ${accountName || "user"}`}
                  title={accountName || "My account"}
                  className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {user?.profile_image ? (
                    <img src={resolveMediaUrl(user.profile_image)} alt={accountName || "Account"} className="h-full w-full object-cover" />
                  ) : (
                    accountInitial || <User size={19} aria-hidden="true" />
                  )}
                </button>
                {userMenu && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-green-soft bg-white py-1 shadow-xl">
                    <Link to="/account" className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-green-light" onClick={() => setUserMenu(false)}>My Account</Link>
                    
                    {user.role === "admin" && (
                      <Link to="/admin" className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-green-light" onClick={() => setUserMenu(false)}>Admin Panel</Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setLogoutConfirm(true)}
                      className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                aria-label="Sign in"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 shadow-sm transition hover:border-primary/30 hover:bg-green-light hover:text-primary"
              >
                <User size={19} aria-hidden="true" />
              </Link>
            )}

            <Link
              to="/booking"
              aria-label="Book a vehicle now"
              className="hidden h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-sm shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
            >
              <CalendarCheck size={17} aria-hidden="true" />
              <span>Book Now</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label={mobileMenu ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenu}
              className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden ${
                mobileMenu
                  ? "border-primary bg-primary text-white shadow-primary/25"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/30 hover:bg-green-light hover:text-primary"
              }`}
            >
              {mobileMenu ? <X size={20} aria-hidden="true" /> : <MobileMenuIcon />}
            </button>
          </div>
        </div>
      </PageContainer>

      {/* Logout Modal */}

      {logoutConfirm && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-[320px] rounded-xl bg-white p-6 text-center shadow-xl">
            <h2 className="mb-2 text-lg font-semibold text-gray-800">
              Confirm Logout
            </h2>
            <p className="mb-6 text-sm text-gray-500">
              Are you sure you want to logout?
            </p>
            <div className="flex justify-center gap-4">
              <button
                onClick={() => setLogoutConfirm(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={confirmLogout}
                className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600"
              >
                Logout
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {mobileMenu && createPortal(
        <div
          style={{ top: `${drawerTop}px` }}
          className="fixed inset-x-0 bottom-0 z-[90] flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] transition-opacity"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />

          {/* Drawer (uses the single top Navbar header above; no duplicate header/logo/close) */}
          <div className="relative z-10 flex h-full w-full flex-col bg-white shadow-2xl shadow-slate-950/20">
            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="mx-auto w-full max-w-xl">
              {/* Main Navigation */}
              <div>
                <p className="mb-2 px-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Explore
                </p>
                <div className="space-y-1.5">
                  <MobileDrawerLink to="/" end icon={Home} label="Home" onClick={closeMobileMenu} />
                  <MobileDrawerLink
                    to="/shop"
                    icon={CarFront}
                    label="Cars & Rides"
                    forceActive={isCarsActive}
                    onClick={closeMobileMenu}
                  />

                  {/* Expandable Fleet / Vehicle Types */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60">
                    <button
                      type="button"
                      onClick={() => setMobileCategory((prev) => !prev)}
                      aria-expanded={mobileCategory}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isFleetActive || mobileCategory
                          ? "font-bold text-primary-dark"
                          : "text-slate-700 hover:bg-slate-100/70"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            isFleetActive || mobileCategory
                              ? "bg-primary text-white"
                              : "bg-white text-slate-600 shadow-xs"
                          }`}
                        >
                          <LayoutGrid size={16} aria-hidden="true" />
                        </span>
                        Fleet &amp; Vehicle Types
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-slate-500 transition-transform duration-200 ${
                          mobileCategory ? "rotate-180 text-primary" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {mobileCategory && (
                      <div className="space-y-1 border-t border-slate-200/70 px-2.5 py-2">
                        {categories.length > 0 ? (
                          categories.map((cat) => (
                            <MobileSubLink
                              key={cat.id || cat.catId || cat.name}
                              to={`/category/${encodeURIComponent(cat.slug || cat.name)}`}
                              label={cat.name}
                              onClick={closeMobileMenu}
                            />
                          ))
                        ) : (
                          <MobileSubLink to="/shop" label="Browse all vehicles" onClick={closeMobileMenu} />
                        )}
                      </div>
                    )}
                  </div>

                  <MobileDrawerLink
                    to="/rental-offers"
                    icon={Tag}
                    label="Rental Offers"
                    onClick={closeMobileMenu}
                    badge={
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                        Hot
                      </span>
                    }
                  />
                </div>
              </div>

              {/* Services & More Pages */}
              <div className="mt-5">
                <p className="mb-2 px-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Trips &amp; Info
                </p>
                <div className="space-y-1.5">
                  <MobileDrawerLink to="/my-bookings" icon={CalendarCheck} label="My Bookings" onClick={closeMobileMenu} />
                  <MobileDrawerLink to="/drivers" icon={Users} label="Drivers" onClick={closeMobileMenu} />
                  <MobileDrawerLink to="/reviews" icon={Star} label="Customer Reviews" onClick={closeMobileMenu} />
                  {user?.role === "admin" && (
                    <MobileDrawerLink to="/admin" icon={ShieldCheck} label="Admin Panel" onClick={closeMobileMenu} />
                  )}

                  {/* Expandable Company & Legal Pages */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60">
                    <button
                      type="button"
                      onClick={() => setMobilePages((prev) => !prev)}
                      aria-expanded={mobilePages}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        mobilePages ? "font-bold text-primary-dark" : "text-slate-700 hover:bg-slate-100/70"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            mobilePages ? "bg-primary text-white" : "bg-white text-slate-600 shadow-xs"
                          }`}
                        >
                          <FileText size={16} aria-hidden="true" />
                        </span>
                        About &amp; Support
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-slate-500 transition-transform duration-200 ${
                          mobilePages ? "rotate-180 text-primary" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {mobilePages && (
                      <div className="space-y-1 border-t border-slate-200/70 px-2.5 py-2">
                        <MobileSubLink to="/about" label="About Us" onClick={closeMobileMenu} />
                        <MobileSubLink to="/contactus" label="Contact Us" onClick={closeMobileMenu} />
                        <MobileSubLink to="/terms" label="Terms & Conditions" onClick={closeMobileMenu} />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Primary Book Now CTA */}
              <Link
                to="/booking"
                onClick={closeMobileMenu}
                className="group mt-5 flex items-center justify-between rounded-2xl bg-gradient-to-r from-primary to-emerald-500 px-4 py-3.5 text-white shadow-lg shadow-primary/25 transition active:scale-[0.99]"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                    <CalendarCheck size={20} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-extrabold leading-tight">Book a Ride Now</span>
                    <span className="block text-[11px] font-medium text-white/85">
                      City taxis &amp; self-drive rentals
                    </span>
                  </span>
                </span>
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              </div>
            </div>

            {/* Sticky Drawer Footer */}
            <div className="border-t border-slate-100 bg-slate-50/90 px-4 py-3 sm:px-6">
              <div className="mx-auto flex w-full max-w-xl items-center gap-2">
                <a
                  href="tel:+919876543210"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-primary/40 hover:text-primary-dark"
                >
                  <Phone size={14} className="text-primary" aria-hidden="true" />
                  <span>24/7 Support</span>
                </a>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      setLogoutConfirm(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={closeMobileMenu}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-primary-dark px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-primary"
                  >
                    <LogIn size={14} aria-hidden="true" />
                    <span>Sign In</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </nav>

  );
};

export default Navbar;