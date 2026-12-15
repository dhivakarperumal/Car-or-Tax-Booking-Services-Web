import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Camera,
  CarFront,
  Check,
  FileText,
  Headset,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
  Sparkles,
  Tag,
  UserRound,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const accountTabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "bookings", label: "My Bookings", icon: CalendarDays },
  { id: "support", label: "Support", icon: Headset },
];

function getSavedBookingAccess() {
  try {
    const parsed = JSON.parse(localStorage.getItem("bookingAccess") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function AccountPage() {
  const { user, updateUser, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const avatarInputRef = useRef(null);

  const rawTab = searchParams.get("tab") || "overview";
  const activeTab = accountTabs.some((tab) => tab.id === rawTab) ? rawTab : "overview";

  const [name, setName] = useState(user?.username || user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(Boolean(user));
  const [bookingFilter, setBookingFilter] = useState("all");

  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    const savedAccess = getSavedBookingAccess();
    const savedLookups = savedAccess.map(({ bookingId, accessToken }) =>
      api.get(`/bookings/${encodeURIComponent(bookingId)}`, {
        headers: { "x-booking-access-token": accessToken },
      }),
    );

    Promise.allSettled([
      api.get("/users/me"),
      api.get("/bookings/mine"),
      ...savedLookups,
    ])
      .then(([profileResult, accountBookingsResult, ...localBookingResults]) => {
        if (!active) return;

        if (profileResult.status === "fulfilled" && profileResult.value?.data) {
          const freshUser = profileResult.value.data;
          updateUser(freshUser);
          setName(freshUser.username || freshUser.name || "");
          setPhone(freshUser.phone || "");
        }

        const mergedBookings = new Map();
        const accountList =
          accountBookingsResult.status === "fulfilled" && Array.isArray(accountBookingsResult.value?.data)
            ? accountBookingsResult.value.data
            : [];

        for (const item of accountList) {
          if (item?.bookingId) mergedBookings.set(item.bookingId, item);
        }
        for (const result of localBookingResults) {
          if (result.status === "fulfilled" && result.value?.data?.bookingId) {
            mergedBookings.set(result.value.data.bookingId, result.value.data);
          }
        }

        const sorted = [...mergedBookings.values()].sort(
          (a, b) => Date.parse(b.pickupAt || 0) - Date.parse(a.pickupAt || 0),
        );
        setBookings(sorted);
      })
      .finally(() => {
        if (active) setBookingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === "overview") {
      next.delete("tab");
    } else {
      next.set("tab", tabId);
    }
    setSearchParams(next, { replace: true });
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Please enter your full name (at least 2 characters).");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put("/users/me", {
        username: name.trim(),
        phone: phone.trim(),
      });
      updateUser(data);
      toast.success("Profile updated successfully.");
    } catch (requestError) {
      const message =
        requestError.response?.data?.message || "Could not update your profile right now.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WEBP image.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);
    setUploadingAvatar(true);

    try {
      const { data } = await api.post("/uploads/profile-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (data?.user) {
        updateUser(data.user);
        toast.success("Profile photo updated.");
      }
    } catch (requestError) {
      const message =
        requestError.response?.data?.message || "Could not upload profile photo.";
      toast.error(message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success("Signed out.");
    navigate("/login", { replace: true });
  };

  if (!user) {
    return (
      <main className="min-h-screen bg-[#f7f9fb] pb-16">
        <PageHeader
          title="My Account"
          badge="Member Portal"
          subtitle="Sign in to manage your profile, view your bookings, and speed through reservations."
          breadcrumbs={[
            { label: "Home", to: "/" },
            { label: "My Account" },
          ]}
          className="pb-16 sm:pb-20 lg:pb-24"
        />
        <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
          <section className="mx-auto max-w-xl rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-10">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-light text-primary">
              <UserRound size={30} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-2xl font-black text-[#101b36]">Sign in to view your account</h2>
            <p className="mt-2.5 text-sm leading-6 text-slate-600">
              Access your saved profile details, upload a photo, and track all your DriveNow bookings in one place.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-primary/25 transition hover:bg-primary-dark"
              >
                Sign In
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </section>
        </PageContainer>
      </main>
    );
  }

  const displayName = user.username || user.name || user.email || "DriveNow Member";
  const initial = displayName.trim().charAt(0).toUpperCase();
  const avatarUrl = user.profile_image ? resolveMediaUrl(user.profile_image) : "";
  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
    : "Active Member";
  const confirmedCount = bookings.filter((item) => item.status !== "cancelled").length;
  const filteredBookings = bookings.filter((item) => {
    if (bookingFilter === "confirmed") return item.status !== "cancelled";
    if (bookingFilter === "cancelled") return item.status === "cancelled";
    return true;
  });

  return (
    <main className="min-h-screen bg-[#f7f9fb] pb-16">
      <PageHeader
        title={`Welcome, ${displayName}`}
        badge={user.role === "admin" ? "Administrator Account" : "DriveNow Member"}
        subtitle="Switch between overview, profile settings, bookings, and support in one clean dashboard."
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "My Account" },
        ]}
        meta={[
          { label: user.email || "Verified Email", icon: Mail },
          { label: `Member ${memberSince}`, icon: ShieldCheck },
        ]}
        className="pb-16 sm:pb-20 lg:pb-24"
      />

      <PageContainer className="relative z-20 -mt-8 sm:-mt-10">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-8">
          {/* Left Sidebar: Profile Summary & Tab Navigation */}
          <aside className="flex flex-col justify-between overflow-hidden rounded-3xl border border-emerald-900/20 bg-gradient-to-br from-[#071612] via-[#0b231c] to-[#102925] p-6 text-white shadow-xl shadow-slate-950/15 sm:p-7">
            <div>
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-primary/40 bg-primary text-3xl font-black text-white shadow-lg">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                    ) : (
                      <span>{initial}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    aria-label="Upload profile photo"
                    title="Change profile photo"
                    className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#0b231c] bg-primary text-white shadow-md transition hover:bg-primary-light disabled:cursor-wait disabled:opacity-70"
                  >
                    {uploadingAvatar ? (
                      <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera size={15} aria-hidden="true" />
                    )}
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleAvatarChange}
                  />
                </div>

                <h2 className="mt-4 text-xl font-black text-white">{displayName}</h2>
                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-primary-light/30 bg-primary/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200">
                  <BadgeCheck size={13} className="text-primary-light" aria-hidden="true" />
                  {user.role === "admin" ? "Admin" : "Verified Customer"}
                </span>
              </div>

              {/* Sidebar Tab Links */}
              <nav aria-label="Account sections" className="mt-6 space-y-1.5 border-t border-white/10 pt-5">
                {accountTabs.map(({ id, label, icon: Icon }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => selectTab(id)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-bold transition ${
                        selected
                          ? "bg-primary text-white shadow-md shadow-primary/25"
                          : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon size={16} className={selected ? "text-white" : "text-primary-light"} aria-hidden="true" />
                        {label}
                      </span>
                      {id === "bookings" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                            selected ? "bg-white/20 text-white" : "bg-white/10 text-slate-200"
                          }`}
                        >
                          {bookings.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-5 space-y-2 border-t border-white/10 pt-5">
                <Link
                  to="/booking"
                  className="flex items-center justify-between rounded-xl border border-primary-light/30 bg-primary/15 px-4 py-2.5 text-xs font-extrabold text-emerald-100 transition hover:bg-primary hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <CarFront size={15} aria-hidden="true" />
                    Book a Vehicle
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                {user.role === "admin" && (
                  <Link
                    to="/admin"
                    className="flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-400/15 px-4 py-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={15} aria-hidden="true" />
                      Admin Panel
                    </span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
            >
              <LogOut size={16} aria-hidden="true" />
              Sign Out
            </button>
          </aside>

          {/* Right Panel: Tab Bar + Active Tab Content */}
          <div className="min-w-0 space-y-6">
            {/* Horizontal Tab Switcher Bar */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-2 shadow-lg shadow-slate-900/5">
              <div
                role="tablist"
                aria-label="Account dashboard tabs"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              >
                {accountTabs.map(({ id, label, icon: Icon }) => {
                  const selected = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      id={`tab-${id}`}
                      aria-selected={selected}
                      aria-controls={`panel-${id}`}
                      onClick={() => selectTab(id)}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold transition sm:text-sm ${
                        selected
                          ? "bg-primary text-white shadow-sm shadow-primary/25"
                          : "text-slate-600 hover:bg-slate-50 hover:text-primary"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                      {id === "bookings" && bookings.length > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                            selected ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {bookings.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div
                role="tabpanel"
                id="panel-overview"
                aria-labelledby="tab-overview"
                className="space-y-6"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Total Bookings
                    </p>
                    <p className="mt-2 text-3xl font-black text-[#101b36]">{bookings.length}</p>
                    <p className="mt-1 text-xs text-slate-500">Account &amp; saved trips</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Confirmed Rides
                    </p>
                    <p className="mt-2 text-3xl font-black text-primary">{confirmedCount}</p>
                    <p className="mt-1 text-xs text-slate-500">Active reservations</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Account Status
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xl font-black text-[#101b36]">
                      <Sparkles size={18} className="text-primary" aria-hidden="true" />
                      Active
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Since {memberSince}</p>
                  </div>
                </div>

                {/* Quick Profile Snapshot */}
                <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                        Account Snapshot
                      </p>
                      <h2 className="mt-1 text-xl font-black text-[#101b36]">Your Contact Info</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("profile")}
                      className="rounded-xl border border-primary/25 bg-green-light/60 px-4 py-2 text-xs font-extrabold text-primary-dark transition hover:bg-primary hover:text-white"
                    >
                      Edit Profile
                    </button>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Name</p>
                      <p className="mt-1 truncate text-sm font-bold text-slate-800">{displayName}</p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email</p>
                      <p className="mt-1 truncate text-sm font-bold text-slate-800">{user.email || "—"}</p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phone</p>
                      <p className="mt-1 truncate text-sm font-bold text-slate-800">{user.phone || "Not set"}</p>
                    </div>
                  </div>
                </section>

                {/* Latest Bookings Preview */}
                <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                        Latest Activity
                      </p>
                      <h2 className="mt-1 text-xl font-black text-[#101b36]">Recent Bookings</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("bookings")}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                    >
                      View all ({bookings.length})
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>

                  {bookingsLoading ? (
                    <div role="status" className="mt-5 flex items-center gap-2 text-sm text-slate-500">
                      <LoaderCircle size={16} className="animate-spin text-primary" aria-hidden="true" />
                      Loading bookings…
                    </div>
                  ) : bookings.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-7 text-center">
                      <CarFront size={34} className="mx-auto text-slate-300" aria-hidden="true" />
                      <p className="mt-3 text-base font-bold text-[#101b36]">No bookings yet</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Explore our fleet and book your first ride in minutes.
                      </p>
                      <Link
                        to="/shop"
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-primary-dark"
                      >
                        Browse Cars &amp; Rides
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      {bookings.slice(0, 2).map((booking) => (
                        <article
                          key={booking.bookingId}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-bold text-primary">{booking.bookingId}</span>
                            <h3 className="mt-0.5 truncate text-base font-extrabold text-[#101b36]">
                              {booking.vehicle?.name || "Booked Vehicle"}
                            </h3>
                            <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500">
                              <MapPin size={13} className="shrink-0 text-primary" aria-hidden="true" />
                              <span>{booking.pickupLocation} → {booking.dropLocation}</span>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                            <span className="text-lg font-black text-[#101b36]">{money(booking.pricing?.total)}</span>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                              {booking.status || "confirmed"}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 2: PROFILE SETTINGS */}
            {activeTab === "profile" && (
              <section
                role="tabpanel"
                id="panel-profile"
                aria-labelledby="tab-profile"
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                      Profile Settings
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-[#101b36]">Personal Details</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Update your display name, phone number, or profile photo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:bg-green-light/50 hover:text-primary-dark"
                  >
                    <Camera size={15} aria-hidden="true" />
                    {uploadingAvatar ? "Uploading…" : "Change Photo"}
                  </button>
                </div>

                <form onSubmit={handleSaveProfile} className="mt-6 grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Full Name
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your full name"
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
                    />
                  </label>

                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Phone Number
                    <input
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
                    />
                  </label>

                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 sm:col-span-2">
                    Email Address
                    <input
                      type="email"
                      disabled
                      value={user.email || ""}
                      className="mt-2 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500"
                    />
                  </label>

                  <div className="flex justify-end sm:col-span-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark disabled:cursor-wait disabled:opacity-70"
                    >
                      {saving ? (
                        <>
                          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                          Saving…
                        </>
                      ) : (
                        <>
                          <Check size={16} aria-hidden="true" />
                          Save Changes
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* TAB 3: MY BOOKINGS */}
            {activeTab === "bookings" && (
              <section
                role="tabpanel"
                id="panel-bookings"
                aria-labelledby="tab-bookings"
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                      Trip History
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-[#101b36]">My Bookings</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                    {[
                      { id: "all", label: `All (${bookings.length})` },
                      { id: "confirmed", label: `Confirmed (${confirmedCount})` },
                      { id: "cancelled", label: `Cancelled (${bookings.length - confirmedCount})` },
                    ].map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setBookingFilter(pill.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          bookingFilter === pill.id
                            ? "bg-primary text-white shadow-xs"
                            : "text-slate-600 hover:text-primary"
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {bookingsLoading ? (
                  <div role="status" className="mt-8 flex items-center gap-2 text-sm font-medium text-slate-500">
                    <LoaderCircle size={17} className="animate-spin text-primary" aria-hidden="true" />
                    Loading your bookings…
                  </div>
                ) : filteredBookings.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center">
                    <CarFront size={38} className="mx-auto text-slate-300" aria-hidden="true" />
                    <p className="mt-3 text-lg font-bold text-[#101b36]">No bookings found</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {bookingFilter === "all"
                        ? "Explore our fleet and reserve your first car or taxi ride."
                        : `You have no ${bookingFilter} bookings.`}
                    </p>
                    <Link
                      to="/booking"
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-primary-dark"
                    >
                      Book a Vehicle
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {filteredBookings.map((booking) => (
                      <article
                        key={booking.bookingId}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-primary/35 hover:bg-white"
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-primary">
                                {booking.bookingId}
                              </span>
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                                {booking.status || "confirmed"}
                              </span>
                            </div>
                            <h3 className="mt-1 truncate text-lg font-black text-[#101b36]">
                              {booking.vehicle?.name || "Booked Vehicle"}
                            </h3>
                          </div>

                          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                            <span className="text-xl font-black text-[#101b36]">
                              {money(booking.pricing?.total)}
                            </span>
                            <button
                              type="button"
                              onClick={() => window.print()}
                              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-primary/40 hover:text-primary"
                            >
                              <Printer size={14} aria-hidden="true" />
                              Print
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 grid gap-3 border-t border-slate-200/70 pt-4 text-xs text-slate-600 sm:grid-cols-2 sm:text-sm">
                          <p className="flex items-start gap-2">
                            <MapPin size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{booking.pickupLocation} → {booking.dropLocation}</span>
                          </p>
                          {booking.pickupAt && (
                            <p className="flex items-start gap-2">
                              <CalendarDays size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                              <span>
                                {new Date(booking.pickupAt).toLocaleString()} – {new Date(booking.returnAt).toLocaleString()}
                              </span>
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: SUPPORT & SHORTCUTS */}
            {activeTab === "support" && (
              <section
                role="tabpanel"
                id="panel-support"
                aria-labelledby="tab-support"
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                    Help &amp; Resources
                  </p>
                  <h2 className="mt-1 text-2xl font-black text-[#101b36]">Customer Support</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Need to update a trip, ask about rental offers, or review terms? Jump right in below.
                  </p>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Link
                    to="/contactus"
                    className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:border-primary/40 hover:bg-white"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                      <Headset size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-[#101b36]">Contact Support Desk</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Send a message or find our 24/7 helpline and Google Maps locations.
                      </p>
                    </div>
                  </Link>

                  <Link
                    to="/rental-offers"
                    className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:border-primary/40 hover:bg-white"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                      <Tag size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-[#101b36]">Active Rental Offers</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        View discounted vehicles currently available for instant booking.
                      </p>
                    </div>
                  </Link>

                  <a
                    href="tel:+919876543210"
                    className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:border-primary/40 hover:bg-white"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                      <Phone size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-[#101b36]">Call +91 98765 43210</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Speak directly with our 24/7 booking and roadside support desk.
                      </p>
                    </div>
                  </a>

                  <Link
                    to="/terms"
                    className="group flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition hover:border-primary/40 hover:bg-white"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-light text-primary transition group-hover:bg-primary group-hover:text-white">
                      <FileText size={20} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-extrabold text-[#101b36]">Terms &amp; Conditions</h3>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Review rental guidelines, driver requirements, and deposit policies.
                      </p>
                    </div>
                  </Link>
                </div>
              </section>
            )}
          </div>
        </div>
      </PageContainer>
    </main>
  );
}

export default AccountPage;
