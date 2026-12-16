import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  BadgeCheck,
  Calendar,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  EyeOff,
  Grid3X3,
  List,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  UsersRound,
  UserX,
  X,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

const emptyForm = {
  username: "",
  email: "",
  phone: "",
  role: "customer",
  status: "active",
  password: "",
};

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase() === "admin" ? "admin" : "customer";

const normalizeStatus = (status) =>
  String(status || "").trim().toLowerCase() === "inactive" ? "inactive" : "active";

const formatDate = (value) => {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const isSelfUser = (target, currentUser) => {
  if (!target || !currentUser) return false;
  if (currentUser.id && target.id && Number(target.id) === Number(currentUser.id)) return true;
  if (currentUser.user_id && target.user_id && target.user_id === currentUser.user_id) return true;
  return false;
};

const getInitials = (name) => {
  const parts = String(name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.[0] || "U").toUpperCase();
};

function UserAvatar({ user }) {
  const [failedSrc, setFailedSrc] = useState("");
  const avatarSrc = user?.profile_image ? resolveMediaUrl(user.profile_image) : "";
  const imgError = Boolean(avatarSrc && failedSrc === avatarSrc);

  if (avatarSrc && !imgError) {
    return (
      <img
        src={avatarSrc}
        alt={user.username || "User"}
        onError={() => setFailedSrc(avatarSrc)}
        className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
      />
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xs font-extrabold text-[#004D40] ring-1 ring-emerald-200/70">
      {getInitials(user?.username || user?.name)}
    </div>
  );
}

function Users({ initialTab = "All" }) {
  const { user: currentUser, updateUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialTab);
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [updatingId, setUpdatingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const formatUserRecord = useCallback(
    (u) => ({
      ...u,
      role: normalizeRole(u.role),
      status: normalizeStatus(u.status),
      booking_count: Number(u.booking_count || 0),
    }),
    [],
  );

  const loadUsers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const { data } = await api.get("/auth/users");
      setUsers(Array.isArray(data) ? data.map(formatUserRecord) : []);
    } catch (error) {
      console.error("Failed to fetch users:", error);
      const message = error.response?.data?.message || "Could not load users.";
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [formatUserRecord]);

  useEffect(() => {
    let active = true;
    api
      .get("/auth/users")
      .then(({ data }) => {
        if (!active) return;
        setLoadError("");
        setUsers(Array.isArray(data) ? data.map(formatUserRecord) : []);
      })
      .catch((error) => {
        console.error("Failed to fetch users:", error);
        if (!active) return;
        const message = error.response?.data?.message || "Could not load users.";
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [formatUserRecord]);

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
      } else if (modalOpen && !saving) {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting, modalOpen, saving]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData(emptyForm);
    setFormError("");
    setShowPassword(false);
    setModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      username: user.username || "",
      email: user.email || "",
      phone: user.phone || "",
      role: normalizeRole(user.role),
      status: normalizeStatus(user.status),
      password: "",
    });
    setFormError("");
    setShowPassword(false);
    setModalOpen(true);
  };

  const syncSelfIfNeeded = (updated) => {
    if (!updated || !isSelfUser(updated, currentUser)) return;
    updateUser({ ...currentUser, ...updated });
  };

  const handleSaveUser = async (event) => {
    event.preventDefault();
    setFormError("");

    const trimmedName = formData.username.trim();
    const trimmedEmail = formData.email.trim().toLowerCase();
    const trimmedPhone = formData.phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setFormError("Full name must be between 2 and 120 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 191) {
      setFormError("Enter a valid email address.");
      return;
    }
    if (
      trimmedPhone &&
      (!/^[+\d\s()-]{6,24}$/.test(trimmedPhone) || trimmedPhone.replace(/\D/g, "").length < 7)
    ) {
      setFormError("Enter a valid mobile number (at least 7 digits).");
      return;
    }
    if (!editingUser && (formData.password.length < 8 || formData.password.length > 72)) {
      setFormError("Password must be between 8 and 72 characters.");
      return;
    }
    if (editingUser && formData.password && (formData.password.length < 8 || formData.password.length > 72)) {
      setFormError("New password must be between 8 and 72 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          username: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          role: formData.role,
          status: formData.status,
        };
        if (formData.password) {
          payload.password = formData.password;
        }
        const { data: updated } = await api.put(`/auth/users/${editingUser.id}`, payload);
        syncSelfIfNeeded(updated);
        toast.success("User updated successfully.");
      } else {
        await api.post("/auth/users", {
          username: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          password: formData.password,
          role: formData.role,
          status: formData.status,
        });
        toast.success("User created successfully.");
      }
      setModalOpen(false);
      await loadUsers({ silent: true });
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to save user.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (user, overrides) => {
    if (updatingId === user.id) return;
    if (isSelfUser(user, currentUser)) {
      toast.error("You cannot change your own role or deactivate your own account here.");
      return;
    }

    setUpdatingId(user.id);
    try {
      const { data: updated } = await api.put(`/auth/users/${user.id}`, {
        username: user.username,
        email: user.email,
        phone: user.phone || "",
        role: overrides.role ?? normalizeRole(user.role),
        status: overrides.status ?? normalizeStatus(user.status),
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === user.id
            ? {
                ...item,
                ...updated,
                role: normalizeRole(updated?.role ?? overrides.role ?? item.role),
                status: normalizeStatus(updated?.status ?? overrides.status ?? item.status),
              }
            : item,
        ),
      );
      toast.success("Account updated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update user.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/auth/users/${deleteTarget.id}`);
      toast.success("User deleted.");
      setDeleteTarget(null);
      await loadUsers({ silent: true });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete user.");
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const matched = users.filter((u) => {
      const normalizedStatus = normalizeStatus(u.status);
      const normalizedRole = normalizeRole(u.role);

      if (statusFilter === "Active" && normalizedStatus !== "active") return false;
      if (statusFilter === "Inactive" && normalizedStatus !== "inactive") return false;
      if (roleFilter !== "all" && normalizedRole !== roleFilter) return false;

      if (!query) return true;
      return [u.username, u.email, u.phone, u.customer_code, normalizedRole, normalizedStatus, u.user_id, `#${u.id}`]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(query));
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
      }
      if (sortBy === "name") {
        return String(a.username || "").localeCompare(String(b.username || ""));
      }
      if (sortBy === "bookings") {
        return (b.booking_count || 0) - (a.booking_count || 0);
      }
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }, [roleFilter, searchTerm, sortBy, statusFilter, users]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentItems = filteredUsers.slice(startIndex, startIndex + itemsPerPage);
  const showingFrom = filteredUsers.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + currentItems.length, filteredUsers.length);

  const hasActiveFilters =
    statusFilter !== "All" || roleFilter !== "all" || searchTerm.trim() !== "" || sortBy !== "newest";

  const clearFilters = () => {
    setStatusFilter("All");
    setRoleFilter("all");
    setSearchTerm("");
    setSortBy("newest");
    setCurrentPage(1);
  };

  const summary = useMemo(
    () => [
      {
        id: "total",
        label: "Total Accounts",
        count: users.length,
        icon: UsersRound,
        bg: "bg-[#004D40] text-white",
        active: statusFilter === "All" && roleFilter === "all",
        onClick: () => {
          setStatusFilter("All");
          setRoleFilter("all");
          setCurrentPage(1);
        },
      },
      {
        id: "active",
        label: "Active Users",
        count: users.filter((u) => normalizeStatus(u.status) === "active").length,
        icon: BadgeCheck,
        bg: "bg-[#1AA728] text-white",
        active: statusFilter === "Active",
        onClick: () => {
          setStatusFilter((prev) => (prev === "Active" ? "All" : "Active"));
          setCurrentPage(1);
        },
      },
      {
        id: "customers",
        label: "Customers / Riders",
        count: users.filter((u) => normalizeRole(u.role) === "customer").length,
        icon: ShieldCheck,
        bg: "bg-[#0F766E] text-white",
        active: roleFilter === "customer",
        onClick: () => {
          setRoleFilter((prev) => (prev === "customer" ? "all" : "customer"));
          setCurrentPage(1);
        },
      },
      {
        id: "inactive",
        label: "Inactive Accounts",
        count: users.filter((u) => normalizeStatus(u.status) === "inactive").length,
        icon: UserX,
        bg: "bg-rose-600 text-white",
        active: statusFilter === "Inactive",
        onClick: () => {
          setStatusFilter((prev) => (prev === "Inactive" ? "All" : "Inactive"));
          setCurrentPage(1);
        },
      },
    ],
    [roleFilter, statusFilter, users],
  );

  const editingSelf = editingUser ? isSelfUser(editingUser, currentUser) : false;

  return (
    <div className="space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Account Directory
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Riders &amp; Customers
          </h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage registered customer and administrator accounts, roles, and access status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <UserPlus size={15} />
            Add User
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${
                card.active
                  ? "border-[#004D40] ring-2 ring-[#004D40]/15"
                  : "border-[#E2E8E5]"
              }`}
            >
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.bg}`}>
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-500">{card.label}</p>
                <p className="text-2xl font-black text-slate-800">
                  {loading ? "—" : card.count}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, email, phone, or ID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm font-medium outline-none transition focus:border-[#004D40] focus:bg-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {["All", "Active", "Inactive"].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setCurrentPage(1);
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === tab
                    ? "bg-[#004D40] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="all">All Roles</option>
            <option value="customer">Customer / Rider</option>
            <option value="admin">Administrator</option>
          </select>

          <select
            aria-label="Sort users"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name (A–Z)</option>
            <option value="bookings">Most bookings</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 self-end rounded-xl border border-slate-200 bg-slate-50 p-1 xl:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            aria-label="Table view"
            title="Table view"
            className={`cursor-pointer rounded-lg p-2 transition ${
              viewMode === "table" ? "bg-[#004D40] text-white" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <List size={16} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("card")}
            aria-label="Card view"
            title="Card view"
            className={`cursor-pointer rounded-lg p-2 transition ${
              viewMode === "card" ? "bg-[#004D40] text-white" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Grid3X3 size={16} />
          </button>
        </div>
      </div>

      {/* Error State Banner */}
      {loadError && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">Unable to load accounts</p>
              <p className="text-xs text-rose-700">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 self-start rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 sm:self-auto"
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      )}

      {/* Table / Card View */}
      {viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    User
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Contact
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Trips
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Role
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Status
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Joined
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-slate-200" />
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-32 rounded bg-slate-200" />
                            <div className="h-2.5 w-16 rounded bg-slate-100" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          <div className="h-3 w-40 rounded bg-slate-200" />
                          <div className="h-2.5 w-24 rounded bg-slate-100" />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-6 w-16 rounded-full bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-7 w-24 rounded-lg bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-7 w-22 rounded-lg bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-3 w-20 rounded bg-slate-100" />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="ml-auto h-8 w-16 rounded-lg bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : currentItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#004D40]">
                          <UsersRound size={22} />
                        </span>
                        <p className="mt-3 text-sm font-bold text-slate-700">
                          {loadError ? "Accounts could not be loaded" : "No accounts found"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {hasActiveFilters
                            ? "Try adjusting your search or clearing active filters."
                            : "Create a customer or administrator account to get started."}
                        </p>
                        <div className="mt-4 flex gap-2">
                          {hasActiveFilters ? (
                            <button
                              type="button"
                              onClick={clearFilters}
                              className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              Clear filters
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={openCreateModal}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white hover:bg-[#002F28]"
                            >
                              <UserPlus size={14} />
                              Add User
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  currentItems.map((u) => {
                    const self = isSelfUser(u, currentUser);
                    const rowBusy = updatingId === u.id;
                    return (
                      <tr key={u.id} className="transition-colors hover:bg-[#F8FAF9]">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <UserAvatar user={u} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-sm font-bold text-slate-800">
                                  {u.username || "Unnamed"}
                                </p>
                                {self && (
                                  <span className="rounded-full bg-[#004D40]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#004D40]">
                                    You
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-slate-400">#{u.id}</p>
                              {u.customer_code && <p className="text-[11px] font-bold text-[#0F766E]">{u.customer_code}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="flex max-w-[240px] items-center gap-1.5 truncate font-semibold text-slate-700">
                            <Mail size={12} className="shrink-0 text-[#0F766E]" />
                            <span className="truncate">{u.email}</span>
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-slate-500">
                            <Phone size={12} className="shrink-0 text-slate-400" />
                            <span>{u.phone || "—"}</span>
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                            <CarFront size={12} className="text-[#0F766E]" />
                            {u.booking_count || 0}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <select
                            aria-label={`Role for ${u.username}`}
                            value={normalizeRole(u.role)}
                            disabled={self || rowBusy}
                            title={
                              self
                                ? "You cannot change your own administrator role"
                                : "Change account role"
                            }
                            onChange={(e) => void handleQuickUpdate(u, { role: e.target.value })}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <option value="customer">Customer</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-4">
                          <select
                            aria-label={`Status for ${u.username}`}
                            value={normalizeStatus(u.status)}
                            disabled={self || rowBusy}
                            title={
                              self
                                ? "You cannot deactivate your own active account"
                                : "Change account status"
                            }
                            onChange={(e) => void handleQuickUpdate(u, { status: e.target.value })}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                              normalizeStatus(u.status) === "inactive"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-emerald-200 bg-emerald-50 text-[#004D40]"
                            }`}
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-xs font-semibold text-slate-500">
                          {formatDate(u.created_at)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              aria-label={`Edit ${u.username}`}
                              className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-[#004D40] hover:bg-emerald-50/40 hover:text-[#004D40]"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              disabled={self}
                              onClick={() => setDeleteTarget(u)}
                              aria-label={`Delete ${u.username}`}
                              title={
                                self
                                  ? "You cannot delete your own signed-in account"
                                  : `Delete ${u.username}`
                              }
                              className="cursor-pointer rounded-lg border border-slate-200 p-2 text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-48 animate-pulse rounded-2xl border border-[#E2E8E5] bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-slate-200" />
                <div className="space-y-1.5">
                  <div className="h-4 w-28 rounded bg-slate-200" />
                  <div className="h-3 w-40 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-5 space-y-2">
                <div className="h-3 w-32 rounded bg-slate-100" />
                <div className="h-3 w-24 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : currentItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#004D40]">
            <UsersRound size={22} />
          </span>
          <p className="mt-3 text-sm font-bold text-slate-700">
            {loadError ? "Accounts could not be loaded" : "No accounts found"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasActiveFilters
              ? "Try adjusting your search or clearing active filters."
              : "Create a customer or administrator account to get started."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white hover:bg-[#002F28]"
              >
                <UserPlus size={14} />
                Add User
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {currentItems.map((u) => {
            const self = isSelfUser(u, currentUser);
            const rowBusy = updatingId === u.id;
            const roleValue = normalizeRole(u.role);
            const statusValue = normalizeStatus(u.status);
            return (
              <article
                key={u.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={u} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-base font-extrabold text-slate-800">
                            {u.username || "Unnamed"}
                          </h3>
                          {self && (
                            <span className="shrink-0 rounded-full bg-[#004D40]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#004D40]">
                              You
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                        {u.customer_code && <p className="mt-0.5 truncate text-xs font-bold text-[#0F766E]">{u.customer_code}</p>}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                      #{u.id}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <Phone size={13} className="text-slate-400" />
                      <span>{u.phone || "—"}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-slate-400" />
                      <span>Joined {formatDate(u.created_at)}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CarFront size={13} className="text-[#0F766E]" />
                      <span>
                        {u.booking_count || 0}{" "}
                        {(u.booking_count || 0) === 1 ? "booking" : "bookings"}
                      </span>
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <select
                      aria-label={`Role for ${u.username}`}
                      value={roleValue}
                      disabled={self || rowBusy}
                      onChange={(e) => void handleQuickUpdate(u, { role: e.target.value })}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                    <select
                      aria-label={`Status for ${u.username}`}
                      value={statusValue}
                      disabled={self || rowBusy}
                      onChange={(e) => void handleQuickUpdate(u, { status: e.target.value })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                        statusValue === "inactive"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-emerald-200 bg-emerald-50 text-[#004D40]"
                      }`}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-emerald-50/40"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={self}
                    onClick={() => setDeleteTarget(u)}
                    className="cursor-pointer rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Unified Pagination Bar */}
      {!loading && !loadError && filteredUsers.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white px-5 py-3.5 text-xs shadow-xs sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-600">
              Showing {showingFrom}–{showingTo} of {filteredUsers.length} accounts
            </span>
            <select
              aria-label="Rows per page"
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40]"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-2">
            <span className="font-semibold text-slate-500">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) {
                setModalOpen(false);
              }
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-modal-heading"
              onSubmit={handleSaveUser}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-4 text-white">
                <h2 id="user-modal-heading" className="truncate pr-3 text-base font-extrabold">
                  {editingUser ? `Edit ${editingUser.username}` : "Add New User"}
                </h2>
                <button
                  type="button"
                  disabled={saving}
                  aria-label="Close modal"
                  onClick={() => setModalOpen(false)}
                  className="cursor-pointer rounded-lg p-1 text-white/80 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-4 p-6">
                {formError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Full Name *</label>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={formData.username}
                    onChange={(e) => setFormData((p) => ({ ...p, username: e.target.value }))}
                    placeholder="e.g. Karthik Raja"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    maxLength={191}
                    value={formData.email}
                    onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    placeholder="user@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={formData.phone}
                    onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    {editingUser ? "New Password (optional)" : "Password (min 8 chars) *"}
                  </label>
                  <div className="relative">
                    <input
                      required={!editingUser}
                      type={showPassword ? "text" : "password"}
                      maxLength={72}
                      value={formData.password}
                      onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                      placeholder={
                        editingUser ? "Leave blank to keep current password" : "Minimum 8 characters"
                      }
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-10 text-sm font-semibold outline-none focus:border-[#004D40]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Role</label>
                    <select
                      disabled={editingSelf}
                      value={formData.role}
                      onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-70"
                    >
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Status</label>
                    <select
                      disabled={editingSelf}
                      value={formData.status}
                      onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-70"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                {editingSelf && (
                  <p className="text-[11px] font-medium text-slate-500">
                    Role and status are locked for your own signed-in administrator account.
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                    className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="cursor-pointer rounded-xl bg-[#004D40] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : editingUser ? "Save Changes" : "Create User"}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !deleting) {
                setDeleteTarget(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-user-heading"
              className="w-full max-w-sm overflow-hidden rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <AlertTriangle size={20} />
                </span>
                <div className="min-w-0">
                  <h2 id="delete-user-heading" className="text-base font-extrabold text-slate-900">
                    Delete user account?
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    This will permanently remove{" "}
                    <span className="font-bold text-slate-800">{deleteTarget.username}</span> (
                    <span className="break-all">{deleteTarget.email}</span>). This action cannot be
                    undone.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleting ? "Deleting..." : "Delete Account"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default Users;
