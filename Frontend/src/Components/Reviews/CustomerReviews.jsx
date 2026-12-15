import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, MessageSquareQuote, Star } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import RatingSummary from "./RatingSummary";
import ReviewCard from "./ReviewCard";
import WriteReviewModal from "./WriteReviewModal";
import PageContainer from "../CommenComponents/PageContainer";

function CustomerReviews({ fullPage = false }) {
  const { user, setLoginOpen } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const loadReviews = useCallback(async (requestedPage = 1) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/reviews", { params: { page: requestedPage, limit: fullPage ? 9 : 6 } });
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setStats(data.stats || null);
      setPagination(data.pagination || { page: requestedPage, totalPages: 0 });
      setPage(requestedPage);
    } catch (requestError) {
      console.error("Could not load published customer reviews:", requestError);
      setError("Customer reviews are temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [fullPage]);

  useEffect(() => {
    let active = true;
    api.get("/reviews", { params: { page: 1, limit: fullPage ? 9 : 6 } })
      .then(({ data }) => {
        if (!active) return;
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setStats(data.stats || null);
        setPagination(data.pagination || { page: 1, totalPages: 0 });
        setPage(1);
      })
      .catch((requestError) => {
        console.error("Could not load published customer reviews:", requestError);
        if (active) setError("Customer reviews are temporarily unavailable. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [fullPage]);

  const openReviewForm = () => {
    if (!user) {
      setLoginOpen(true);
      return;
    }
    if (user.role !== "customer") {
      toast.error("Sign in with a customer account to write a review.");
      return;
    }
    setModalOpen(true);
  };

  return (
    <section id="customer-reviews" className={`relative overflow-hidden bg-[#062d24] text-white ${fullPage ? "min-h-screen py-14 sm:py-20" : "py-16 sm:py-20 lg:py-24"}`}>
      <div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-amber-300/10 blur-3xl" />

      <PageContainer className="relative">
        <div className="grid gap-9 lg:grid-cols-[1fr_0.85fr] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-100/15 bg-white/[0.06] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-100">
              <MessageSquareQuote size={14} className="text-amber-300" /> Real experiences, happy journeys
            </p>
            <h2 className="mt-5 max-w-2xl text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
              What Our Customers <span className="text-amber-300">Say</span>
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-emerald-100/75 sm:text-base">
              Discover why customers choose us for their journeys. Read genuine experiences from our happy customers about our comfortable vehicles, affordable pricing, easy booking process and exceptional customer support.
            </p>
          </div>
          <RatingSummary stats={stats} loading={loading && !stats} />
        </div>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-emerald-100/80">
            {stats?.total_reviews ? (
              <span className="inline-flex items-center gap-2"><Star size={15} className="fill-amber-400 text-amber-400" /> Rated {Number(stats.average_rating).toFixed(1)} by real travellers</span>
            ) : "Feedback from journeys with us"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={openReviewForm} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-emerald-950 shadow-lg shadow-amber-950/20 transition hover:-translate-y-0.5 hover:bg-amber-300">
              Write a Review
            </button>
            {!fullPage && (
              <Link to="/reviews" className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition hover:border-white/50 hover:bg-white/5">
                View All Reviews
              </Link>
            )}
          </div>
        </div>

        {error ? (
          <div role="alert" className="mt-7 rounded-2xl border border-rose-200/20 bg-rose-100/10 p-6 text-sm text-rose-100">
            <p>{error}</p>
            <button type="button" onClick={() => loadReviews(page)} className="mt-3 font-bold underline underline-offset-4">Try again</button>
          </div>
        ) : loading ? (
          <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading customer reviews">
            {[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-3xl bg-white/10" />)}
          </div>
        ) : reviews.length ? (
          <div className="mt-7 grid items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => <ReviewCard key={review.id} review={review} />)}
          </div>
        ) : (
          <div className="mt-7 rounded-3xl border border-white/10 bg-white/[0.05] p-10 text-center">
            <p className="font-bold text-white">Your journey could be the first story we share.</p>
            <p className="mt-2 text-sm text-emerald-100/70">Reviews from completed customer bookings will appear here.</p>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-7 flex items-center justify-center gap-3">
            <button type="button" disabled={page <= 1 || loading} onClick={() => loadReviews(page - 1)} aria-label="Previous reviews" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowLeft size={18} />
            </button>
            <span className="min-w-20 text-center text-sm font-semibold text-emerald-100">Page {page} of {pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages || loading} onClick={() => loadReviews(page + 1)} aria-label="Next reviews" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowRight size={18} />
            </button>
          </div>
        )}
      </PageContainer>

      {modalOpen && <WriteReviewModal onClose={() => setModalOpen(false)} onSubmitted={() => { setModalOpen(false); loadReviews(1); }} />}
    </section>
  );
}

export default CustomerReviews;
