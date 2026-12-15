import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Check, ChevronLeft, ChevronRight, Flag, LoaderCircle, MessageSquare, Plus, Search, Send, Star, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import api from "../../api";

const statusStyles = {
  Published: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  Pending: "bg-amber-50 text-amber-700 ring-amber-600/15",
  Flagged: "bg-rose-50 text-rose-700 ring-rose-600/15",
};

function Reviews() {
  const { setReviewsCache } = useAdmin();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("All");
  const [rating, setRating] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeReply, setActiveReply] = useState(null);
  const [reply, setReply] = useState("");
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

  const fetchReviews = useCallback(async (requestedPage) => {
    setLoading(true);
    try {
      const params = { page: requestedPage, limit: 12 };
      if (status !== "All") params.status = status;
      if (rating) params.rating = rating;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get("/reviews/admin/all", { params });
      setReviews(data.reviews || []);
      setStats(data.stats || null);
      setPagination(data.pagination || { page: requestedPage, totalPages: 0, total: 0 });
      setPage(requestedPage);
    } catch (error) {
      console.error("Could not load reviews for moderation:", error);
      toast.error(error.response?.data?.message || "Failed to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [rating, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => fetchReviews(1), search ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [fetchReviews, search]);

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

  const deleteReview = async (id) => {
    if (!window.confirm("Delete this customer review? This cannot be undone.")) return;
    try {
      await api.delete(`/reviews/admin/${id}`);
      toast.success("Review deleted.");
      setReviewsCache({});
      await fetchReviews(page);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete the review.");
    }
  };

  const saveReply = async (id) => {
    if (!reply.trim()) {
      toast.error("Write a reply before sending.");
      return;
    }
    try {
      await api.put(`/reviews/admin/${id}/reply`, { admin_reply: reply.trim() });
      toast.success("Your reply was saved.");
      setActiveReply(null);
      setReply("");
      setReviewsCache({});
      await fetchReviews(page);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save your reply.");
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

      const firstVehicle = loadedVehicles[0]
        ? loadedVehicles[0].name ||
          [loadedVehicles[0].brand, loadedVehicles[0].model].filter(Boolean).join(" ")
        : "";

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

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Customer experience</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">Ride reviews</h1>
          <p className="mt-1 text-sm text-slate-500">Review verified bookings, publish feedback, and respond to customers.</p>
        </div>
        <button type="button" onClick={openAddReview} className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:self-auto">
          <Plus size={17} /> Add review
        </button>
      </header>

      {addReviewOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(event) => event.target === event.currentTarget && setAddReviewOpen(false)}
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
                onClick={() => setAddReviewOpen(false)}
                aria-label="Close add review form"
                className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X size={20} />
              </button>
            </header>

            {loadingEligibleBookings ? (
              <div role="status" className="flex min-h-56 items-center justify-center gap-2 text-sm font-semibold text-slate-500">
                <LoaderCircle size={18} className="animate-spin text-[#004D40]" />
                Preparing review form…
              </div>
            ) : (
              <form onSubmit={submitNewReview} className="space-y-5 p-6 sm:p-7">
                {/* Mode Switcher */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => setReviewMode("manual")}
                    className={`rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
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
                    className={`rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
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
                          setNewReview((current) => ({ ...current, booking_id: event.target.value }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40]"
                      >
                        {eligibleBookings.map((booking) => (
                          <option key={booking.booking_id} value={booking.booking_id}>
                            {booking.customer_name} · {booking.vehicle_name} · {booking.booking_id}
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
                          setNewReview((current) => ({ ...current, customer_name: event.target.value }))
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
                          setNewReview((current) => ({ ...current, customer_email: event.target.value }))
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
                            setNewReview((current) => ({ ...current, vehicle_name: event.target.value }))
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
                        >
                          {vehicles.map((vehicle) => {
                            const label =
                              vehicle.name ||
                              [vehicle.brand, vehicle.model, vehicle.variant]
                                .filter(Boolean)
                                .join(" ");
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
                            setNewReview((current) => ({ ...current, vehicle_name: event.target.value }))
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
                          onClick={() => setNewReview((current) => ({ ...current, rating: value }))}
                          aria-label={`${value} star${value === 1 ? "" : "s"}`}
                          aria-pressed={newReview.rating === value}
                          className="rounded-md p-1 transition hover:scale-110"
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
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submittingReview ||
                      (reviewMode === "booking" && eligibleBookings.length === 0)
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004D40] px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#002F28] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingReview && <LoaderCircle size={15} className="animate-spin" />}
                    Save Review
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Review summary">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total reviews</p>
          <p className="mt-2 text-3xl font-black text-slate-900">{stats?.total_reviews || 0}</p>
          <p className="mt-1 text-xs text-slate-500">Customer-submitted feedback</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Average rating</p>
          <p className="mt-2 flex items-center gap-2 text-3xl font-black text-slate-900">{Number(stats?.average_rating || 0).toFixed(1)} <Star size={20} className="fill-amber-400 text-amber-400" /></p>
          <p className="mt-1 text-xs text-slate-500">Across all submitted reviews</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Awaiting moderation</p>
          <p className="mt-2 text-3xl font-black text-amber-600">{stats?.pending_count || 0}</p>
          <p className="mt-1 text-xs text-slate-500">Review before publishing</p>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative min-w-0 flex-1 sm:min-w-64">
          <span className="sr-only">Search reviews</span>
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search reviews, customer, or booking…" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-600 focus:bg-white" />
        </label>
        <label className="flex-1 sm:flex-none">
          <span className="sr-only">Filter review status</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-600 sm:w-40">
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Published">Published</option>
            <option value="Flagged">Flagged</option>
          </select>
        </label>
        <label className="flex-1 sm:flex-none">
          <span className="sr-only">Filter by rating</span>
          <select value={rating} onChange={(event) => { setRating(event.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-600 sm:w-36">
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((item) => <option key={item} value={item}>{item} stars</option>)}
          </select>
        </label>
      </section>

      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-100 bg-white p-16 text-center text-sm font-semibold text-slate-500">Loading customer reviews…</div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <MessageSquare size={30} className="mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-800">No reviews found</p>
          <p className="mt-1 text-sm text-slate-500">Try another search or check back when customers have completed bookings.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reviews.map((item) => (
            <article key={item.id} className="flex flex-col rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{item.user_name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{item.user_email}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${statusStyles[item.status] || "bg-slate-50 text-slate-600 ring-slate-200"}`}>{item.status}</span>
              </div>

              <div className="mt-4 flex items-center gap-0.5" aria-label={`${item.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={15} className={star <= item.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"} />)}
                <span className="ml-1 text-xs font-bold text-slate-600">{item.rating}.0</span>
              </div>
              <h2 className="mt-3 font-extrabold text-slate-900">{item.title}</h2>
              <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-6 text-slate-600">{item.content}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span className="truncate font-semibold text-emerald-800">{item.product_name}</span>
                <span className="inline-flex items-center gap-1">
                  <BadgeCheck size={14} className="text-emerald-700" />{" "}
                  {item.verified_booking ? "Verified booking" : "Direct review"}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                {item.booking_id ? `${item.booking_id} · ` : ""}
                {new Date(item.created_at).toLocaleDateString()}
              </p>

              {item.admin_reply && <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-900"><strong>Official reply:</strong> {item.admin_reply}</div>}

              {activeReply === item.id && (
                <div className="mt-4 space-y-2">
                  <label className="sr-only" htmlFor={`reply-${item.id}`}>Official reply</label>
                  <textarea id={`reply-${item.id}`} value={reply} onChange={(event) => setReply(event.target.value)} maxLength={1000} rows={3} placeholder="Write an official reply…" className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-600" />
                  <div className="flex justify-end">
                    <button type="button" onClick={() => saveReply(item.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-900"><Send size={13} /> Save reply</button>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {item.status !== "Published" && <button type="button" onClick={() => updateStatus(item.id, "Published")} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"><Check size={14} /> Publish</button>}
                {item.status !== "Flagged" && <button type="button" onClick={() => updateStatus(item.id, "Flagged")} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100"><Flag size={14} /> Flag</button>}
                <button type="button" onClick={() => { setActiveReply(activeReply === item.id ? null : item.id); setReply(item.admin_reply || ""); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50">{item.admin_reply ? "Edit reply" : "Reply"}</button>
                <button type="button" onClick={() => deleteReview(item.id)} aria-label={`Delete review by ${item.user_name}`} className="ml-auto inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"><Trash2 size={14} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <nav aria-label="Review pages" className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Page {page} of {pagination.totalPages} · {pagination.total} reviews</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fetchReviews(page - 1)} disabled={page <= 1 || loading} aria-label="Previous page" className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"><ChevronLeft size={17} /></button>
            <button type="button" onClick={() => fetchReviews(page + 1)} disabled={page >= pagination.totalPages || loading} aria-label="Next page" className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"><ChevronRight size={17} /></button>
          </div>
        </nav>
      )}
    </div>
  );
}

export default Reviews;
