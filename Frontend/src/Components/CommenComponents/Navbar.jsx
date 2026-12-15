import React, { useContext, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import {
  Menu,
  X,
  User,
  Search,
  CalendarCheck,
  ArrowRight
} from "lucide-react";
import PageContainer from "./PageContainer";
import api from "../../api";
import { resolveMediaUrl } from "../../utils/media";
import { FiHome, FiShoppingBag, FiGrid, FiFileText, FiPhone, FiChevronDown } from "react-icons/fi";
import { FiChevronRight, FiTag } from "react-icons/fi";

const Navbar = () => {

  const { user, logout } = useContext(AuthContext);
  const accountName = user?.username || user?.name || user?.email || "";
  const accountInitial = accountName.trim().charAt(0).toUpperCase();
  const [mobilePages, setMobilePages] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isFleetActive = pathname.startsWith("/category");
  const isCarsActive = pathname === "/shop" || pathname === "/cars" || pathname === "/vehicles";

  const [mobileMenu, setMobileMenu] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoryMenu, setCategoryMenu] = useState(false);
  const [mobileCategory, setMobileCategory] = useState(false);
  const [orderCount, setOrderCount] = useState(0);

  const menuRef = useRef();
  const categoryRef = useRef();

  const confirmLogout = () => {
    logout();
    setLogoutConfirm(false);
    setUserMenu(false);
    navigate("/login", { replace: true });
  };

  // Close dropdown when clicking outside
  useEffect(() => {

    const handler = (e) => {

      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenu(false);
      }

      if (categoryRef.current && !categoryRef.current.contains(e.target)) {
        setCategoryMenu(false);
      }

    };

    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);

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

  // Fetch user bookings count
  useEffect(() => {
    const fetchOrderCount = async () => {
      if (user) {
        try {
          const response = await api.get("/bookings/mine");
          const bookings = Array.isArray(response.data) ? response.data : [];
          setOrderCount(bookings.filter((b) => b.status !== "cancelled").length);
        } catch (error) {
          console.error("Error fetching booking count:", error);
        }
      }
    };

    fetchOrderCount();
    const interval = setInterval(fetchOrderCount, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const navItemStyle = (active) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-all duration-200 xl:px-3.5 ${
      active
        ? "bg-primary font-bold text-white shadow-sm shadow-primary/25"
        : "font-semibold text-slate-600 hover:bg-white hover:text-primary"
    }`;

  const navClass = ({ isActive }) => navItemStyle(isActive);

  const handleSearch = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;
    navigate(`/shop?search=${encodeURIComponent(query)}`);
    setSearchOpen(false);
  };

  return (

    <nav className="sticky top-0 z-50 border-b border-green-soft bg-white/95 shadow-sm backdrop-blur">
      <PageContainer>
        <div className="flex min-h-[72px] items-center justify-between gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2.5"
            aria-label="Car and taxi booking home"
          >
            <img
              src="/images/logo.png"
              alt="DriveNow car booking platform"
              className="h-16 w-[140px] object-contain"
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

          <div className="flex shrink-0 items-center gap-3 text-slate-800 sm:gap-4">
            <div className="relative">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search cars and rides"
                aria-expanded={searchOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 shadow-sm transition hover:border-primary/30 hover:bg-green-light hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Search size={21} />
              </button>
              {searchOpen && (
                <form onSubmit={handleSearch} className="absolute right-0 top-full z-50 mt-3 flex w-[min(85vw,320px)] gap-2 rounded-xl border border-green-soft bg-white p-3 shadow-xl">
                  <input
                    autoFocus
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search cars and rides"
                    aria-label="Search cars and rides"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                  <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
                    Search
                  </button>
                </form>
              )}
            </div>

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenu(!userMenu)}
                  aria-label={`Open account menu for ${accountName || "user"}`}
                  title={accountName || "My account"}
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {user?.profile_image ? (
                    <img src={resolveMediaUrl(user.profile_image)} alt={accountName || "Account"} className="h-full w-full object-cover" />
                  ) : (
                    accountInitial || <User size={21} aria-hidden="true" />
                  )}
                </button>
                {userMenu && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-green-soft bg-white py-1 shadow-xl">
                    <Link to="/account" className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-green-light" onClick={() => setUserMenu(false)}>My Account</Link>
                    <Link to="/my-bookings" className="flex items-center justify-between px-4 py-2.5 text-sm text-slate-700 hover:bg-green-light" onClick={() => setUserMenu(false)}>
                      My Bookings
                      {orderCount > 0 && <span className="rounded-full bg-green-light px-2 py-0.5 text-xs font-semibold text-primary-dark">{orderCount}</span>}
                    </Link>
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
              <Link to="/login" aria-label="Sign in" className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-green-light hover:text-primary">
                <User size={21} />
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
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label={mobileMenu ? "Close menu" : "Open menu"}
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-800 transition hover:bg-green-light hover:text-primary lg:hidden"
            >
              {mobileMenu ? <X size={24} /> : <Menu size={24} />}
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
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden">

          {/* Overlay */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileMenu(false)}
          />

          {/* Drawer */}
          <div className="absolute top-0 left-0 h-full w-[85%] max-w-[340px] bg-white shadow-xl overflow-hidden">

            {/* MENU SCREEN */}
            {!mobileCategory && !mobilePages && (
              <>
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 bg-primary text-white">
                  <h2 className="text-lg font-semibold tracking-wide">Menu</h2>
                  <X
                    size={24}
                    className="cursor-pointer"
                    onClick={() => setMobileMenu(false)}
                  />
                </div>

                {/* Links */}
                <div className="flex flex-col p-5 space-y-3">

                  <NavLink
                    to="/"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <FiHome size={16} />
                    Home
                  </NavLink>

                  <Link
                    to="/booking"
                    onClick={() => setMobileMenu(false)}
                    className="flex items-center justify-between rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-primary/20 transition active:scale-[0.98]"
                  >
                    <span className="flex items-center gap-3">
                      <CalendarCheck size={18} aria-hidden="true" />
                      Book Now
                    </span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>

                  <NavLink
                    to="/shop"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <FiShoppingBag size={16} />
                    Cars &amp; Rides
                  </NavLink>

                  <NavLink
                    to="/rental-offers"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <span className="flex items-center gap-3">
                      <FiTag size={16} />
                      Rental Offers
                    </span>
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                      Hot
                    </span>
                  </NavLink>

                  <button
                    onClick={() => setMobileCategory(true)}
                    className="flex items-center justify-between px-4 py-3 rounded-lg text-sm bg-gray-100 hover:bg-green-light hover:text-primary-dark transition"
                  >
                    <div className="flex items-center gap-3">
                      <FiGrid size={16} />
                      Vehicle Types
                    </div>

                    <FiChevronRight size={16} />
                  </button>

                  <button
                    onClick={() => setMobilePages(true)}
                    className="flex items-center justify-between px-4 py-3 rounded-lg text-sm bg-gray-100 hover:bg-green-light hover:text-primary-dark transition"
                  >
                    <div className="flex items-center gap-3">
                      <FiFileText size={16} />
                      Pages
                    </div>

                    <FiChevronRight size={16} />
                  </button>

                </div>
              </>
            )}

            {/* CATEGORY SCREEN */}
            {mobileCategory && (
              <>
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 bg-primary text-white">

                  {/* Back button */}
                  <button
                    onClick={() => setMobileCategory(false)}
                    className="text-xl"
                  >
                    ←
                  </button>

                  <h2 className="text-sm font-semibold">Vehicle Types</h2>

                  <X
                    size={24}
                    className="cursor-pointer"
                    onClick={() => setMobileMenu(false)}
                  />

                </div>

                {/* Category List */}
                <div className="flex flex-col p-5 space-y-3">

                  {categories.map((cat) => (

                    <NavLink
                      key={cat.id || cat.catId || cat.name}
                      to={`/category/${encodeURIComponent(cat.slug || cat.name)}`}
                      onClick={() => setMobileMenu(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-4 py-3 rounded-lg text-sm transition
        ${isActive
                          ? "bg-primary text-white shadow"
                          : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                        }`
                      }
                    >

                      <div className="flex items-center gap-3">
                        <FiTag size={16} />
                        {cat.name}
                      </div>

                      <FiChevronRight size={16} />

                    </NavLink>

                  ))}

                </div>
              </>
            )}
            {/* PAGES SCREEN */}
            {mobilePages && (
              <>
                <div className="flex items-center justify-between px-6 py-4 bg-primary text-white">

                  <button
                    onClick={() => setMobilePages(false)}
                    className="text-xl"
                  >
                    ←
                  </button>

                  <h2 className="text-lg font-semibold">Pages</h2>

                  <X
                    size={24}
                    className="cursor-pointer"
                    onClick={() => setMobileMenu(false)}
                  />

                </div>

                <div className="flex flex-col p-5 space-y-3">

                  <NavLink
                    to="/about"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <FiFileText size={16} />
                    About Us
                  </NavLink>

                    <NavLink
                    to="/termsandconditions"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <FiFileText size={16} />
                    Terms And Conditions
                  </NavLink>

                    
                  <NavLink
                    to="/contactus"
                    onClick={() => setMobileMenu(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition
      ${isActive
                        ? "bg-primary text-white shadow"
                        : "bg-gray-100 text-gray-700 hover:bg-green-light hover:text-primary-dark"
                      }`
                    }
                  >
                    <FiPhone size={16} />
                    Contact Us
                  </NavLink>

                </div>
              </>
            )}
          </div>
        </div>
      )}
    </nav>

  );
};

export default Navbar;