import { TrendingUp, TrendingDown, DollarSign, Calendar, Clock, AlertCircle, CreditCard } from "lucide-react";
import { formatCompactCurrency, formatCurrency } from "../../utils/currency";

const metricTones = {
  forest: {
    card: "border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/40 to-emerald-50/90",
    icon: "bg-gradient-to-br from-[#071210] to-[#1AA728] text-white shadow-emerald-900/20",
    detail: "text-emerald-700",
    dot: "bg-[#1AA728]",
    glow: "bg-emerald-300/35",
    bar: "from-[#1AA728] to-[#2ADB79]"
  },
  gold: {
    card: "border-amber-200/80 bg-gradient-to-br from-white via-amber-50/35 to-amber-50/85",
    icon: "bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-amber-900/20",
    detail: "text-amber-700",
    dot: "bg-amber-500",
    glow: "bg-amber-300/35",
    bar: "from-amber-400 to-amber-500"
  },
  blue: {
    card: "border-sky-200/80 bg-gradient-to-br from-white via-sky-50/35 to-sky-50/85",
    icon: "bg-gradient-to-br from-sky-600 to-sky-700 text-white shadow-sky-900/20",
    detail: "text-sky-700",
    dot: "bg-sky-500",
    glow: "bg-sky-300/35",
    bar: "from-sky-400 to-sky-600"
  },
  indigo: {
    card: "border-violet-200/80 bg-gradient-to-br from-white via-violet-50/35 to-violet-50/85",
    icon: "bg-gradient-to-br from-violet-600 to-violet-700 text-white shadow-violet-900/20",
    detail: "text-violet-700",
    dot: "bg-violet-500",
    glow: "bg-violet-300/35",
    bar: "from-violet-400 to-violet-600"
  },
  teal: {
    card: "border-teal-200/80 bg-gradient-to-br from-white via-teal-50/35 to-teal-50/85",
    icon: "bg-gradient-to-br from-teal-600 to-teal-700 text-white shadow-teal-900/20",
    detail: "text-teal-700",
    dot: "bg-teal-500",
    glow: "bg-teal-300/35",
    bar: "from-teal-400 to-teal-600"
  },
  rust: {
    card: "border-rose-200/80 bg-gradient-to-br from-white via-rose-50/35 to-rose-50/85",
    icon: "bg-gradient-to-br from-rose-600 to-rose-700 text-white shadow-rose-900/20",
    detail: "text-rose-700",
    dot: "bg-rose-500",
    glow: "bg-rose-300/35",
    bar: "from-rose-400 to-rose-600"
  }
};

export default function RevenueSummaryCards({ data = {}, loading = false }) {
  const cards = [
    {
      id: "total_revenue",
      title: "Total Revenue",
      amount: data.totalRevenue ?? 0,
      subtext: `${data.paidTransactions || 0} Successful Transactions`,
      badge: "All Time",
      badgeType: "emerald",
      icon: DollarSign,
      tone: "forest"
    },
    {
      id: "today_revenue",
      title: "Today's Revenue",
      amount: data.todayRevenue ?? 0,
      subtext: data.todayGrowth !== 0 ? `${data.todayGrowth > 0 ? "+" : ""}${data.todayGrowth}% vs yesterday` : "Same as yesterday",
      growth: data.todayGrowth,
      icon: Clock,
      tone: "gold"
    },
    {
      id: "month_revenue",
      title: "This Month's Revenue",
      amount: data.thisMonthRevenue ?? 0,
      subtext: data.monthGrowth !== 0 ? `${data.monthGrowth > 0 ? "+" : ""}${data.monthGrowth}% vs last month` : "Calculated MTD",
      growth: data.monthGrowth,
      icon: Calendar,
      tone: "blue"
    },
    {
      id: "year_revenue",
      title: "This Year's Revenue",
      amount: data.thisYearRevenue ?? 0,
      subtext: data.yearGrowth !== 0 ? `${data.yearGrowth > 0 ? "+" : ""}${data.yearGrowth}% vs last year` : "Calculated YTD",
      growth: data.yearGrowth,
      icon: TrendingUp,
      tone: "indigo"
    },
    {
      id: "subscription_revenue",
      title: "Subscription Revenue",
      amount: data.totalSubscriptionRevenue ?? 0,
      subtext: `${data.activeSubscribers || 0} Active Fleet Agencies`,
      icon: CreditCard,
      tone: "teal"
    },
    {
      id: "pending_payments",
      title: "Pending Payments",
      amount: data.pendingPaymentsAmount ?? 0,
      subtext: `${data.pendingPaymentsCount || 0} Invoices Pending`,
      badge: data.pendingPaymentsCount > 0 ? `${data.pendingPaymentsCount} Unpaid` : "Clear",
      badgeType: data.pendingPaymentsCount > 0 ? "amber" : "emerald",
      icon: AlertCircle,
      tone: "rust"
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        const colors = metricTones[card.tone] || metricTones.forest;
        const hasGrowth = card.growth !== undefined;
        const isPositive = (card.growth || 0) >= 0;

        return (
          <div
            key={card.id}
            className={`group relative isolate flex min-h-36 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-[0_10px_28px_rgba(15,23,42,0.05)] transition duration-200 hover:-translate-y-1 hover:shadow-xl sm:p-5 ${colors.card}`}
          >
            <span aria-hidden="true" className={`absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl transition duration-300 group-hover:scale-125 ${colors.glow}`} />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-500 sm:text-[11px]">{card.title}</p>
                {loading
                  ? <div className="mt-2 h-8 w-32 animate-pulse rounded-lg bg-slate-200/80" />
                  : <p title={formatCurrency(card.amount)} className="mt-2 truncate text-2xl font-black leading-none tracking-tight text-slate-900 sm:text-3xl">{formatCompactCurrency(card.amount)}</p>}
              </div>
              <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-lg sm:h-12 sm:w-12 ${colors.icon}`}>
                <Icon size={22} strokeWidth={2} />
              </span>
            </div>
            <div className={`relative mt-4 flex min-h-5 min-w-0 items-center justify-between gap-2 text-[10px] leading-4 sm:text-[11px] ${colors.detail}`}>
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                {loading
                  ? <div className="h-3 w-28 animate-pulse rounded bg-slate-200/80" />
                  : (
                    <>
                      {hasGrowth
                        ? (
                          <span className={`shrink-0 ${isPositive ? "text-emerald-600" : "text-rose-600"}`}>
                            {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                          </span>
                        )
                        : <span className={`h-2 w-2 shrink-0 rounded-full ${colors.dot}`} />}
                      <span className="min-w-0 truncate font-bold leading-4">{card.subtext}</span>
                    </>
                  )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {card.badge && !loading && (
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${card.badgeType === "amber" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-100 bg-emerald-50 text-emerald-800"}`}>
                    {card.badge}
                  </span>
                )}
                <span className="flex items-end gap-0.5 opacity-60" aria-hidden="true">
                  <span className={`h-2 w-1 rounded-full bg-gradient-to-t ${colors.bar}`} />
                  <span className={`h-3.5 w-1 rounded-full bg-gradient-to-t ${colors.bar}`} />
                  <span className={`h-2.5 w-1 rounded-full bg-gradient-to-t ${colors.bar}`} />
                  <span className={`h-4 w-1 rounded-full bg-gradient-to-t ${colors.bar}`} />
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
