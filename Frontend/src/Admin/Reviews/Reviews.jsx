import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flag,
  Grid3X3,
  List,
  LoaderCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import api from "../../api";

const STATUS_STYLES = {
  Published: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20",
  Flagged: "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20",
};

function getVehicleLabel(vehicle) {
  if (!vehicle) return "";
  return (
    vehicle.name ||
    [vehicle.brand, vehicle.model, vehicle.variant].filter(Boolean).join(" ")
  );
}

function getReviewCode(item) {
  return item?.ReviewId || `REV${String(item?.id || 0).padStart(3, "0")}`;
}

function Reviews() {
  const { setReviewsCache } = useAdmin();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, totalPages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);
  const [status, setStatus] = useState("All");
  const [rating, setRating] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [savingReply, setSavingReply] = useState(false);

  const [addReviewOpen, setAddReviewOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState("manual");
  const [eligibleBookings, setEligibleBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loadingEligibleBookings, setLoadingEligibleBookings] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [newReview, setNewReview] = useState({
    booking_id: "",
    customer_name: "",
    customer_email: "",
    customer_location: "",
    vehicle_name: "",
    rating: 5,
    status: "Published",
    title: "",
    content: "",
  });

  const fetchReviews = useCallback(
    async (requestedPage, showSpinner = false) => {
      if (showSpinner) setRefreshing(true);
      setLoading(true);
      try {
        const params = { page: requestedPage, limit: itemsPerPage };
        if (status !== "All") params.status = status;
        if (rating) params.rating = rating;
        if (search.trim()) params.search = search.trim();
        const { data } = await api.get("/reviews/admin/all", { params });
        setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
        setStats(data?.stats || null);
        setPagination(
          data?.pagination || {
            page: requestedPage,
            limit: itemsPerPage,
            totalPages: 0,
            total: 0,
          },
        );
        setPage(requestedPage);
      } catch (error) {
        console.error("Could not load reviews for moderation:", error);
        toast.error(error.response?.data?.message || "Failed to load reviews.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [itemsPerPage, rating, search, status],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchReviews(1);
    }, search ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [fetchReviews, search]);

  useEffect(() => {
    const modalOpen = addReviewOpen || Boolean(replyTarget);
    if (!modalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (replyTarget && !savingReply) {
          setReplyTarget(null);
        } else if (addReviewOpen && !submittingReview) {
          setAddReviewOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [addReviewOpen, replyTarget, savingReply, submittingReview]);

  const updateStatus = async (id, nextStatus) => {
    try {
      await api.put(`/reviews/admin/${id}/status`, { status: nextStatus });
      toast.success(`Review ${nextStatus.toLowerCase()}.`);
      setReviewsCache({});
      await fetchReviews(page);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update review status.");
    }
  };

  const deleteReview = async (item) => {
    const code = getReviewCode(item);
    if (!window.confirm(`Delete review ${code} by "${item.user_name}"? This cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/reviews/admin/${item.id}`);
      toast.success("Review deleted.");
      setReviewsCache({});
      const nextPage = reviews.length === 1 && page > 1 ? page - 1 : page;
      await fetchReviews(nextPage);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete the review.");
    }
  };

  const openReplyModal = (item) => {
    setReplyTarget(item);
    setReplyText(item.admin_reply || "");
  };

  const saveReply = async (event) => {
    event.preventDefault();
    if (!replyTarget) return;
    if (!replyText.trim()) {
      toast.error("Write a reply before saving.");
      return;
    }

    setSavingReply(true);
    try {
      await api.put(`/reviews/admin/${replyTarget.id}/reply`, {
        admin_reply: replyText.trim(),
      });
      toast.success("Official reply saved.");
      setReplyTarget(null);
      setReplyText("");
      setReviewsCache({});
      await fetchReviews(page);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save your reply.");
    } finally {
      setSavingReply(false);
    }
  };

  const openAddReview = async () => {
    setAddReviewOpen(true);
    setLoadingEligibleBookings(true);
    try {
      const [bookingsRes, vehiclesRes] = await Promise.allSettled([
        api.get("/reviews/admin/eligible-bookings"),
        api.get("/vehicles/public"),
      ]);

      const loadedBookings =
        bookingsRes.status === "fulfilled" && Array.isArray(bookingsRes.value.data)
          ? bookingsRes.value.data
          : [];
      const loadedVehicles =
        vehiclesRes.status === "fulfilled" && Array.isArray(vehiclesRes.value.data)
          ? vehiclesRes.value.data
          : [];

      const firstVehicle = getVehicleLabel(loadedVehicles[0]);

      setEligibleBookings(loadedBookings);
      setVehicles(loadedVehicles);
      setReviewMode(loadedBookings.length > 0 ? "booking" : "manual");
      setNewReview({
        booking_id: loadedBookings[0]?.booking_id || "",
        customer_name: "",
        customer_email: "",
        customer_location: "",
        vehicle_name: firstVehicle,
        rating: 5,
        status: "Published",
        title: "",
        content: "",
      });
    } catch (error) {
      console.error("Could not initialize add review modal:", error);
      setReviewMode("manual");
    } finally {
      setLoadingEligibleBookings(false);
    }
  };

  const submitNewReview = async (event) => {
    event.preventDefault();
    if (reviewMode === "booking" && !newReview.booking_id) {
      toast.error("Choose a booking or switch to Direct Customer Review.");
      return;
    }
    if (reviewMode === "manual") {
      if (newReview.customer_name.trim().length < 2) {
        toast.error("Enter the customer name (at least 2 characters).");
        return;
      }
      if (!newReview.vehicle_name.trim()) {
        toast.error("Select or enter the vehicle name.");
        return;
      }
    }

    setSubmittingReview(true);
    try {
      const payload =
        reviewMode === "booking"
          ? {
              booking_id: newReview.booking_id,
              rating: newReview.rating,
              status: newReview.status,
              title: newReview.title.trim(),
              content: newReview.content.trim(),
            }
          : {
              customer_name: newReview.customer_name.trim(),
              customer_email: newReview.customer_email.trim(),
              customer_location: newReview.customer_location.trim(),
              vehicle_name: newReview.vehicle_name.trim(),
              rating: newReview.rating,
              status: newReview.status,
              title: newReview.title.trim(),
              content: newReview.content.trim(),
            };

      await api.post("/reviews/admin", payload);
      toast.success("Customer review added successfully.");
      setAddReviewOpen(false);
      setReviewsCache({});
      const hasFilters = status !== "All" || Boolean(rating) || Boolean(search.trim());
      setStatus("All");
      setRating("");
      setSearch("");
      if (!hasFilters) await fetchReviews(1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not add the review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const hasActiveFilters = status !== "All" || Boolean(rating) || Boolean(search.trim());

  const resetFilters = () => {
    setStatus("All");
    setRating("");
    setSearch("");
    setPage(1);
  };

  const totalItems = Number(pagination.total) || 0;
  const totalPages = Math.max(1, Number(pagination.totalPages) || 1);
  const startItem = totalItems === 0 ? 0 : (page - 1) * itemsPerPage + 1;
  const endItem = Math.min(page * itemsPerPage, totalItems);

  const summaryCards = [
    {
      key: "All",
      label: "Total Reviews",
      value: stats?.total_reviews ?? 0,
      note: "All customer feedback",
      icon: MessageSquare,
      accent: "from-[#002F28] to-[#004D40]",
      clickable: true,
    },
    {
      key: "rating",
      label: "Average Rating",
      value: Number(stats?.average_rating || 0).toFixed(1),
      note: "Out of 5.0 stars",
      icon: Star,
      accent: "from-[#D4A017] to-[#B45309]",
      clickable: false,
    },
    {
      key: "Published",
      label: "Published",
      value: stats?.published_count ?? 0,
      note: "Live on customer site",
      icon: CheckCircle2,
      accent: "from-emerald-600 to-teal-700",
      clickable: true,
    },
    {
      key: "Pending",
      label: "Pending Review",
      value: stats?.pending_count ?? 0,
      note: `${stats?.flagged_count ?? 0} flagged for review`,
      icon: Clock3,
      accent: "from-amber-500 to-orange-600",
      clickable: true,
    },
  ];

  const paginationBar = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-xs font-semibold text-slate-500">
        Showing {startItem} to {endItem} of {totalItems} review{totalItems === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-3">
        <select
          value={itemsPerPage}
          onChange={(event) => {
            setItemsPerPage(Number(event.target.value));
            setPage(1);
          }}
          aria-label="Reviews per page"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-[#004D40]"
        >
          <option value={12}>12 / page</option>
          <option value={24}>24 / page</option>
          <option value={50}>50 / page</option>
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void fetchReviews(page - 1)}
            disabled={page <= 1 || loading}
            aria-label="Previous page"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span className="px-2 text-xs font-bold text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => void fetchReviews(page + 1)}
            disabled={page >= totalPages || loading}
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
      {/* Dark-Emerald Page Intro Banner */}
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Customer Experience
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Ride Reviews</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Moderate verified booking feedback, publish testimonials, and reply to riders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchReviews(page, true)}
            disabled={loading || refreshing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing || loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openAddReview}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Plus size={15} />
            Add Review
          </button>
        </div>
      </header>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Review summary">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isSelected = card.clickable && status === card.key;
          const CardTag = card.clickable ? "button" : "div";
          return (
            <CardTag
              key={card.key}
              {...(card.clickable
                ? {
                    type: "button",
                    onClick: () => {
                      setStatus((prev) =>
                        prev === card.key && card.key !== "All" ? "All" : card.key,
                      );
                      setPage(1);
                    },
                  }
                : {})}
              className={`flex items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition ${
                card.clickable ? "cursor-pointer hover:shadow-md" : ""
              } ${
                isSelected
                  ? "border-[#004D40] ring-2 ring-[#004D40]/15"
                  : "border-[#E2E8E5]"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${card.accent} text-white shadow-md`}
              >
                <Icon size={20} className={card.key === "rating" ? "fill-white/90" : ""} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                <h2 className="my-0.5 text-2xl font-black leading-none text-slate-800">
                  {loading && !stats ? "—" : card.value}
                </h2>
                <p className="text-[11px] text-slate-400">{card.note}</p>
              </div>
            </CardTag>
          );
        })}
      </section>

      {/* Filter & View Toolbar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,.035)] lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <label className="relative block w-full">
            <span className="sr-only">Search reviews</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search review ID, rider, vehicle, booking…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white focus:ring-4 focus:ring-[#004D40]/10"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter review status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="All">All Statuses</option>
            <option value="Published">Published</option>
            <option value="Pending">Pending</option>
            <option value="Flagged">Flagged</option>
          </select>

          <select
            value={rating}
            onChange={(event) => {
              setRating(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by rating"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#004D40]"
          >
            <option value="">All Ratings</option>
            {[5, 4, 3, 2, 1].map((item) => (
              <option key={item} value={item}>
                {item} Star{item === 1 ? "" : "s"}
              </option>
            ))}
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

      {/* Main Content */}
      {loading ? (
        <div
          role="status"
          className="flex min-h-64 items-center justify-center gap-2 rounded-2xl border border-[#E2E8E5] bg-white p-12 text-sm font-semibold text-slate-500 shadow-xs"
        >
          <LoaderCircle size={18} className="animate-spin text-[#004D40]" />
          Loading customer reviews…
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center shadow-xs">
          <MessageSquare size={34} className="mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-800">No reviews found</p>
          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? "Try clearing your search or filters to see more reviews."
              : "Add a customer review or wait for completed booking feedback."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#002F28]"
            >
              <RotateCcw size={13} /> Clear filters
            </button>
          )}
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-[0_12px_28px_rgba(16,24,40,.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#00594A] text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#F5C45E]">
                  <th className="px-5 py-4">Review ID</th>
                  <th className="px-4 py-4">Customer</th>
                  <th className="px-4 py-4">Vehicle & Booking</th>
                  <th className="px-4 py-4">Rating & Feedback</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reviews.map((item) => (
                  <tr key={item.id} className="transition hover:bg-[#F8FAF9]">
                    <td className="px-5 py-4 align-top">
                      <p className="font-mono text-xs font-extrabold text-[#004D40]">
                        {getReviewCode(item)}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="font-bold text-slate-900">{item.user_name}</p>
                      {item.user_email && (
                        <p className="mt-0.5 text-xs text-slate-500">{item.user_email}</p>
                      )}
                      {item.user_location && (
                        <p className="mt-0.5 text-[11px] text-slate-400">{item.user_location}</p>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="font-bold text-slate-800">{item.product_name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <BadgeCheck size={13} />
                          {item.verified_booking ? "Verified" : "Direct"}
                        </span>
                        {(item.booking_code || item.booking_id) && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            {item.booking_code || item.booking_id}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="max-w-md px-4 py-4 align-top">
                      <div className="flex items-center gap-0.5" aria-label={`${item.rating} stars`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={14}
                            className={
                              star <= item.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-200"
                            }
                          />
                        ))}
                        <span className="ml-1.5 text-xs font-bold text-slate-700">
                          {item.rating}.0
                        </span>
                      </div>
                      <p className="mt-1.5 font-bold text-slate-900">{item.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {item.content}
                      </p>
                      {item.admin_reply && (
                        <div className="mt-2 rounded-lg bg-emerald-50/80 px-2.5 py-1.5 text-[11px] text-emerald-900">
                          <span className="font-bold">Official reply: </span>
                          {item.admin_reply}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-4 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          STATUS_STYLES[item.status] ||
                          "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="px-5 py-4 align-top">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {item.status !== "Published" && (
                          <button
                            type="button"
                            onClick={() => void updateStatus(item.id, "Published")}
                            title="Publish review"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <Check size={13} /> Publish
                          </button>
                        )}
                        {item.status !== "Flagged" && (
                          <button
                            type="button"
                            onClick={() => void updateStatus(item.id, "Flagged")}
                            title="Flag review"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                          >
                            <Flag size={13} /> Flag
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReplyModal(item)}
                          className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                        >
                          {item.admin_reply ? "Edit Reply" : "Reply"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteReview(item)}
                          aria-label={`Delete review by ${item.user_name}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                        >
                          <Trash2 size={13} />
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
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {reviews.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{item.user_name}</p>
                    {item.user_email && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{item.user_email}</p>
                    )}
                    <p className="mt-1 font-mono text-[11px] font-extrabold text-[#004D40]">
                      {getReviewCode(item)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      STATUS_STYLES[item.status] ||
                      "bg-slate-50 text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-0.5" aria-label={`${item.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={15}
                      className={
                        star <= item.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"
                      }
                    />
                  ))}
                  <span className="ml-1 text-xs font-bold text-slate-600">{item.rating}.0</span>
                </div>

                <h2 className="mt-3 font-extrabold text-slate-900">{item.title}</h2>
                <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                  {item.content}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="truncate font-semibold text-[#004D40]">{item.product_name}</span>
                  <span className="inline-flex items-center gap-1">
                    <BadgeCheck size={14} className="text-emerald-700" />
                    {item.verified_booking ? "Verified booking" : "Direct review"}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {item.booking_code || item.booking_id
                    ? `${item.booking_code || item.booking_id} · `
                    : ""}
                  {new Date(item.created_at).toLocaleDateString()}
                </p>

                {item.admin_reply && (
                  <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-900">
                    <strong>Official reply:</strong> {item.admin_reply}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {item.status !== "Published" && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(item.id, "Published")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <Check size={14} /> Publish
                    </button>
                  )}
                  {item.status !== "Flagged" && (
                    <button
                      type="button"
                      onClick={() => void updateStatus(item.id, "Flagged")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                    >
                      <Flag size={14} /> Flag
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openReplyModal(item)}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {item.admin_reply ? "Edit Reply" : "Reply"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteReview(item)}
                    aria-label={`Delete review by ${item.user_name}`}
                    className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E2E8E5] bg-white px-5 py-3.5 shadow-xs">
            {paginationBar}
          </div>
        </div>
      )}

      {/* Official Reply Modal (Portal) */}
      {replyTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !savingReply) {
                setReplyTarget(null);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="reply-modal-heading"
              className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <header className="flex items-start justify-between gap-4 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-5 text-white">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F5C45E]">
                    Official Response · {getReviewCode(replyTarget)}
                  </p>
                  <h2 id="reply-modal-heading" className="mt-1 text-lg font-black">
                    Reply to {replyTarget.user_name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => !savingReply && setReplyTarget(null)}
                  aria-label="Close reply modal"
                  className="cursor-pointer rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={18} />
                </button>
              </header>

              <form onSubmit={saveReply} className="space-y-4 p-6">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-600">
                  <p className="font-bold text-slate-800">{replyTarget.title}</p>
                  <p className="mt-1 leading-relaxed">{replyTarget.content}</p>
                </div>

                <label className="block text-xs font-bold text-slate-700">
                  Official Reply <span className="text-rose-500">*</span>
                  <textarea
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    maxLength={1000}
                    rows={4}
                    required
                    placeholder="Thank the customer or address their feedback…"
                    className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                  />
                  <span className="mt-1 block text-right text-[11px] font-normal text-slate-400">
                    {replyText.length}/1000
                  </span>
                </label>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    disabled={savingReply}
                    className="cursor-pointer rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReply}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#002F28] disabled:opacity-60"
                  >
                    {savingReply ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    Save Reply
                  </button>
                </div>
              </form>
            </section>
          </div>,
          document.body,
        )}

      {/* Add Customer Review Modal (Portal) */}
      {addReviewOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !submittingReview) {
                setAddReviewOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-review-heading"
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            >
              <header className="flex items-start justify-between gap-4 bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] px-6 py-5 text-white sm:px-7">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F5C45E]">
                    Customer Feedback
                  </p>
                  <h2 id="add-review-heading" className="mt-1 text-xl font-black">
                    Add Customer Review
                  </h2>
                  <p className="mt-0.5 text-xs text-emerald-100/85">
                    Create a direct ride review or attach feedback to an existing booking.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !submittingReview && setAddReviewOpen(false)}
                  aria-label="Close add review form"
                  className="cursor-pointer rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={20} />
                </button>
              </header>

              {loadingEligibleBookings ? (
                <div
                  role="status"
                  className="flex min-h-56 items-center justify-center gap-2 text-sm font-semibold text-slate-500"
                >
                  <LoaderCircle size={18} className="animate-spin text-[#004D40]" />
                  Preparing review form…
                </div>
              ) : (
                <form onSubmit={submitNewReview} className="space-y-5 p-6 sm:p-7">
                  <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                    <button
                      type="button"
                      onClick={() => setReviewMode("manual")}
                      className={`cursor-pointer rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
                        reviewMode === "manual"
                          ? "bg-[#004D40] text-white shadow-xs"
                          : "text-slate-600 hover:text-[#004D40]"
                      }`}
                    >
                      Direct Customer Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewMode("booking")}
                      className={`cursor-pointer rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
                        reviewMode === "booking"
                          ? "bg-[#004D40] text-white shadow-xs"
                          : "text-slate-600 hover:text-[#004D40]"
                      }`}
                    >
                      From Booking ({eligibleBookings.length})
                    </button>
                  </div>

                  {reviewMode === "booking" ? (
                    eligibleBookings.length === 0 ? (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                        <p className="font-bold">No unreviewed bookings found right now.</p>
                        <p className="mt-1 text-amber-800">
                          You can switch to{" "}
                          <button
                            type="button"
                            onClick={() => setReviewMode("manual")}
                            className="font-extrabold underline"
                          >
                            Direct Customer Review
                          </button>{" "}
                          to add a review anytime.
                        </p>
                      </div>
                    ) : (
                      <label className="block text-xs font-bold text-slate-700">
                        Select Booking <span className="text-rose-500">*</span>
                        <select
                          required
                          value={newReview.booking_id}
                          onChange={(event) =>
                            setNewReview((current) => ({
                              ...current,
                              booking_id: event.target.value,
                            }))
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40]"
                        >
                          {eligibleBookings.map((booking) => (
                            <option key={booking.booking_id} value={booking.booking_id}>
                              {booking.booking_code || booking.booking_id} ·{" "}
                              {booking.customer_name} · {booking.vehicle_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Customer Name <span className="text-rose-500">*</span>
                        <input
                          type="text"
                          required
                          value={newReview.customer_name}
                          onChange={(event) =>
                            setNewReview((current) => ({
                              ...current,
                              customer_name: event.target.value,
                            }))
                          }
                          placeholder="e.g. Rajesh Kannan"
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        />
                      </label>

                      <label className="block text-xs font-bold text-slate-700">
                        Customer Email
                        <input
                          type="email"
                          value={newReview.customer_email}
                          onChange={(event) =>
                            setNewReview((current) => ({
                              ...current,
                              customer_email: event.target.value,
                            }))
                          }
                          placeholder="rider@example.com (optional)"
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        />
                      </label>

                      <label className="block text-xs font-bold text-slate-700">
                        City / Location
                        <input
                          type="text"
                          value={newReview.customer_location}
                          onChange={(event) =>
                            setNewReview((current) => ({
                              ...current,
                              customer_location: event.target.value,
                            }))
                          }
                          placeholder="e.g. Chennai, Tamil Nadu"
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        />
                      </label>

                      <label className="block text-xs font-bold text-slate-700">
                        Vehicle Reviewed <span className="text-rose-500">*</span>
                        {vehicles.length > 0 ? (
                          <select
                            required
                            value={newReview.vehicle_name}
                            onChange={(event) =>
                              setNewReview((current) => ({
                                ...current,
                                vehicle_name: event.target.value,
                              }))
                            }
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                          >
                            {vehicles.map((vehicle) => {
                              const label = getVehicleLabel(vehicle);
                              return (
                                <option key={vehicle.id} value={label}>
                                  {label}
                                </option>
                              );
                            })}
                          </select>
                        ) : (
                          <input
                            type="text"
                            required
                            value={newReview.vehicle_name}
                            onChange={(event) =>
                              setNewReview((current) => ({
                                ...current,
                                vehicle_name: event.target.value,
                              }))
                            }
                            placeholder="e.g. Toyota Innova Crysta"
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                          />
                        )}
                      </label>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <fieldset>
                      <legend className="text-xs font-bold text-slate-700">Rating</legend>
                      <div className="mt-1.5 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() =>
                              setNewReview((current) => ({ ...current, rating: value }))
                            }
                            aria-label={`${value} star${value === 1 ? "" : "s"}`}
                            aria-pressed={newReview.rating === value}
                            className="cursor-pointer rounded-md p-1 transition hover:scale-110"
                          >
                            <Star
                              size={24}
                              className={
                                value <= newReview.rating
                                  ? "fill-[#D4A017] text-[#D4A017]"
                                  : "text-slate-200"
                              }
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-bold text-slate-600">
                          {newReview.rating} / 5
                        </span>
                      </div>
                    </fieldset>

                    <label className="block text-xs font-bold text-slate-700">
                      Initial Status
                      <select
                        value={newReview.status}
                        onChange={(event) =>
                          setNewReview((current) => ({ ...current, status: event.target.value }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                      >
                        <option value="Published">Published (Show Immediately)</option>
                        <option value="Pending">Pending Moderation</option>
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-bold text-slate-700">
                    Review Title <span className="text-rose-500">*</span>
                    <input
                      value={newReview.title}
                      onChange={(event) =>
                        setNewReview((current) => ({ ...current, title: event.target.value }))
                      }
                      minLength={3}
                      maxLength={120}
                      required
                      placeholder="What stood out about the car and ride?"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Review Details <span className="text-rose-500">*</span>
                    <textarea
                      value={newReview.content}
                      onChange={(event) =>
                        setNewReview((current) => ({ ...current, content: event.target.value }))
                      }
                      minLength={20}
                      maxLength={2000}
                      required
                      rows={4}
                      placeholder="Share details about the vehicle condition, chauffeur punctuality, and journey experience (min 20 characters)…"
                      className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-medium leading-6 text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                    />
                    <span className="mt-1 block text-right text-[11px] font-normal text-slate-400">
                      {newReview.content.length}/2000 (min 20 chars)
                    </span>
                  </label>

                  <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setAddReviewOpen(false)}
                      disabled={submittingReview}
                      className="cursor-pointer rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        submittingReview ||
                        (reviewMode === "booking" && eligibleBookings.length === 0)
                      }
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#002F28] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submittingReview && <LoaderCircle size={15} className="animate-spin" />}
                      Save Review
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default Reviews;
