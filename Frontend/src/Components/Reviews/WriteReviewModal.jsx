import { useEffect, useState } from "react";
import { BadgeCheck, LoaderCircle, Star, X } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api";

const emptyReview = { rating: 5, title: "", content: "" };

function WriteReviewModal({ onClose, onSubmitted }) {
  const [bookings, setBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [review, setReview] = useState(emptyReview);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/reviews/eligible-bookings"),
      api.get("/reviews/mine"),
    ])
      .then(([eligibleResponse, mineResponse]) => {
        if (!active) return;
        const existingByBooking = new Map(mineResponse.data.map((item) => [item.booking_id, item]));
        const availableBookings = eligibleResponse.data.map((booking) => ({
          ...booking,
          existingReview: existingByBooking.get(booking.booking_id),
        }));
        setBookings(availableBookings);
        const firstBooking = availableBookings[0];
        if (firstBooking) {
          setSelectedBookingId(firstBooking.booking_id);
          if (firstBooking.existingReview) {
            setReview({
              rating: firstBooking.existingReview.rating,
              title: firstBooking.existingReview.title,
              content: firstBooking.existingReview.content,
            });
          }
        }
      })
      .catch((error) => {
        console.error("Could not load eligible bookings for reviews:", error);
        if (active) setLoadError(error.response?.data?.message || "We couldn't load your completed bookings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const selectedBooking = bookings.find((booking) => booking.booking_id === selectedBookingId);

  const handleBookingChange = (event) => {
    const bookingId = event.target.value;
    setSelectedBookingId(bookingId);
    const selected = bookings.find((booking) => booking.booking_id === bookingId);
    const existing = selected?.existingReview;
    setReview(existing
      ? { rating: existing.rating, title: existing.title, content: existing.content }
      : emptyReview);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedBookingId) {
      toast.error("Choose one of your completed bookings.");
      return;
    }
    if (review.title.trim().length < 3 || review.title.trim().length > 120) {
      toast.error("Your title must be between 3 and 120 characters.");
      return;
    }
    if (review.content.trim().length < 20 || review.content.trim().length > 2000) {
      toast.error("Your review must be between 20 and 2000 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (selectedBooking.existingReview) {
        await api.put(`/reviews/${selectedBooking.existingReview.id}`, review);
        toast.success("Your review was updated and sent for moderation.");
      } else {
        await api.post("/reviews", { ...review, booking_id: selectedBookingId });
        toast.success("Thanks! Your review was sent for moderation.");
      }
      onSubmitted();
    } catch (error) {
      toast.error(error.response?.data?.message || "We couldn't save your review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="write-review-heading" className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Your journey matters</p>
            <h2 id="write-review-heading" className="mt-1 text-xl font-black text-slate-900">Share your experience</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close review form" className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><X size={20} /></button>
        </header>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm font-medium text-slate-500"><LoaderCircle className="animate-spin text-emerald-700" size={20} />Loading your bookings…</div>
        ) : loadError ? (
          <div role="alert" className="p-7 text-center text-sm text-rose-700">{loadError}</div>
        ) : bookings.length === 0 ? (
          <div className="p-7 text-center">
            <BadgeCheck size={34} className="mx-auto text-emerald-700" />
            <h3 className="mt-3 font-bold text-slate-900">No completed bookings to review yet</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">Once a booking made while signed in is completed, you can leave a verified review here.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto p-5 sm:p-7">
            <label className="block text-sm font-bold text-slate-800">
              Completed booking
              <select value={selectedBookingId} onChange={handleBookingChange} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10">
                {bookings.map((booking) => (
                  <option key={booking.booking_id} value={booking.booking_id}>
                    {booking.vehicle_name} · {booking.booking_id}{booking.existingReview ? " · Edit review" : ""}
                  </option>
                ))}
              </select>
            </label>

            <fieldset>
              <legend className="text-sm font-bold text-slate-800">Your rating</legend>
              <div className="mt-2 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button key={rating} type="button" onClick={() => setReview((current) => ({ ...current, rating }))} aria-label={`${rating} star${rating > 1 ? "s" : ""}`} aria-pressed={review.rating === rating} className="rounded-lg p-1 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700">
                    <Star size={28} className={rating <= review.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"} />
                  </button>
                ))}
                <span className="ml-2 text-sm font-semibold text-slate-500">{review.rating} / 5</span>
              </div>
            </fieldset>

            <label className="block text-sm font-bold text-slate-800">
              Review title
              <input value={review.title} onChange={(event) => setReview((current) => ({ ...current, title: event.target.value }))} maxLength={120} minLength={3} required placeholder="What stood out about your trip?" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
            </label>

            <label className="block text-sm font-bold text-slate-800">
              Your experience
              <textarea value={review.content} onChange={(event) => setReview((current) => ({ ...current, content: event.target.value }))} maxLength={2000} minLength={20} required rows={5} placeholder="Tell other travellers what you enjoyed about the booking and your ride…" className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium leading-6 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
              <span className="mt-1 block text-right text-xs font-normal text-slate-400">{review.content.length}/2000</span>
            </label>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60">
                {submitting && <LoaderCircle size={16} className="animate-spin" />}
                {selectedBooking.existingReview ? "Update review" : "Submit review"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default WriteReviewModal;
