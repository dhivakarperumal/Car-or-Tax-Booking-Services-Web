import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Camera,
  CarFront,
  Check,
  Eye,
  EyeOff,
  FileText,
  Headset,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  Lock,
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
  { id: "profile", label: "Profile Settings", icon: UserRound },
  { id: "password", label: "Change Password", icon: Lock },
  { id: "bookings", label: "My Bookings", icon: CalendarDays },
  { id: "support", label: "Support & Help", icon: Headset },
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
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState({ current: false, next: false, confirm: false });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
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

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      setPasswordError("New password must be between 8 and 72 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("New password must be different from your current password.");
      return;
    }

    setChangingPassword(true);
    try {
      const { data } = await api.put("/users/me/password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(data?.message || "Password updated successfully.");
    } catch (requestError) {
      const message =
        requestError.response?.data?.message || "Could not change your password right now.";
      setPasswordError(message);
      toast.error(message);
    } finally {
      setChangingPassword(false);
    }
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
        subtitle="Manage your profile details, change your password, track bookings, and reach support anytime."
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
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Unified Profile Header + Single Tab Bar Card */}
          <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
            <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="relative w-fit shrink-0">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary to-primary-dark text-3xl font-black text-white shadow-md sm:h-24 sm:w-24">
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
                    className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-white bg-primary text-white shadow-md transition hover:bg-primary-dark disabled:cursor-wait disabled:opacity-70"
                  >
                    {uploadingAvatar ? (
                      <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera size={14} aria-hidden="true" />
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

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="truncate text-2xl font-black tracking-tight text-[#101b36] sm:text-3xl">
                      {displayName}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-light px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-primary-dark">
                      <BadgeCheck size={13} className="text-primary" aria-hidden="true" />
                      {user.role === "admin" ? "Admin" : "Verified"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-slate-500 sm:text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={14} className="text-primary" aria-hidden="true" />
                      {user.email || "No email"}
                    </span>
                    {user.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={14} className="text-primary" aria-hidden="true" />
                        {user.phone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-primary" aria-hidden="true" />
                      Member {memberSince}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark sm:text-sm"
                >
                  <CarFront size={16} aria-hidden="true" />
                  Book a Ride
                </Link>
                {user.role === "admin" && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-800 transition hover:bg-amber-100 sm:text-sm"
                  >
                    <ShieldCheck size={15} aria-hidden="true" />
                    Admin Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100 sm:text-sm"
                >
                  <LogOut size={15} aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>

            {/* Single Clean Tab Bar */}
            <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:px-8">
              <div
                role="tablist"
                aria-label="Account sections"
                className="flex flex-wrap gap-1.5 sm:gap-2"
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
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                        selected
                          ? "bg-primary text-white shadow-sm shadow-primary/25"
                          : "text-slate-600 hover:bg-white hover:text-primary"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                      {id === "bookings" && bookings.length > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                            selected ? "bg-white/25 text-white" : "bg-slate-200/80 text-slate-700"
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
          </section>

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div
              role="tabpanel"
              id="panel-overview"
              aria-labelledby="tab-overview"
              className="space-y-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-light text-primary">
                    <CalendarDays size={22} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Total Bookings
                    </p>
                    <p className="mt-0.5 text-2xl font-black text-[#101b36]">{bookings.length}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <BadgeCheck size={22} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Confirmed Rides
                    </p>
                    <p className="mt-0.5 text-2xl font-black text-primary">{confirmedCount}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                    <Sparkles size={22} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Member Status
                    </p>
                    <p className="mt-0.5 text-xl font-black text-[#101b36]">Active</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                {/* Account Snapshot */}
                <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                        Personal Info
                      </p>
                      <h3 className="mt-1 text-xl font-black text-[#101b36]">Account Snapshot</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectTab("profile")}
                        className="rounded-xl border border-primary/25 bg-green-light/60 px-3.5 py-2 text-xs font-extrabold text-primary-dark transition hover:bg-primary hover:text-white"
                      >
                        Edit Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab("password")}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-primary/40 hover:text-primary"
                      >
                        Change Password
                      </button>
                    </div>
                  </div>

                  <dl className="mt-5 space-y-3">
                    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                      <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Name</dt>
                      <dd className="truncate text-sm font-bold text-slate-800">{displayName}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                      <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Email</dt>
                      <dd className="truncate text-sm font-bold text-slate-800">{user.email || "—"}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3">
                      <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">Phone</dt>
                      <dd className="truncate text-sm font-bold text-slate-800">{user.phone || "Not set"}</dd>
                    </div>
                  </dl>
                </section>

                {/* Recent Bookings Snapshot */}
                <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                        Latest Trips
                      </p>
                      <h3 className="mt-1 text-xl font-black text-[#101b36]">Recent Bookings</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("bookings")}
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                    >
                      View all
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>

                  {bookingsLoading ? (
                    <div role="status" className="mt-6 flex items-center gap-2 text-sm text-slate-500">
                      <LoaderCircle size={16} className="animate-spin text-primary" aria-hidden="true" />
                      Loading bookings…
                    </div>
                  ) : bookings.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                      <CarFront size={32} className="mx-auto text-slate-300" aria-hidden="true" />
                      <p className="mt-2.5 text-sm font-bold text-[#101b36]">No bookings yet</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Explore our fleet and book your first ride.
                      </p>
                      <Link
                        to="/shop"
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-white transition hover:bg-primary-dark"
                      >
                        Browse Cars &amp; Rides
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      {bookings.slice(0, 2).map((booking) => (
                        <article
                          key={booking.bookingId}
                          className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-bold text-primary">{booking.bookingCode || booking.bookingId}</span>
                            <h4 className="mt-0.5 truncate text-sm font-extrabold text-[#101b36]">
                              {booking.vehicle?.name || "Booked Vehicle"}
                            </h4>
                            <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500">
                              <MapPin size={12} className="shrink-0 text-primary" aria-hidden="true" />
                              <span>{booking.pickupLocation} → {booking.dropLocation}</span>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                            <span className="text-base font-black text-[#101b36]">{money(booking.pricing?.total)}</span>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                              {booking.bookingStatus || booking.status || "confirmed"}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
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
                  <h3 className="mt-1 text-2xl font-black text-[#101b36]">Personal Details</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Update your display name, phone number, or profile photo.
                  </p>
                  {user?.customer_code && (
                    <p className="mt-2 text-xs font-bold text-primary">Customer code: {user.customer_code}</p>
                  )}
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

              <form onSubmit={handleSaveProfile} className="mt-6 grid gap-5 sm:grid-cols-2">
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

          {/* TAB 3: CHANGE PASSWORD */}
          {activeTab === "password" && (
            <section
              role="tabpanel"
              id="panel-password"
              aria-labelledby="tab-password"
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
                    <KeyRound size={14} aria-hidden="true" />
                    Account Security
                  </p>
                  <h3 className="mt-1 text-2xl font-black text-[#101b36]">Change Password</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Keep your DriveNow account secure with a strong password (8–72 characters).
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-light px-3.5 py-1.5 text-xs font-bold text-primary-dark">
                  <ShieldCheck size={14} className="text-primary" aria-hidden="true" />
                  Encrypted
                </span>
              </div>

              <form onSubmit={handleChangePassword} className="mt-6 max-w-2xl space-y-5">
                {passwordError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                  >
                    {passwordError}
                  </div>
                )}

                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Current Password
                  <div className="relative mt-2">
                    <input
                      type={showPasswords.current ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => {
                        setCurrentPassword(event.target.value);
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="Enter your current password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-11 text-sm font-semibold text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords((s) => ({ ...s, current: !s.current }))}
                      aria-label={showPasswords.current ? "Hide current password" : "Show current password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-primary"
                    >
                      {showPasswords.current ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    New Password
                    <div className="relative mt-2">
                      <input
                        type={showPasswords.next ? "text" : "password"}
                        required
                        minLength={8}
                        maxLength={72}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(event) => {
                          setNewPassword(event.target.value);
                          if (passwordError) setPasswordError("");
                        }}
                        placeholder="At least 8 characters"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-11 text-sm font-semibold text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords((s) => ({ ...s, next: !s.next }))}
                        aria-label={showPasswords.next ? "Hide new password" : "Show new password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-primary"
                      >
                        {showPasswords.next ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>

                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Confirm New Password
                    <div className="relative mt-2">
                      <input
                        type={showPasswords.confirm ? "text" : "password"}
                        required
                        minLength={8}
                        maxLength={72}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => {
                          setConfirmPassword(event.target.value);
                          if (passwordError) setPasswordError("");
                        }}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-11 text-sm font-semibold text-slate-800 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords((s) => ({ ...s, confirm: !s.confirm }))}
                        aria-label={showPasswords.confirm ? "Hide confirmation password" : "Show confirmation password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-primary"
                      >
                        {showPasswords.confirm ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500">
                    {newPassword && newPassword.length < 8
                      ? `${8 - newPassword.length} more character(s) required`
                      : confirmPassword && newPassword !== confirmPassword
                        ? "Passwords do not match yet"
                        : "Use letters, numbers, or symbols for stronger security."}
                  </p>
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-primary/20 transition hover:bg-primary-dark disabled:cursor-wait disabled:opacity-70"
                  >
                    {changingPassword ? (
                      <>
                        <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                        Updating…
                      </>
                    ) : (
                      <>
                        <Check size={16} aria-hidden="true" />
                        Update Password
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* TAB 4: MY BOOKINGS */}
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
                  <h3 className="mt-1 text-2xl font-black text-[#101b36]">My Bookings</h3>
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
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {filteredBookings.map((booking) => {
                    const isCancelled = booking.status === "cancelled" || booking.bookingStatus === "Cancelled";
                    return (
                      <article
                        key={booking.bookingId}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 transition hover:border-primary/35 hover:bg-white"
                      >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-primary">
                              {booking.bookingCode || booking.bookingId}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${isCancelled ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                              {booking.bookingStatus || booking.status || "confirmed"}
                            </span>
                          </div>
                          <h4 className="mt-1 truncate text-lg font-black text-[#101b36]">
                            {booking.vehicle?.name || "Booked Vehicle"}
                          </h4>
                        </div>
                        <span className="shrink-0 text-lg font-black text-[#101b36]">
                          {money(booking.pricing?.total)}
                        </span>
                      </div>

                      <div className="mt-4 space-y-2 border-t border-slate-200/70 pt-3.5 text-xs text-slate-600">
                        <p className="flex items-start gap-2">
                          <MapPin size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                          <span>{booking.pickupLocation} → {booking.dropLocation}</span>
                        </p>
                        {booking.pickupAt && (
                          <p className="flex items-start gap-2">
                            <CalendarDays size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>
                              {new Date(booking.pickupAt).toLocaleString()} – {new Date(booking.returnAt).toLocaleString()}
                            </span>
                          </p>
                        )}
                        {isCancelled && (
                          <div className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-rose-800">
                            <p className="text-[10px] font-extrabold uppercase tracking-wide">Cancellation reason</p>
                            <p className="mt-1 whitespace-pre-line text-xs leading-5">
                              {booking.cancellationReason || "No cancellation reason was provided."}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-primary/40 hover:text-primary"
                        >
                          <Printer size={14} aria-hidden="true" />
                          Print Invoice
                        </button>
                      </div>
                      </article>
                    );
                  })}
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
                <h3 className="mt-1 text-2xl font-black text-[#101b36]">Customer Support</h3>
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
                    <h4 className="font-extrabold text-[#101b36]">Contact Support Desk</h4>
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
                    <h4 className="font-extrabold text-[#101b36]">Active Rental Offers</h4>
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
                    <h4 className="font-extrabold text-[#101b36]">Call +91 98765 43210</h4>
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
                    <h4 className="font-extrabold text-[#101b36]">Terms &amp; Conditions</h4>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Review rental guidelines, driver requirements, and deposit policies.
                    </p>
                  </div>
                </Link>
              </div>
            </section>
          )}
        </div>
      </PageContainer>
    </main>
  );
}

export default AccountPage;
