import { Star } from "lucide-react";

function RatingSummary({ stats, loading = false }) {
  const total = Number(stats?.total_reviews) || 0;
  const average = Number(stats?.average_rating) || 0;
  const breakdown = stats?.breakdown || {};

  return (
    <div className="grid gap-6 rounded-3xl border border-white/10 bg-white/[0.07] p-5 text-white shadow-2xl shadow-emerald-950/20 backdrop-blur sm:grid-cols-[0.8fr_1.2fr] sm:p-7">
      <div className="flex flex-col justify-center border-b border-white/10 pb-5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">Customer rating</p>
        <div className="mt-3 flex items-end gap-3">
          <span className="text-5xl font-black tracking-tight">{loading ? "—" : average.toFixed(1)}</span>
          <span className="pb-1 text-sm text-emerald-100">out of 5</span>
        </div>
        <div className="mt-3 flex items-center gap-1" aria-label={`${average.toFixed(1)} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star key={star} size={17} className={star <= Math.round(average) ? "fill-amber-400 text-amber-400" : "text-white/20"} />
          ))}
        </div>
        <p className="mt-3 text-sm text-emerald-100">
          {loading ? "Loading customer feedback" : `${total.toLocaleString()} ${total === 1 ? "verified review" : "verified reviews"}`}
        </p>
      </div>

      <div className="space-y-2.5">
        {[5, 4, 3, 2, 1].map((rating) => {
          const count = Number(breakdown[rating]) || 0;
          const percent = total ? (count / total) * 100 : 0;
          return (
            <div key={rating} className="grid grid-cols-[2rem_1fr_2.5rem] items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-emerald-100">{rating}<Star size={12} className="fill-amber-400 text-amber-400" /></span>
              <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label={`${rating} star reviews`} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-500 transition-[width] duration-700" style={{ width: `${percent}%` }} />
              </div>
              <span className="text-right text-emerald-100">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RatingSummary;
