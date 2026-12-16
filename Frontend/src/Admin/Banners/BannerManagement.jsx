import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  FileText,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Link2,
  List,
  LoaderCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Slash,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

const BANNERS_CACHE_KEY = "admin:banners:cache";

const EMPTY_BANNER = {
  title: "",
  subtitle: "",
  description: "",
  image: "",
  mobile_image: "",
  link: "",
  type: "hero",
  active: true,
};

function readCachedBanners() {
  try {
    const cached = sessionStorage.getItem(BANNERS_CACHE_KEY);
    const parsed = cached ? JSON.parse(cached) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Could not read cached admin banners:", error);
    return [];
  }
}

function getBannerCode(banner) {
  return banner?.BannerId || `BAR${String(banner?.id || 0).padStart(3, "0")}`;
}

function BannerManagement() {
  const { user } = useAuth();
  const [cachedBanners] = useState(readCachedBanners);
  const [banners, setBanners] = useState(cachedBanners);
  const [loading, setLoading] = useState(cachedBanners.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [bannersError, setBannersError] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentBanner, setCurrentBanner] = useState(EMPTY_BANNER);
  const [isEditing, setIsEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mobileUploading, setMobileUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [previewBanner, setPreviewBanner] = useState(null);

  const refreshBanners = useCallback(async (showSpinner = true) => {
    if (showSpinner) setRefreshing(true);
    try {
      const response = await api.get("/banners/manage");
      if (!Array.isArray(response.data)) {
        throw new Error("The server returned invalid banner data.");
      }
      setBanners(response.data);
      setBannersError(false);
      return response.data;
    } catch (error) {
      setBannersError(true);
      throw error;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/banners/manage")
      .then((response) => {
        if (!Array.isArray(response.data)) {
          throw new Error("The server returned invalid banner data.");
        }
        if (active) {
          setBanners(response.data);
          setBannersError(false);
        }
      })
      .catch((error) => {
        console.error("Could not load admin banners:", error);
        if (active) setBannersError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(BANNERS_CACHE_KEY, JSON.stringify(banners));
    } catch (error) {
      console.warn("Could not cache admin banners:", error);
    }
  }, [banners]);

  useEffect(() => {
    const anyModalOpen = isModalOpen || Boolean(previewBanner);
    if (!anyModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (previewBanner) {
          setPreviewBanner(null);
        } else if (isModalOpen && !saving && !uploading && !mobileUploading) {
          setIsModalOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, mobileUploading, previewBanner, saving, uploading]);

  const handleDelete = async (banner) => {
    if (refreshing) return;
    const code = getBannerCode(banner);
    if (!window.confirm(`Delete banner "${banner.title || code}" (${code})?`)) return;
    try {
      await api.delete(`/banners/${banner.id}`);
      setBanners((current) => current.filter((item) => item.id !== banner.id));
      toast.success("Banner deleted successfully.");
    } catch (error) {
      console.error("Error deleting banner:", error);
      toast.error(error.response?.data?.message || "Failed to delete banner.");
    }
  };

  const handleToggleStatus = async (banner) => {
    if (togglingId === banner.id) return;
    setTogglingId(banner.id);
    try {
      const nextActive = !banner.active;
      await api.put(`/banners/${banner.id}`, {
        title: banner.title || "",
        subtitle: banner.subtitle || "",
        description: banner.description || "",
        image: banner.image || "",
        mobile_image: banner.mobile_image || "",
        link: banner.link || "",
        type: banner.type || "hero",
        active: nextActive,
        user_id: user?.user_id || banner.user_id || null,
      });
      setBanners((prev) =>
        prev.map((item) => (item.id === banner.id ? { ...item, active: nextActive } : item)),
      );
      toast.success(`Banner ${nextActive ? "published" : "moved to draft"}.`);
    } catch (error) {
      console.error("Failed to toggle banner status:", error);
      toast.error(error.response?.data?.message || "Could not update banner status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleOpenModal = (banner = EMPTY_BANNER) => {
    if (refreshing) return;
    setCurrentBanner({
      ...EMPTY_BANNER,
      ...banner,
      active: banner.active !== false,
    });
    setIsEditing(Boolean(banner?.id));
    setIsModalOpen(true);
  };

  const handleImageUpload = async (event, isMobile = false) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image too large! Max 5MB.");
      return;
    }

    if (isMobile) setMobileUploading(true);
    else setUploading(true);

    try {
      const formData = new FormData();
      formData.append("type", currentBanner.type || "hero");
      formData.append("image", file);
      const response = await api.post("/banners/upload", formData);
      const imageUrl = response.data?.url;
      if (typeof imageUrl !== "string") {
        throw new Error("The server did not return an image URL.");
      }
      if (isMobile) {
        setCurrentBanner((prev) => ({ ...prev, mobile_image: imageUrl }));
      } else {
        setCurrentBanner((prev) => ({ ...prev, image: imageUrl }));
      }
      toast.success(`${isMobile ? "Mobile" : "Desktop"} image ready!`);
    } catch (error) {
      console.error("Error uploading banner image:", error);
      toast.error(error.response?.data?.message || error.message || "Image upload failed.");
    } finally {
      if (isMobile) setMobileUploading(false);
      else setUploading(false);
    }
  };

  const handleSubmit = async (event, shouldContinue = false) => {
    event.preventDefault();
    if (refreshing || saving) return;
    if (!currentBanner.title.trim() || !currentBanner.image) {
      toast.error("Add a banner title and upload a desktop image.");
      return;
    }

    setSaving(true);
    try {
      const bannerPayload = {
        ...currentBanner,
        title: currentBanner.title.trim(),
        subtitle: (currentBanner.subtitle || "").trim(),
        description: (currentBanner.description || "").trim(),
        link: (currentBanner.link || "").trim(),
        user_id: user?.user_id || currentBanner.user_id || null,
      };
      if (isEditing) {
        await api.put(`/banners/${currentBanner.id}`, bannerPayload);
        toast.success("Banner updated successfully.");
      } else {
        await api.post("/banners", bannerPayload);
        toast.success("Banner added successfully.");
      }
      await refreshBanners(false);

      if (shouldContinue && !isEditing) {
        setCurrentBanner({
          ...EMPTY_BANNER,
          type: currentBanner.type,
        });
        toast.success("Ready for next banner!");
      } else {
        setIsModalOpen(false);
      }
    } catch (error) {
      console.error("Error saving banner:", error);
      toast.error(error.response?.data?.message || "Failed to save banner.");
    } finally {
      setSaving(false);
    }
  };

  const filteredBanners = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return banners.filter((banner) => {
      const code = getBannerCode(banner).toLowerCase();
      const matchesSearch =
        !needle ||
        (banner.title || "").toLowerCase().includes(needle) ||
        (banner.subtitle || "").toLowerCase().includes(needle) ||
        (banner.link || "").toLowerCase().includes(needle) ||
        code.includes(needle);
      const matchesType = typeFilter === "all" || banner.type === typeFilter;
      const matchesActive =
        activeFilter === "all" || (activeFilter === "active" ? banner.active : !banner.active);
      return matchesSearch && matchesType && matchesActive;
    });
  }, [activeFilter, banners, searchTerm, typeFilter]);

  const totalBanners = banners.length;
  const heroBanners = banners.filter((banner) => banner.type === "hero").length;
  const offerBanners = banners.filter((banner) => banner.type === "offer").length;
  const publishedBanners = banners.filter((banner) => banner.active).length;

  const totalPages = Math.max(1, Math.ceil(filteredBanners.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedBanners = filteredBanners.slice(startIndex, startIndex + itemsPerPage);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) || typeFilter !== "all" || activeFilter !== "all";

  const resetFilters = () => {
    setSearchTerm("");
    setTypeFilter("all");
    setActiveFilter("all");
    setCurrentPage(1);
  };

  const summaryCards = [
    {
      key: "total",
      label: "Total Banners",
      count: totalBanners,
      note: "All creative assets",
      icon: ImageIcon,
      accent: "from-[#002F28] to-[#004D40]",
      selected: typeFilter === "all" && activeFilter === "all",
      onClick: () => {
        setTypeFilter("all");
        setActiveFilter("all");
        setCurrentPage(1);
      },
    },
    {
      key: "hero",
      label: "Hero Section",
      count: heroBanners,
      note: "Main homepage sliders",
      icon: Layers,
      accent: "from-[#D4A017] to-[#B45309]",
      selected: typeFilter === "hero",
      onClick: () => {
        setTypeFilter((prev) => (prev === "hero" ? "all" : "hero"));
        setCurrentPage(1);
      },
    },
    {
      key: "offer",
      label: "Offer Banners",
      count: offerBanners,
      note: "Promotional highlights",
      icon: Sparkles,
      accent: "from-teal-600 to-emerald-700",
      selected: typeFilter === "offer",
      onClick: () => {
        setTypeFilter((prev) => (prev === "offer" ? "all" : "offer"));
        setCurrentPage(1);
      },
    },
    {
      key: "published",
      label: "Published Live",
      count: publishedBanners,
      note: `${totalBanners - publishedBanners} saved as draft`,
      icon: Check,
      accent: "from-emerald-600 to-teal-700",
      selected: activeFilter === "active",
      onClick: () => {
        setActiveFilter((prev) => (prev === "active" ? "all" : "active"));
        setCurrentPage(1);
      },
    },
  ];

  const paginationBar = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-xs font-semibold text-slate-500">
        Showing {filteredBanners.length === 0 ? 0 : startIndex + 1} to{" "}
        {Math.min(startIndex + itemsPerPage, filteredBanners.length)} of {filteredBanners.length}{" "}
        banner{filteredBanners.length === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-3">
        <select
          value={itemsPerPage}
          onChange={(event) => {
            setItemsPerPage(Number(event.target.value));
            setCurrentPage(1);
          }}
          aria-label="Banners per page"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40]"
        >
          <option value={10}>10 / page</option>
          <option value={25}>25 / page</option>
          <option value={50}>50 / page</option>
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={safePage <= 1}
            aria-label="Previous page"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span className="px-2 text-xs font-bold text-slate-700">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            disabled={safePage >= totalPages}
            aria-label="Next page"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1480px] space-y-5 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Dark-Emerald Intro Banner Header */}
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Storefront Marketing
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Banners & Promotions</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Manage desktop and mobile hero banners, promotional offers, and destination links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshBanners(true)}
            disabled={loading || refreshing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing || loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal()}
            disabled={refreshing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E] disabled:opacity-60"
          >
            <Plus size={15} />
            New Promotion
          </button>
        </div>
      </header>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Banner summary">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:shadow-md ${
                card.selected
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
                  {loading && banners.length === 0 ? "—" : card.count.toLocaleString("en-IN")}
                </h2>
                <p className="text-[11px] text-slate-400">{card.note}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter Toolbar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <label className="relative block w-full">
            <span className="sr-only">Search banners</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search banner ID, title, subtitle, link..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white focus:ring-4 focus:ring-[#004D40]/10"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <select
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter banners by section type"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="all">All Types</option>
            <option value="hero">Hero Section</option>
            <option value="offer">Offers Section</option>
          </select>

          <select
            value={activeFilter}
            onChange={(event) => {
              setActiveFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter banners by visibility status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="all">All Status</option>
            <option value="active">Published</option>
            <option value="inactive">Draft</option>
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
              aria-label="Table mode"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "table"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List size={14} /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-label="Card mode"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "card"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Grid3X3 size={14} /> Cards
            </button>
          </div>
        </div>
      </section>

      {bannersError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertCircle size={16} />
            Banner data could not be refreshed.{" "}
            {banners.length > 0 ? "Showing the saved banner data." : "Try refreshing the page."}
          </span>
          <button
            type="button"
            onClick={() => void refreshBanners(true)}
            className="cursor-pointer rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Content */}
      {loading && banners.length === 0 ? (
        <div
          role="status"
          className="flex min-h-64 items-center justify-center gap-2 rounded-2xl border border-[#E2E8E5] bg-white p-12 text-sm font-semibold text-slate-500 shadow-xs"
        >
          <LoaderCircle size={18} className="animate-spin text-[#004D40]" />
          Loading banners…
        </div>
      ) : paginatedBanners.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center shadow-xs">
          <ImageIcon size={36} className="mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-800">No banners found</p>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? "Adjust your search or filters to see matching banners."
              : "Upload a hero or promotional offer banner to get started."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#002F28]"
            >
              <RotateCcw size={13} /> Clear filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleOpenModal()}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] transition hover:bg-[#F5C45E]"
            >
              <Plus size={14} /> New Promotion
            </button>
          )}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-[0_12px_28px_rgba(16,24,40,.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#00594A] text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#F5C45E]">
                  <th className="px-5 py-4">Banner ID</th>
                  <th className="px-4 py-4">Visual Assets</th>
                  <th className="px-4 py-4">Promotion Details</th>
                  <th className="px-4 py-4">Section</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginatedBanners.map((banner) => (
                  <tr key={banner.id} className="transition hover:bg-[#F8FAF9]">
                    <td className="px-5 py-4">
                      <p className="font-mono text-xs font-extrabold text-[#004D40]">
                        {getBannerCode(banner)}
                      </p>
                      {banner.created_at && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(banner.created_at).toLocaleDateString()}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPreviewBanner(banner)}
                          title="Preview desktop banner"
                          className="group relative h-12 w-24 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-xs"
                        >
                          {banner.image ? (
                            <img
                              src={resolveMediaUrl(banner.image)}
                              alt={banner.title || "Desktop banner"}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                              <ImageIcon size={16} />
                            </div>
                          )}
                          <span className="absolute right-1 top-1 rounded bg-white/95 px-1 text-[8px] font-black text-slate-700">
                            D
                          </span>
                        </button>
                        {banner.mobile_image && (
                          <button
                            type="button"
                            onClick={() => setPreviewBanner(banner)}
                            title="Preview mobile banner"
                            className="relative h-12 w-8 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-slate-100 shadow-xs"
                          >
                            <img
                              src={resolveMediaUrl(banner.mobile_image)}
                              alt={`${banner.title || "Banner"} mobile`}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute right-0.5 top-0.5 rounded bg-white/95 px-1 text-[8px] font-black text-slate-700">
                              M
                            </span>
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="max-w-xs px-4 py-4">
                      <p className="truncate font-bold text-slate-900">
                        {banner.title || "Untitled Banner"}
                      </p>
                      {banner.subtitle && (
                        <p className="mt-0.5 truncate text-xs text-slate-500">{banner.subtitle}</p>
                      )}
                      {banner.link && (
                        <p className="mt-0.5 truncate font-mono text-[11px] text-[#0F766E]">
                          {banner.link}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                          banner.type === "hero"
                            ? "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20"
                            : "bg-teal-50 text-teal-800 ring-1 ring-teal-600/20"
                        }`}
                      >
                        {banner.type === "hero" ? "Hero Section" : "Offer Banner"}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(banner)}
                        disabled={togglingId === banner.id}
                        title="Toggle Published / Draft"
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                          banner.active
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 ring-1 ring-slate-300/60 hover:bg-slate-200"
                        }`}
                      >
                        {togglingId === banner.id ? (
                          <LoaderCircle size={12} className="animate-spin" />
                        ) : banner.active ? (
                          <Check size={12} />
                        ) : (
                          <Slash size={12} />
                        )}
                        {banner.active ? "Published" : "Draft"}
                      </button>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewBanner(banner)}
                          title="Preview creative"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Eye size={13} /> Preview
                        </button>
                        <button
                          type="button"
                          disabled={refreshing}
                          onClick={() => handleOpenModal(banner)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#004D40] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#002F28] disabled:opacity-50"
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={refreshing}
                          onClick={() => void handleDelete(banner)}
                          aria-label={`Delete ${banner.title || getBannerCode(banner)}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">{paginationBar}</div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {paginatedBanners.map((banner) => (
              <article
                key={banner.id}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-slate-100">
                  {banner.image ? (
                    <img
                      src={resolveMediaUrl(banner.image)}
                      alt={banner.title || "Banner"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-300">
                      <ImageIcon size={36} aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/45 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 font-mono text-[10px] font-black text-[#004D40] shadow-xs">
                    {getBannerCode(banner)}
                  </span>
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase shadow-xs ${
                      banner.type === "hero"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-teal-100 text-teal-900"
                    }`}
                  >
                    {banner.type || "banner"}
                  </span>
                  {banner.mobile_image && (
                    <div className="absolute bottom-3 right-3 h-14 w-10 overflow-hidden rounded-md border-2 border-white bg-white shadow-md">
                      <img
                        src={resolveMediaUrl(banner.mobile_image)}
                        alt={`${banner.title || "Banner"} mobile preview`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-slate-950/75 py-0.5 text-center text-[8px] font-bold uppercase tracking-wide text-white">
                        Mobile
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex-1">
                    <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-900">
                      {banner.title || "Untitled Banner"}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {banner.subtitle || "No subtitle"}
                    </p>
                    {banner.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {banner.description}
                      </p>
                    )}
                    {banner.link && (
                      <p className="mt-2 truncate font-mono text-[11px] text-[#0F766E]">
                        {banner.link}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(banner)}
                      disabled={togglingId === banner.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        banner.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          banner.active ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      {banner.active ? "Published" : "Draft"}
                    </button>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {banner.mobile_image ? "Desktop + Mobile" : "Desktop Only"}
                    </span>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewBanner(banner)}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Eye size={13} className="inline" />
                    </button>
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => handleOpenModal(banner)}
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#004D40] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#002F28] disabled:opacity-50"
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={refreshing}
                      onClick={() => void handleDelete(banner)}
                      aria-label={`Delete ${banner.title || getBannerCode(banner)}`}
                      className="cursor-pointer rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E2E8E5] bg-white px-5 py-3.5 shadow-xs">
            {paginationBar}
          </div>
        </div>
      )}

      {/* Banner Creative Preview Modal (Portal) */}
      {previewBanner &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPreviewBanner(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="preview-banner-heading"
              className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            >
              <header className="flex items-center justify-between gap-4 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-4 text-white">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F5C45E]">
                    {getBannerCode(previewBanner)} ·{" "}
                    {previewBanner.type === "hero" ? "Hero Section" : "Offer Banner"}
                  </p>
                  <h2 id="preview-banner-heading" className="mt-0.5 truncate text-lg font-black">
                    {previewBanner.title || "Banner Preview"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBanner(null)}
                  aria-label="Close banner preview"
                  className="cursor-pointer rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={20} />
                </button>
              </header>

              <div className="space-y-5 p-6">
                <div className="grid gap-5 md:grid-cols-3">
                  <div className={previewBanner.mobile_image ? "md:col-span-2" : "md:col-span-3"}>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Desktop Creative
                    </p>
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      <img
                        src={resolveMediaUrl(previewBanner.image)}
                        alt={previewBanner.title || "Desktop banner"}
                        className="max-h-[420px] w-full object-contain"
                      />
                    </div>
                  </div>
                  {previewBanner.mobile_image && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                        Mobile Creative
                      </p>
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                        <img
                          src={resolveMediaUrl(previewBanner.mobile_image)}
                          alt={previewBanner.title || "Mobile banner"}
                          className="max-h-[420px] w-full object-contain"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs sm:grid-cols-3">
                  <div>
                    <span className="font-bold text-slate-400">Subtitle</span>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {previewBanner.subtitle || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">Destination Link</span>
                    <p className="mt-0.5 truncate font-mono font-semibold text-[#0F766E]">
                      {previewBanner.link || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400">Visibility</span>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {previewBanner.active ? "Published Live" : "Saved as Draft"}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>,
          document.body,
        )}

      {/* Add / Edit Banner Modal (Portal) */}
      {isModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (
                event.target === event.currentTarget &&
                !saving &&
                !uploading &&
                !mobileUploading
              ) {
                setIsModalOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="banner-modal-heading"
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            >
              <header className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-5 text-white">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F5C45E]">
                    Banner Studio
                  </p>
                  <h2 id="banner-modal-heading" className="mt-1 text-xl font-black">
                    {isEditing ? "Edit Promotional Banner" : "New Promotional Banner"}
                  </h2>
                  <p className="mt-0.5 text-xs text-emerald-100/85">
                    Upload desktop and mobile creatives and configure storefront placement.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    !saving && !uploading && !mobileUploading && setIsModalOpen(false)
                  }
                  aria-label="Close banner modal"
                  className="cursor-pointer rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={20} />
                </button>
              </header>

              <form onSubmit={(event) => void handleSubmit(event, false)} className="space-y-6 p-6">
                {/* Visual Assets */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-bold text-slate-700">
                    Media Assets (JPG, PNG, WEBP · Max 5MB)
                  </span>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Desktop Visual */}
                    <div className="group relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-4 text-center transition hover:border-[#004D40]/40">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => void handleImageUpload(event, false)}
                        disabled={uploading}
                        className="absolute inset-0 z-10 cursor-pointer opacity-0"
                      />
                      {currentBanner.image ? (
                        <div className="absolute inset-0">
                          <img
                            src={resolveMediaUrl(currentBanner.image)}
                            alt="Desktop preview"
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white opacity-0 transition group-hover:opacity-100">
                            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800">
                              <UploadCloud size={14} /> Replace Desktop
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <UploadCloud size={24} className="text-slate-300" />
                          <p className="text-xs font-bold text-slate-700">
                            Upload Desktop Banner <span className="text-rose-500">*</span>
                          </p>
                          <p className="text-[11px] text-slate-400">Recommended 16:9 widescreen</p>
                        </div>
                      )}
                      {uploading && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80">
                          <LoaderCircle size={22} className="animate-spin text-[#004D40]" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-slate-700 shadow-xs">
                        Desktop
                      </span>
                    </div>

                    {/* Mobile Visual */}
                    <div className="space-y-1.5">
                      <div className="group relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-4 text-center transition hover:border-[#004D40]/40">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(event) => void handleImageUpload(event, true)}
                          disabled={mobileUploading}
                          className="absolute inset-0 z-10 cursor-pointer opacity-0"
                        />
                        {currentBanner.mobile_image ? (
                          <div className="absolute inset-0">
                            <img
                              src={resolveMediaUrl(currentBanner.mobile_image)}
                              alt="Mobile preview"
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white opacity-0 transition group-hover:opacity-100">
                              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800">
                                <UploadCloud size={14} /> Replace Mobile
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                            <UploadCloud size={24} className="text-slate-300" />
                            <p className="text-xs font-bold text-slate-700">
                              Upload Mobile Banner (Optional)
                            </p>
                            <p className="text-[11px] text-slate-400">Portrait / compact crop</p>
                          </div>
                        )}
                        {mobileUploading && (
                          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80">
                            <LoaderCircle size={22} className="animate-spin text-[#004D40]" />
                          </div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-slate-700 shadow-xs">
                          Mobile
                        </span>
                      </div>
                      {currentBanner.mobile_image && (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentBanner((prev) => ({ ...prev, mobile_image: "" }))
                          }
                          className="cursor-pointer text-xs font-bold text-rose-600 hover:underline"
                        >
                          Remove mobile image
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Text Fields */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Headline <span className="text-rose-500">*</span>
                    <input
                      type="text"
                      required
                      maxLength={191}
                      placeholder="e.g. Weekend SUV Escapes — 20% Off"
                      value={currentBanner.title}
                      onChange={(event) =>
                        setCurrentBanner((prev) => ({ ...prev, title: event.target.value }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Subtitle
                    <input
                      type="text"
                      maxLength={255}
                      placeholder="e.g. Self-drive & chauffeur options available"
                      value={currentBanner.subtitle}
                      onChange={(event) =>
                        setCurrentBanner((prev) => ({ ...prev, subtitle: event.target.value }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                  </label>
                </div>

                <label className="block text-xs font-bold text-slate-700">
                  Description
                  <div className="relative mt-1.5">
                    <FileText size={15} className="absolute left-3.5 top-3 text-slate-400" />
                    <textarea
                      rows={3}
                      maxLength={5000}
                      placeholder="Describe the promotion, eligible fleet, or offer highlights..."
                      value={currentBanner.description}
                      onChange={(event) =>
                        setCurrentBanner((prev) => ({ ...prev, description: event.target.value }))
                      }
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Action Destination Link
                  <div className="relative mt-1.5">
                    <Link2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="e.g. /cars or /booking or https://..."
                      value={currentBanner.link}
                      onChange={(event) =>
                        setCurrentBanner((prev) => ({ ...prev, link: event.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <span className="mt-1 block text-[11px] font-normal text-slate-400">
                    Use a site route like <code className="font-mono">/cars</code> or{" "}
                    <code className="font-mono">/booking</code>, or an HTTP(S) URL.
                  </span>
                </label>

                {/* Placement & Visibility */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-slate-700">Target Section</span>
                    <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCurrentBanner((prev) => ({ ...prev, type: "hero" }))
                        }
                        className={`cursor-pointer rounded-xl py-2.5 text-xs font-extrabold transition ${
                          currentBanner.type === "hero"
                            ? "bg-[#004D40] text-white shadow-xs"
                            : "text-slate-600 hover:text-[#004D40]"
                        }`}
                      >
                        Hero Section
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCurrentBanner((prev) => ({ ...prev, type: "offer" }))
                        }
                        className={`cursor-pointer rounded-xl py-2.5 text-xs font-extrabold transition ${
                          currentBanner.type === "offer"
                            ? "bg-[#004D40] text-white shadow-xs"
                            : "text-slate-600 hover:text-[#004D40]"
                        }`}
                      >
                        Offers Section
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-slate-700">Visibility</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentBanner((prev) => ({ ...prev, active: !prev.active }))
                      }
                      className={`flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-extrabold transition ${
                        currentBanner.active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-50 text-slate-500"
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          currentBanner.active ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      {currentBanner.active ? "Published on Website" : "Held as Draft"}
                    </button>
                  </div>
                </div>

                {/* Submit Buttons */}
                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    disabled={saving || uploading || mobileUploading}
                    className="cursor-pointer rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  {!isEditing && (
                    <button
                      type="button"
                      disabled={saving || uploading || mobileUploading || !currentBanner.image}
                      onClick={(event) => void handleSubmit(event, true)}
                      className="cursor-pointer rounded-xl border border-[#004D40]/25 bg-emerald-50 px-5 py-2.5 text-xs font-extrabold text-[#004D40] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Save & Add Another
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving || uploading || mobileUploading || !currentBanner.image}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#002F28] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving && <LoaderCircle size={15} className="animate-spin" />}
                    {saving
                      ? "Saving…"
                      : isEditing
                        ? "Save Changes"
                        : "Save & Publish"}
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default BannerManagement;
