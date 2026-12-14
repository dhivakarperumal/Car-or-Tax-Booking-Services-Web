import { BadgeCheck, MapPin, Quote, Star } from "lucide-react";
import { resolveMediaUrl } from "../../utils/media";

function ReviewCard({ review }) {
  const image = resolveMediaUrl(review.profile_image);
  const reviewerName = review.user_name || "Verified customer";
  const reviewDate = new Date(review.created_at);
  const validReviewDate = Number.isNaN(reviewDate.getTime()) ? "" : reviewDate.toISOString();

  return (
    <article className="group flex h-full flex-col rounded-3xl border border-slate-100 bg-white p-6 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.28)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_48px_-24px_rgba(6,78,59,0.3)] sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {image ? (
            <img
              src={image}
              alt={`${reviewerName} profile`}
              className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-emerald-50"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-lg font-black text-emerald-800" aria-hidden="true">
              {reviewerName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="truncate font-bold text-slate-900">{reviewerName}</h3>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
              <MapPin size={13} className="shrink-0 text-emerald-700" />
              {review.user_location || "Customer"}
            </p>
          </div>
        </div>
        <Quote size={22} className="shrink-0 text-emerald-100 transition group-hover:text-emerald-200" aria-hidden="true" />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              size={16}
              className={star <= review.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}
            />
          ))}
        </div>
        {review.verified_booking && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
            <BadgeCheck size={13} /> Verified booking
          </span>
        )}
      </div>

      <h4 className="mt-5 text-lg font-extrabold leading-snug text-slate-900">{review.title}</h4>
      <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{review.content}</p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span className="font-semibold text-emerald-900">{review.vehicle_name || "Booked vehicle"}</span>
        <time dateTime={validReviewDate}>
          {validReviewDate && reviewDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
        </time>
      </div>
    </article>
  );
}

export default ReviewCard;
