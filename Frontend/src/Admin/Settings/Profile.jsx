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
} from "lucide-react";
import api from "../../api";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

function Profile() {
  const { user, login } = useContext(AuthContext);

  const [profile, setProfile] = useState({
    username: user?.username || "",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role || "admin",
    status: user?.status || "active",
    created_at: user?.created_at || "",
    profile_image: user?.profile_image || "",
  });

  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [editForm, setEditForm] = useState({
    username: user?.username || "",
    phone: user?.phone || "",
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
        });
        setEditForm({
          username: data.username || "",
          phone: data.phone || "",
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
        phone: editForm.phone.trim(),
      });
      const token = localStorage.getItem("token");
      login({ ...user, ...data }, token);
      setProfile((prev) => ({
        ...prev,
        username: data.username || prev.username,
        phone: data.phone || "",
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
                  setEditForm({ username: profile.username, phone: profile.phone });
                  setEditOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28]"
              >
                <Edit2 size={14} />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setPwdOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4A017]/50 bg-amber-50/70 px-4 py-2.5 text-xs font-extrabold text-[#002F28] transition hover:bg-amber-100"
              >
                <KeyRound size={14} className="text-[#D4A017]" />
                Change Password
              </button>
            </div>
          </div>

          {/* Account Info Grid */}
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
        </div>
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
      {pwdOpen &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleChangePassword}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-[#002F28] px-6 py-4 text-white">
                <h3 className="flex items-center gap-2 text-base font-extrabold">
                  <LockKeyhole size={16} className="text-[#F5C45E]" />
                  Change Password
                </h3>
                <button
                  type="button"
                  onClick={() => setPwdOpen(false)}
                  className="rounded-lg p-1 text-white/80 hover:bg-white/15"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 p-6">
                <div>
                  <label
                    htmlFor="pwd-current"
                    className="mb-1.5 block text-xs font-bold text-slate-600"
                  >
                    Current Password *
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-current"
                      required
                      type={showPwd.current ? "text" : "password"}
                      value={pwdForm.currentPassword}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))
                      }
                      placeholder="Enter your current password"
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#004D40]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((p) => ({ ...p, current: !p.current }))}
                      aria-label={showPwd.current ? "Hide current password" : "Show current password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#004D40]"
                    >
                      {showPwd.current ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pwd-new"
                    className="mb-1.5 block text-xs font-bold text-slate-600"
                  >
                    New Password (min 8 chars) *
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-new"
                      required
                      minLength={8}
                      type={showPwd.next ? "text" : "password"}
                      value={pwdForm.newPassword}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, newPassword: e.target.value }))
                      }
                      placeholder="Enter new password (min 8 characters)"
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#004D40]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((p) => ({ ...p, next: !p.next }))}
                      aria-label={showPwd.next ? "Hide new password" : "Show new password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#004D40]"
                    >
                      {showPwd.next ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pwd-confirm"
                    className="mb-1.5 block text-xs font-bold text-slate-600"
                  >
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-confirm"
                      required
                      minLength={8}
                      type={showPwd.confirm ? "text" : "password"}
                      value={pwdForm.confirmPassword}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))
                      }
                      placeholder="Re-enter your new password"
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 pr-11 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#004D40]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((p) => ({ ...p, confirm: !p.confirm }))}
                      aria-label={showPwd.confirm ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#004D40]"
                    >
                      {showPwd.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPwdOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={changingPwd}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {changingPwd ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default Profile;
