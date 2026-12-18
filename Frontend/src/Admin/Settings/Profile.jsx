import { useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  BadgeCheck,
  Calendar,
  Camera,
  Check,
  Edit2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  X,
  Building2,
  Bell,
  Activity,
  LogOut,
  CreditCard,
} from "lucide-react";
import api from "../../api";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

function Profile() {
  const { user, login, logout } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState("personal");
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [notificationPreferences, setNotificationPreferences] = useState({
    email: true,
    orders: true,
  });
  const [savingPreferences, setSavingPreferences] = useState(false);

  const [profile, setProfile] = useState({
    username: user?.username || "",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role || "admin",
    status: user?.status || "active",
    created_at: user?.created_at || "",
    profile_image: user?.profile_image || "",
    address: user?.address || "",
  });

  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [editForm, setEditForm] = useState({
    username: user?.username || "",
    email: user?.email || "",
    phone: user?.phone || "",
    address: user?.address || "",
  });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPwd, setShowPwd] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  useEffect(() => {
    let active = true;
    api.get("/users/me")
      .then(({ data }) => {
        if (!active || !data) return;
        setProfile({
          username: data.username || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "admin",
          status: data.status || "active",
          created_at: data.created_at || "",
          profile_image: data.profile_image || "",
          address: data.address || "",
        });
        setEditForm({
          username: data.username || "",
          email: data.email || "",
          phone: data.phone || "",
          address: data.address || "",
        });
        setNotificationPreferences({
          email: data.notification_preferences?.email !== false,
          orders: data.notification_preferences?.orders !== false,
        });
      })
      .catch((error) => {
        console.error("Failed to load admin profile:", error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/admin/subscription/status")
      .then(({ data }) => {
        if (active) setSubscriptionStatus(data);
      })
      .catch((error) => {
        console.error("Failed to load subscription status:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveNotificationPreferences = async (nextPreferences) => {
    setSavingPreferences(true);
    try {
      await api.put("/users/me/notifications", nextPreferences);
      setNotificationPreferences(nextPreferences);
      toast.success("Notification preferences updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update notification preferences.");
    } finally {
      setSavingPreferences(false);
    }
  };

  const tabs = [
    { id: "personal", label: "Personal Information", icon: UserRound },
    { id: "shop", label: "Shop Information", icon: Building2 },
    { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
    { id: "password", label: "Change Password", icon: LockKeyhole },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "actions", label: "Account Actions", icon: LogOut },
  ];

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Profile image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    const payload = new FormData();
    payload.append("image", file);
    setUploadingImage(true);
    try {
      const { data } = await api.post("/uploads/profile-image", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const updatedUser = data?.user || {};
      const token = localStorage.getItem("token");
      login({ ...user, ...updatedUser }, token);
      setProfile((prev) => ({
        ...prev,
        profile_image: updatedUser.profile_image || data?.url || prev.profile_image,
      }));
      toast.success("Profile photo updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to upload profile photo.");
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (editForm.username.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put("/users/me", {
        username: editForm.username.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
      });
      const token = localStorage.getItem("token");
      login({ ...user, ...data }, token);
      setProfile((prev) => ({
        ...prev,
        username: data.username || prev.username,
        email: data.email || prev.email,
        phone: data.phone || "",
        address: data.address || "",
      }));
      toast.success("Profile updated successfully.");
      setEditOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (!pwdForm.currentPassword) {
      toast.error("Enter your current password.");
      return;
    }
    if (pwdForm.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setChangingPwd(true);
    try {
      await api.put("/users/me/password", {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      toast.success("Password updated successfully.");
      setPwdOpen(false);
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update password.");
    } finally {
      setChangingPwd(false);
    }
  };

  const initials = (profile.username || "Admin")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Active Account";

  if (loading) {
    return (
      <div className="flex min-h-[380px] flex-col items-center justify-center gap-3">
        <LoaderCircle size={32} className="animate-spin text-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading profile...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Top Emerald Profile Banner */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_12px_36px_rgba(0,47,40,0.06)]">
        <div className="h-32 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-5 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Administrator Account
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">My Profile &amp; Security</h1>
        </div>

        <div className="px-6 pb-8 sm:px-8">
          <div className="-mt-12 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
            <div className="flex items-end gap-5">
              <label
                className={`group relative flex h-28 w-28 shrink-0 overflow-hidden rounded-3xl border-4 border-white bg-[#002F28] shadow-lg ${
                  uploadingImage ? "cursor-wait" : "cursor-pointer"
                }`}
              >
                {profile.profile_image ? (
                  <img
                    src={resolveMediaUrl(profile.profile_image)}
                    alt={profile.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-3xl font-black text-[#F5C45E]">
                    {initials}
                  </span>
                )}
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera size={18} />
                  <span className="text-[10px] font-bold">
                    {uploadingImage ? "Uploading..." : "Change"}
                  </span>
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="sr-only"
                />
              </label>

              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
                    {profile.username || "Administrator"}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#004D40] ring-1 ring-emerald-200">
                    <BadgeCheck size={13} className="text-[#0F766E]" />
                    {String(profile.role || "admin").toUpperCase()}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-500">{profile.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditForm({
                    username: profile.username,
                    email: profile.email,
                    phone: profile.phone,
                    address: profile.address,
                  });
                  setEditOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28]"
              >
                <Edit2 size={14} />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("password")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4A017]/50 bg-amber-50/70 px-4 py-2.5 text-xs font-extrabold text-[#002F28] transition hover:bg-amber-100"
              >
                <KeyRound size={14} className="text-[#D4A017]" />
                Change Password
              </button>
            </div>
          </div>

          {/* Account Info Grid */}
          {activeTab === "personal" && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#004D40] shadow-xs">
                <UserRound size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Display Name
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-800">
                  {profile.username || "—"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#004D40] shadow-xs">
                <Mail size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Email Address
                </p>
                <p className="mt-0.5 truncate text-sm font-bold text-slate-800">
                  {profile.email || "—"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#004D40] shadow-xs">
                <Phone size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Mobile Number
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-800">
                  {profile.phone || "Not added"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F766E] shadow-xs">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Account Status
                </p>
                <p className="mt-0.5 text-sm font-bold capitalize text-emerald-700">
                  {profile.status || "Active"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#D4A017] shadow-xs">
                <Calendar size={18} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Member Since
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-800">{memberSince}</p>
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

      <div className="hide-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                activeTab === tab.id
                  ? "bg-[#004D40] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_12px_36px_rgba(0,47,40,0.05)]">
        {activeTab === "personal" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Personal Information</h2>
            <p className="mt-1 text-sm text-slate-500">Update your personal login and contact details.</p>
            <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ["Full Name", "username", "text"],
                ["Email Address", "email", "email"],
                ["Mobile Number", "phone", "tel"],
                ["Address", "address", "text"],
              ].map(([label, field, type]) => (
                <label key={field} className={field === "address" ? "sm:col-span-2" : ""}>
                  <span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span>
                  {field === "address" ? (
                    <textarea
                      value={editForm[field] || ""}
                      onChange={(event) => setEditForm((current) => ({ ...current, [field]: event.target.value }))}
                      rows={3}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  ) : (
                    <input
                      type={type}
                      value={editForm[field] || ""}
                      onChange={(event) => setEditForm((current) => ({ ...current, [field]: event.target.value }))}
                      required={field !== "address"}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  )}
                </label>
              ))}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-slate-600">Role</span>
                <input value={String(profile.role || "admin").toUpperCase()} readOnly className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-600" />
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-bold text-slate-600">Username</span>
                <input value={profile.username || ""} readOnly className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-600" />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60">
                  <Check size={14} /> {saving ? "Saving..." : "Save Personal Information"}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === "shop" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Shop Information</h2>
            <p className="mt-1 text-sm text-slate-500">Agency details linked to your logged-in account.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ["Agency Name", subscriptionStatus?.agency?.shop_name || user?.shop_name || "Not linked"],
                ["Agency Code", subscriptionStatus?.agency?.shop_code || "Not available"],
                ["Owner Name", subscriptionStatus?.agency?.owner_name || profile.username || "—"],
                ["Mobile", subscriptionStatus?.agency?.mobile || profile.phone || "—"],
                ["Email", subscriptionStatus?.agency?.email || profile.email || "—"],
                ["Status", subscriptionStatus?.agency?.status || "—"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "subscriptions" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Subscriptions</h2>
            {subscriptionStatus?.subscription ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  ["Plan", subscriptionStatus.subscription.plan_name],
                  ["Status", subscriptionStatus.subscription.subscription_status],
                  ["Payment", subscriptionStatus.subscription.payment_status],
                  ["Start Date", subscriptionStatus.subscription.start_date || "—"],
                  ["End Date", subscriptionStatus.subscription.end_date || "Lifetime"],
                  ["Days Remaining", subscriptionStatus.subscription.days_remaining ?? "—"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
                {subscriptionStatus?.hasAgency ? "No active subscription record is linked." : "No agency is linked to this account."}
              </p>
            )}
          </div>
        )}

        {activeTab === "password" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Change Password</h2>
            <p className="mt-1 text-sm text-slate-500">Update your account password securely.</p>
            <form onSubmit={handleChangePassword} className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
              {[
                ["current", "Current Password", "currentPassword"],
                ["next", "New Password", "newPassword"],
                ["confirm", "Confirm New Password", "confirmPassword"],
              ].map(([visibilityKey, label, field]) => (
                <label key={field} className={field === "currentPassword" ? "sm:col-span-2" : ""}>
                  <span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span>
                  <div className="relative">
                    <input
                      type={showPwd[visibilityKey] ? "text" : "password"}
                      required
                      minLength={field === "currentPassword" ? undefined : 8}
                      value={pwdForm[field]}
                      onChange={(event) => setPwdForm((current) => ({ ...current, [field]: event.target.value }))}
                      autoComplete={field === "currentPassword" ? "current-password" : "new-password"}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pr-11 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((current) => ({ ...current, [visibilityKey]: !current[visibilityKey] }))}
                      aria-label={showPwd[visibilityKey] ? `Hide ${label}` : `Show ${label}`}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#004D40]"
                    >
                      {showPwd[visibilityKey] ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
              ))}
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={changingPwd}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  <LockKeyhole size={14} /> {changingPwd ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === "notifications" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Notifications</h2>
            <div className="mt-5 space-y-3">
              {[
                ["email", "Email notifications"],
                ["orders", "Booking/order notifications"],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
                  <span className="text-sm font-bold text-slate-700">{label}</span>
                  <input
                    type="checkbox"
                    checked={notificationPreferences[key]}
                    disabled={savingPreferences}
                    onChange={(event) => {
                      const next = { ...notificationPreferences, [key]: event.target.checked };
                      void saveNotificationPreferences(next);
                    }}
                    className="h-5 w-5 accent-[#004D40]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {activeTab === "activity" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Activity Log</h2>
            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
                <p className="text-sm font-bold text-slate-800">Account profile loaded</p>
                <p className="mt-1 text-xs text-slate-500">Member since {memberSince}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F8FAF9] p-4">
                <p className="text-sm font-bold text-slate-800">Current login</p>
                <p className="mt-1 text-xs text-slate-500">{profile.email || "—"}</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "actions" && (
          <div>
            <h2 className="text-lg font-black text-slate-900">Account Actions</h2>
            <p className="mt-1 text-sm text-slate-500">Sign out of the current account session.</p>
            <button
              type="button"
              onClick={() => logout()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-700"
            >
              <LogOut size={15} /> Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editOpen &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSaveProfile}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#004D40] px-6 py-4 text-white">
                <h3 className="text-base font-extrabold">Edit Profile</h3>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/15"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 p-6">
                <div>
                  <label
                    htmlFor="edit-profile-username"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Full Name / Username *
                  </label>
                  <input
                    id="edit-profile-username"
                    required
                    type="text"
                    value={editForm.username}
                    onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#002F28] disabled:opacity-60"
                  >
                    <Check size={14} />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Change Password Modal */}
    </div>
  );
}

export default Profile;
