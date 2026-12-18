import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  AlertCircle,
  CarFront,
  CheckCircle2,
  CirclePlus,
  Edit2,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  List,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

const displayCategoryId = (categoryId) => {
  const match = /^CA-CB-(\d{3})-[A-F0-9]{12}$/i.exec(String(categoryId || ""));
  return match ? `CA-CB-${match[1]}` : categoryId || "N/A";
};

const Category = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [viewMode, setViewMode] = useState("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [formData, setFormData] = useState({
    catId: "",
    name: "",
    description: "",
    status: "Active",
    images: [],
  });
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);

  const refreshCategories = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await api.get("/categories");
      setCategories(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      toast.error(error.response?.data?.message || "Could not load vehicle types.");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/categories")
      .then((response) => {
        if (active) {
          setCategories(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((error) => {
        console.error("Failed to fetch categories:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load vehicle types.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, saving]);

  const query = searchQuery.trim().toLowerCase();
  const myCategories = useMemo(
    () =>
      currentUserId
        ? categories.filter(
            (category) =>
              category.created_by != null &&
              String(category.created_by) === currentUserId,
          )
        : [],
    [categories, currentUserId],
  );
  const filteredCategories = useMemo(
    () =>
      myCategories.filter((cat) => {
        const matchesSearch =
          !query ||
          String(cat.name || "").toLowerCase().includes(query) ||
          String(cat.catId || "").toLowerCase().includes(query) ||
          String(cat.description || "").toLowerCase().includes(query);
        const catStatus = cat.status || "Active";
        const matchesStatus = statusFilter === "All" || catStatus === statusFilter;
        return matchesSearch && matchesStatus;
      }),
    [myCategories, query, statusFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredCategories.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentCategories = filteredCategories.slice(startIndex, startIndex + itemsPerPage);

  const activeCount = useMemo(
    () => myCategories.filter((c) => (c.status || "Active") === "Active").length,
    [myCategories],
  );
  const inactiveCount = useMemo(
    () => myCategories.filter((c) => c.status === "Inactive").length,
    [myCategories],
  );

  const summaryCards = [
    {
      key: "All",
      label: "My Vehicle Types",
      count: myCategories.length,
      note: "Created by your account",
      icon: Layers,
      accent: "from-[#002F28] to-[#004D40]",
    },
    {
      key: "Active",
      label: "Active",
      count: activeCount,
      note: "Visible in fleet filters",
      icon: CheckCircle2,
      accent: "from-[#1AA728] to-emerald-600",
    },
    {
      key: "Inactive",
      label: "Inactive",
      count: inactiveCount,
      note: "Hidden / paused categories",
      icon: AlertCircle,
      accent: "from-rose-500 to-red-600",
    },
  ];

  const hasActiveFilters = Boolean(query) || statusFilter !== "All";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setCurrentPage(1);
  };

  const resetModalForm = () => {
    setFormData({
      catId: "",
      name: "",
      description: "",
      status: "Active",
      images: [],
    });
    setIsEditing(false);
  };

  const openAddModal = async () => {
    resetModalForm();
    setIsModalOpen(true);
    try {
      const { data } = await api.get("/categories/next-code");
      setFormData((previous) => ({ ...previous, catId: data.catId || "" }));
    } catch (error) {
      console.error("Could not preview the category code:", error);
      toast.error(error.response?.data?.message || "Could not generate a category code.");
    }
  };

  const openEditModal = (category) => {
    setFormData({
      catId: category.catId,
      name: category.name || "",
      description: category.description || "",
      status: category.status || "Active",
      images: Array.isArray(category.images)
        ? category.images
        : category.images
          ? [category.images]
          : [],
    });
    setIsEditing(true);
    setIsModalOpen(true);
  };

  const handleImageUpload = async (event) => {
    try {
      const files = Array.from(event.target.files || []);
      if (!files.length) return;

      setUploadingImages(true);
      const uploadData = new FormData();
      files.forEach((file) => uploadData.append("images", file));
      const response = await api.post("/uploads/images", uploadData);
      const imagesArray = response.data?.images;
      if (!Array.isArray(imagesArray) || !imagesArray.length) {
        throw new Error("The server did not return uploaded image paths.");
      }

      setFormData((prev) => ({
        ...prev,
        images: [...(Array.isArray(prev.images) ? prev.images : []), ...imagesArray],
      }));
      toast.success("Image added.");
      event.target.value = "";
    } catch (error) {
      console.error("Image upload failed:", error);
      toast.error(error.response?.data?.message || error.message || "Image upload failed.");
    } finally {
      setUploadingImages(false);
    }
  };

  const removeImage = (indexToRemove) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Enter a vehicle type name.");
      return;
    }
    if (isEditing && !formData.catId) {
      toast.error("Missing category ID.");
      return;
    }

    const payload = {
      ...formData,
      name: formData.name.trim(),
      description: formData.description.trim(),
      user_id: user?.user_id || formData.user_id || null,
    };

    setSaving(true);
    try {
      if (isEditing) {
        await api.put(`/categories/${encodeURIComponent(formData.catId)}`, payload);
        toast.success("Vehicle type updated.");
      } else {
        await api.post("/categories", payload);
        toast.success("Vehicle type created.");
      }
      setIsModalOpen(false);
      resetModalForm();
      await refreshCategories();
    } catch (error) {
      console.error("Failed to save category:", error);
      toast.error(error.response?.data?.message || "Failed to save vehicle type.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    if (!window.confirm(`Delete "${category.name}" (${displayCategoryId(category.catId)}) from vehicle types?`)) {
      return;
    }

    try {
      await api.delete(`/categories/${encodeURIComponent(category.catId)}`);
      setCategories((current) => current.filter((item) => item.catId !== category.catId));
      if (currentCategories.length === 1 && safePage > 1) {
        setCurrentPage(safePage - 1);
      }
      toast.success("Vehicle type deleted.");
    } catch (error) {
      console.error("Failed to delete category:", error);
      toast.error(error.response?.data?.message || "Failed to delete vehicle type.");
    }
  };

  const paginationBar = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-xs font-semibold text-slate-500">
        Showing {filteredCategories.length === 0 ? 0 : startIndex + 1} to{" "}
        {Math.min(startIndex + itemsPerPage, filteredCategories.length)} of{" "}
        {filteredCategories.length} vehicle types
      </p>
      <div className="flex items-center gap-3">
        <select
          value={itemsPerPage}
          onChange={(event) => {
            setItemsPerPage(Number(event.target.value));
            setCurrentPage(1);
          }}
          aria-label="Vehicle types per page"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
        >
          <option value={10}>10 / page</option>
          <option value={25}>25 / page</option>
          <option value={50}>50 / page</option>
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={safePage === 1}
            className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Prev
          </button>
          <span className="px-2 text-xs font-bold text-slate-700">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={safePage >= totalPages}
            className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1480px] space-y-5 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Intro Banner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Fleet Classification
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">My Vehicle Types</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage the vehicle categories created by your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshCategories()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={refreshing || loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/products/all")}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <CarFront size={14} />
            All Vehicles
          </button>
        </div>
      </div>

      {/* Summary KPI Cards: Total / Active / Inactive */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter((prev) =>
                  prev === card.key && card.key !== "All" ? "All" : card.key,
                );
                setCurrentPage(1);
              }}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:shadow-md ${
                isSelected
                  ? "border-[#004D40] ring-2 ring-[#004D40]/15"
                  : "border-[#E2E8E5]"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${card.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                <h2 className="my-0.5 text-2xl font-black leading-none text-slate-800">
                  {loading ? "—" : card.count}
                </h2>
                <p className="text-[11px] text-slate-400">{card.note}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Left: Search | Right: Status Filter + View Toggle + Add Button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <label className="relative block w-full">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search vehicle types by name, ID..."
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white focus:ring-4 focus:ring-[#004D40]/10"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter vehicle types by status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              title="Table mode"
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "table"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <List size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Card view"
              title="Card mode"
              className={`cursor-pointer rounded-lg p-2 transition ${
                viewMode === "grid"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <Grid3X3 size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void openAddModal()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-xs font-bold text-white shadow-[0_6px_14px_rgba(26,167,40,.2)] transition hover:bg-[#168F23]"
          >
            <CirclePlus size={16} />
            Add Vehicle Type
          </button>
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8E5] bg-white p-14 shadow-xs">
          <div className="mb-3 h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading Vehicle Types...
          </p>
        </div>
      ) : currentCategories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0FBF2] text-[#159323]">
            <Layers size={24} />
          </span>
          <h3 className="mt-4 text-base font-bold text-slate-800">
            {hasActiveFilters
              ? "No matching vehicle types"
              : "No vehicle types created by your account yet"}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            {hasActiveFilters
              ? "Try a different search term or reset your status filter."
              : "Only types with your user ID recorded as the creator appear here. Older types without a recorded creator are not included."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw size={14} /> Reset filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void openAddModal()}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1AA728] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#168F23]"
            >
              <CirclePlus size={15} /> Add Vehicle Type
            </button>
          )}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40] text-left">
                  <th className="w-16 px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    S.No.
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Vehicle Type
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Fleet Vehicles
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Status
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentCategories.map((cat, index) => {
                  const sNo = startIndex + index + 1;
                  const status = cat.status || "Active";
                  const imagePath = Array.isArray(cat.images) ? cat.images[0] : cat.images;

                  return (
                    <tr key={cat.catId || cat.id} className="transition-colors hover:bg-[#F8FAF9]">
                      <td className="px-5 py-4 text-xs font-bold text-slate-500">{sNo}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                            {imagePath ? (
                              <img
                                src={resolveMediaUrl(imagePath)}
                                alt={cat.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon size={18} className="text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">{cat.name}</p>
                            <p className="mt-0.5 text-[11px] font-bold text-[#004D40]">
                              {displayCategoryId(cat.catId)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                          <CarFront size={13} className="text-[#0F766E]" />
                          {Number(cat.totalProducts || 0)}{" "}
                          {Number(cat.totalProducts || 0) === 1 ? "vehicle" : "vehicles"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                            status === "Active"
                              ? "border-emerald-200 bg-[#EAF8EC] text-[#168522]"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                          >
                            <Edit2 size={13} />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCategory(cat)}
                            aria-label={`Delete ${cat.name}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 px-5 py-4">{paginationBar}</div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {currentCategories.map((cat) => {
              const status = cat.status || "Active";
              const imagePath = Array.isArray(cat.images) ? cat.images[0] : cat.images;

              return (
                <article
                  key={cat.catId || cat.id}
                  className="flex h-full flex-col rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
                >
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      {imagePath ? (
                        <img
                          src={resolveMediaUrl(imagePath)}
                          alt={cat.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon size={20} className="text-slate-400" />
                      )}
                    </div>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#004D40]">
                      {displayCategoryId(cat.catId)}
                    </span>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-sm font-bold text-slate-800">{cat.name}</h3>
                    {cat.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{cat.description}</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          status === "Active"
                            ? "border-emerald-200 bg-[#EAF8EC] text-[#168522]"
                            : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        <CarFront size={11} />
                        {Number(cat.totalProducts || 0)} vehicles
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex shrink-0 items-center gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F0FBF2] py-2 text-xs font-bold text-[#168522] transition hover:bg-[#E2F7E5]"
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(cat)}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-bold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[#E2E8E5] bg-white px-5 py-4 shadow-xs">
            {paginationBar}
          </div>
        </div>
      )}

      {/* Add / Edit Vehicle Type Modal */}
      {isModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
          >
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => !saving && setIsModalOpen(false)}
            />
            <div className="relative my-auto flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="flex shrink-0 items-start justify-between bg-gradient-to-r from-[#002F28] to-[#004D40] p-6 text-white">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#F5C45E]">
                    {formData.catId ? displayCategoryId(formData.catId) : "Auto Code"}
                  </p>
                  <h2 id="category-modal-title" className="mt-1 text-lg font-extrabold">
                    {isEditing ? "Edit Vehicle Type" : "Add New Vehicle Type"}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close modal"
                  className="cursor-pointer rounded-lg p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveCategory} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div className="space-y-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                          Category ID (Auto)
                        </label>
                        <input
                          type="text"
                          name="catId"
                          value={formData.catId ? displayCategoryId(formData.catId) : "Generated on save"}
                          readOnly
                          className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-500 outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="category-name-input"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Vehicle Type Name
                        </label>
                        <input
                          id="category-name-input"
                          required
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={(event) =>
                            setFormData((prev) => ({ ...prev, name: event.target.value }))
                          }
                          placeholder="e.g. Sedans, SUVs, Luxury"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="category-status-select"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Status
                        </label>
                        <select
                          id="category-status-select"
                          name="status"
                          value={formData.status}
                          onChange={(event) =>
                            setFormData((prev) => ({ ...prev, status: event.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="category-description-input"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Description (Optional)
                        </label>
                        <textarea
                          id="category-description-input"
                          rows={2}
                          name="description"
                          value={formData.description}
                          onChange={(event) =>
                            setFormData((prev) => ({ ...prev, description: event.target.value }))
                          }
                          placeholder="Short description for this vehicle category..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                          Category Images
                        </label>
                        {formData.images && formData.images.length > 0 ? (
                          <div className="grid grid-cols-3 gap-2">
                            {formData.images.map((imgUrl, idx) => (
                              <div
                                key={`${imgUrl}-${idx}`}
                                className="group relative h-20 w-full overflow-hidden rounded-xl border border-slate-200"
                              >
                                <img
                                  src={resolveMediaUrl(imgUrl)}
                                  alt={`Upload ${idx + 1}`}
                                  className="h-full w-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeImage(idx)}
                                  aria-label={`Remove image ${idx + 1}`}
                                  className="absolute right-1 top-1 cursor-pointer rounded bg-white/90 p-1 text-rose-600 opacity-0 shadow-sm transition group-hover:opacity-100 hover:bg-rose-50"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                            <label className="flex h-20 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 transition hover:border-[#004D40] hover:bg-emerald-50/40">
                              <CirclePlus size={16} className="mb-0.5 text-[#004D40]" />
                              <span className="text-[10px] font-bold text-slate-500">
                                {uploadingImages ? "Uploading..." : "Add More"}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={uploadingImages}
                                onChange={handleImageUpload}
                                className="hidden"
                              />
                            </label>
                          </div>
                        ) : (
                          <label className="flex min-h-[100px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-[#004D40] hover:bg-emerald-50/40">
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={uploadingImages}
                              onChange={handleImageUpload}
                              className="hidden"
                            />
                            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#004D40] shadow-xs">
                              <UploadCloud size={16} />
                            </div>
                            <p className="text-xs font-bold text-slate-700">
                              {uploadingImages ? "Uploading Images..." : "Upload Images"}
                            </p>
                            <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                              PNG, JPG, WEBP
                            </p>
                          </label>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/80 p-5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setIsModalOpen(false)}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingImages || !formData.name.trim()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : isEditing
                        ? "Update Vehicle Type"
                        : "Save Vehicle Type"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default Category;
