import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Infinity as InfinityIcon,
  LoaderCircle,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import api from "../api";
import { formatCurrency } from "../utils/currency";
import { loadRazorpayCheckout } from "../utils/razorpay";

const FEATURE_LABELS = {
  fleetInventory: "Fleet Inventory",
  tripBilling: "Trip & Ride Billing",
  driverKyc: "Driver KYC",
  gstReports: "GST & Tax Reports",
  liveDispatch: "Live Dispatch",
  multiBranchHubs: "Multi-Branch Hubs",
  driverMobileApp: "Driver Mobile App",
  prioritySupport: "Priority Support",
};

const DURATION_OPTIONS = [
  { key: "monthly", label: "Monthly", hint: "1 Month" },
  { key: "quarterly", label: "Quarterly", hint: "3 Months" },
  { key: "half_yearly", label: "Half-Yearly", hint: "6 Months" },
  { key: "yearly", label: "Yearly", hint: "12 Months" },
];

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonths(dateStr, months) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatFeatureName(key) {
  if (FEATURE_LABELS[key]) return FEATURE_LABELS[key];
  return String(key)
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function getDurationOptionsForPlan(plan) {
  if (!plan) return [];
  if (plan.plan_type === "trial") {
    return [
      {
        key: "days",
        label: `${plan.trial_days || 0} Days Trial`,
        hint: "Trial Period",
        price: Number(plan.trial_amount ?? 0),
      },
    ];
  }
  if (plan.plan_type === "lifetime") {
    return [
      {
        key: "lifetime",
        label: "Lifetime License",
        hint: "One-time Payment",
        price: Number(plan.lifetime_price ?? 0),
      },
    ];
  }
  const options = DURATION_OPTIONS
    .map((opt) => ({
      ...opt,
      price: Number(plan[`${opt.key}_price`] ?? 0),
    }))
    .filter((opt) => Number.isFinite(opt.price) && opt.price > 0);

  if (Number(plan.duration_days) > 0 && Number(plan.days_price) > 0) {
    options.push({
      key: "days",
      label: `${plan.duration_days} Days`,
      hint: "Custom Term",
      price: Number(plan.days_price),
    });
  }
  return options;
}

function computePreviewEndDate(plan, duration, startDate) {
  if (!plan) return null;
  if (plan.plan_type === "lifetime") return null;
  if (plan.plan_type === "trial") {
    const days = Number(plan.trial_days || 0);
    return days > 0 ? addDays(startDate, days - 1) : null;
  }
  if (duration === "days") {
    const days = Number(plan.duration_days || 0);
    return days > 0 ? addDays(startDate, days - 1) : null;
  }
  const monthCounts = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 };
  const months = monthCounts[duration];
  if (!months) return null;
  return addDays(addMonths(startDate, months), -1);
}

export default function SubscriptionRenewalModal({
  isOpen,
  subscriptionInfo,
  loading = false,
  onClose,
  onSkip,
  onSuccess,
  onRetryStatus,
  onLogout,
}) {
  const plans = useMemo(() => subscriptionInfo?.plans || [], [subscriptionInfo]);
  const currentSub = subscriptionInfo?.subscription;
  const agency = subscriptionInfo?.agency;
  const reason = subscriptionInfo?.reason || "active";
  const hasExistingSubscription = Boolean(currentSub);
  const requiresRenewal = Boolean(subscriptionInfo?.requiresRenewal);
  const daysRemaining = currentSub?.days_remaining;
  const isExpiringSoon = Boolean(
    subscriptionInfo?.isExpiringSoon ||
    (!requiresRenewal && !currentSub?.is_lifetime && daysRemaining !== null && daysRemaining !== undefined && daysRemaining >= 0 && daysRemaining <= 4),
  );
  const isTrialPlan = Boolean(
    subscriptionInfo?.isTrialPlan ||
    String(currentSub?.plan_type || "").toLowerCase() === "trial",
  );

  const selectablePlans = useMemo(
    () =>
      plans.filter((plan) => {
        if (plan.plan_type === "trial" && Number(plan.trial_amount || 0) === 0 && hasExistingSubscription) {
          return false;
        }
        return getDurationOptionsForPlan(plan).length > 0;
      }),
    [plans, hasExistingSubscription],
  );

  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedDuration, setSelectedDuration] = useState("monthly");
  const [processingStage, setProcessingStage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [askPanelOpen, setAskPanelOpen] = useState(false);
  const [askMessage, setAskMessage] = useState("");
  const [askSubmitting, setAskSubmitting] = useState(false);
  const [askSent, setAskSent] = useState(false);

  const filteredPlans = useMemo(() => {
    if (typeFilter === "all") return selectablePlans;
    return selectablePlans.filter((p) => p.plan_type === typeFilter);
  }, [selectablePlans, typeFilter]);

  useEffect(() => {
    if (!isOpen || !selectablePlans.length) return;
    const stillValid = selectablePlans.some((p) => p.id === selectedPlanId);
    if (!stillValid) {
      const preferred =
        selectablePlans.find((p) => p.id === currentSub?.plan_id) ||
        selectablePlans.find((p) => p.is_featured) ||
        selectablePlans[0];
      if (preferred) {
        setSelectedPlanId(preferred.id);
        const options = getDurationOptionsForPlan(preferred);
        const preferredDur = options.find((o) => o.key === currentSub?.duration) || options[0];
        if (preferredDur) setSelectedDuration(preferredDur.key);
      }
    }
  }, [isOpen, selectablePlans, selectedPlanId, currentSub]);

  const selectedPlan = useMemo(
    () => selectablePlans.find((p) => p.id === selectedPlanId) || filteredPlans[0] || null,
    [selectablePlans, filteredPlans, selectedPlanId],
  );

  const durationOptions = useMemo(() => getDurationOptionsForPlan(selectedPlan), [selectedPlan]);

  useEffect(() => {
    if (!durationOptions.length) return;
    if (!durationOptions.some((d) => d.key === selectedDuration)) {
      setSelectedDuration(durationOptions[0].key);
    }
  }, [durationOptions, selectedDuration]);

  const activeDurationOption = useMemo(
    () => durationOptions.find((d) => d.key === selectedDuration) || durationOptions[0] || null,
    [durationOptions, selectedDuration],
  );

  const startDate = todayIso();
  const previewEndDate = computePreviewEndDate(selectedPlan, activeDurationOption?.key, startDate);
  const payableAmount = Number(activeDurationOption?.price ?? 0);

  if (!isOpen) return null;

  const isBlocking = requiresRenewal;
  const isBusy = Boolean(processingStage) || askSubmitting;

  const handleDismissSkip = () => {
    if (isBusy) return;
    if (onSkip) {
      onSkip();
    } else {
      onClose?.();
    }
  };

  const getDefaultAskMessage = () => {
    const shopLabel = agency?.shop_name || "our agency";
    if (reason === "expired") {
      return `Hi Super Admin, ${shopLabel}'s subscription (${currentSub?.plan_name || "plan"}) has expired. Please help us renew or activate a new plan.`;
    }
    if (isExpiringSoon) {
      const days = currentSub?.days_remaining ?? 0;
      return `Hi Super Admin, ${shopLabel}'s plan (${currentSub?.plan_name || "plan"}) ${days === 0 ? "expires today" : `has only ${days} day${days === 1 ? "" : "s"} left`}. Please assist with renewal.`;
    }
    if (isTrialPlan) {
      return `Hi Super Admin, ${shopLabel} is currently on a Trial Plan (${currentSub?.plan_name || "trial"}). Please share upgrade options or assist with activation.`;
    }
    return `Hi Super Admin, ${shopLabel} needs assistance with our subscription plan.`;
  };

  const toggleAskSuperAdmin = () => {
    if (isBusy) return;
    setAskPanelOpen((prev) => {
      const next = !prev;
      if (next && !askMessage.trim()) {
        setAskMessage(getDefaultAskMessage());
      }
      return next;
    });
  };

  const handleAskSuperAdminSubmit = async (event) => {
    event.preventDefault();
    const trimmed = askMessage.trim();
    if (trimmed.length < 5) {
      toast.error("Please enter a short message for Super Admin.");
      return;
    }
    setAskSubmitting(true);
    setErrorMessage("");
    try {
      const { data } = await api.post("/admin/subscription/ask-superadmin", {
        message: trimmed,
        requestedPlanId: selectedPlan?.id || null,
        requestedDuration: activeDurationOption?.key || null,
      });
      setAskSent(true);
      toast.success(data?.message || "Request sent to Super Admin.");
    } catch (error) {
      const msg = error.response?.data?.message || "Could not send request to Super Admin.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setAskSubmitting(false);
    }
  };

  const handlePlanSelect = (plan) => {
    if (isBusy) return;
    setSelectedPlanId(plan.id);
    setErrorMessage("");
    const opts = getDurationOptionsForPlan(plan);
    if (opts.length) {
      const match = opts.find((o) => o.key === selectedDuration) || opts[0];
      setSelectedDuration(match.key);
    }
  };

  const handlePayWithRazorpay = async () => {
    if (!selectedPlan || !activeDurationOption || isBusy) return;
    setErrorMessage("");
    setProcessingStage("creating");

    try {
      const { data } = await api.post("/admin/subscription/create-order", {
        planId: selectedPlan.id,
        duration: activeDurationOption.key,
      });

      if (data?.freeActivated) {
        toast.success(data.message || "Subscription activated!");
        setProcessingStage("");
        onSuccess?.(data.status);
        return;
      }

      if (!data?.keyId || !data?.order?.id) {
        throw new Error("Invalid Razorpay order response from server.");
      }

      const Razorpay = await loadRazorpayCheckout();
      setProcessingStage("checkout");

      const options = {
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency || "INR",
        name: "DriveNow Fleet Admin",
        description: `${data.planName} (${String(data.duration || "").replaceAll("_", " ")})`,
        order_id: data.order.id,
        prefill: {
          name: data.agency?.owner_name || agency?.owner_name || "",
          email: data.agency?.email || agency?.email || "",
          contact: data.agency?.mobile || agency?.mobile || "",
        },
        notes: {
          shop_name: data.agency?.shop_name || agency?.shop_name || "",
          plan_name: data.planName,
        },
        theme: {
          color: "#1AA728",
        },
        modal: {
          ondismiss: () => {
            setProcessingStage((current) => (current === "verifying" ? current : ""));
          },
        },
        handler: async (razorpayResponse) => {
          setProcessingStage("verifying");
          setErrorMessage("");
          try {
            const verifyRes = await api.post("/admin/subscription/verify-payment", {
              razorpay_order_id: razorpayResponse.razorpay_order_id,
              razorpay_payment_id: razorpayResponse.razorpay_payment_id,
              razorpay_signature: razorpayResponse.razorpay_signature,
            });
            toast.success(verifyRes.data?.message || "Payment verified & subscription activated!");
            setProcessingStage("");
            onSuccess?.(verifyRes.data?.status);
          } catch (verifyError) {
            const msg = verifyError.response?.data?.message || "Payment verification failed. Contact support if amount was debited.";
            setErrorMessage(msg);
            toast.error(msg);
            setProcessingStage("");
          }
        },
      };

      const rzp = new Razorpay(options);
      rzp.on("payment.failed", async (failure) => {
        const desc = failure?.error?.description || failure?.error?.reason || "Payment failed in Razorpay.";
        setErrorMessage(desc);
        toast.error(desc);
        setProcessingStage("");
        try {
          await api.post("/admin/subscription/payment-failed", {
            razorpay_order_id: data.order.id,
            reason: desc,
          });
        } catch {
          // Best-effort failure logging.
        }
      });
      rzp.open();
    } catch (error) {
      const msg = error.response?.data?.message || error.message || "Could not start Razorpay checkout.";
      setErrorMessage(msg);
      toast.error(msg);
      setProcessingStage("");
    }
  };

  const bannerConfig = (() => {
    if (reason === "expired") {
      return {
        tone: "border-rose-200 bg-rose-50 text-rose-950",
        iconBg: "bg-rose-600 text-white",
        title: "Subscription Expired — Renew or Buy a New Plan",
        subtitle: currentSub
          ? `Your "${currentSub.plan_name}" plan expired on ${formatDisplayDate(currentSub.end_date)}. Pay via Razorpay below to reactivate your admin dashboard immediately.`
          : "Your agency subscription has expired. Choose a new plan below and pay via Razorpay to continue.",
      };
    }
    if (reason === "payment_pending") {
      return {
        tone: "border-amber-200 bg-amber-50 text-amber-950",
        iconBg: "bg-amber-500 text-white",
        title: "Subscription Payment Pending",
        subtitle: currentSub
          ? `Payment for "${currentSub.plan_name}" is pending. Select a plan below and complete instant payment via Razorpay to unlock your account.`
          : "Complete subscription payment via Razorpay to unlock your agency dashboard.",
      };
    }
    if (reason === "no_subscription" || reason === "inactive") {
      return {
        tone: "border-amber-200 bg-amber-50 text-amber-950",
        iconBg: "bg-amber-500 text-white",
        title: "Activate Agency Subscription",
        subtitle: "Select a subscription plan and complete payment via Razorpay to activate your fleet operations.",
      };
    }
    if (isExpiringSoon) {
      const days = currentSub?.days_remaining ?? 0;
      return {
        tone: "border-amber-300 bg-amber-50 text-amber-950",
        iconBg: "bg-amber-500 text-white",
        title: days === 0
          ? `Plan Expires Today — ${currentSub?.plan_name || "Current Plan"}`
          : `Plan Expiring Soon — Only ${days} Day${days === 1 ? "" : "s"} Left`,
        subtitle: `Your "${currentSub?.plan_name || "subscription"}" expires on ${formatDisplayDate(currentSub?.end_date)}. Buy or renew a plan via Razorpay now, skip for later, or ask Super Admin.`,
      };
    }
    if (isTrialPlan) {
      const days = currentSub?.days_remaining;
      return {
        tone: "border-amber-200 bg-amber-50 text-amber-950",
        iconBg: "bg-amber-500 text-white",
        title: `Trial Plan Active — ${currentSub?.plan_name || "Trial"}`,
        subtitle: `${days != null ? `${days} day${days === 1 ? "" : "s"} remaining (ends ${formatDisplayDate(currentSub?.end_date)}). ` : ""}Upgrade to a full plan anytime via Razorpay, skip for now, or ask Super Admin.`,
      };
    }
    return {
      tone: "border-emerald-200 bg-emerald-50 text-emerald-950",
      iconBg: "bg-[#1AA728] text-white",
      title: currentSub ? `Current Plan: ${currentSub.plan_name}` : "Upgrade or Buy a New Plan",
      subtitle: currentSub?.is_lifetime
        ? "You are on a Lifetime License with no expiry."
        : currentSub?.end_date
          ? `Active until ${formatDisplayDate(currentSub.end_date)}${currentSub.days_remaining != null ? ` (${currentSub.days_remaining} day${currentSub.days_remaining === 1 ? "" : "s"} left)` : ""}. You can switch or renew anytime via Razorpay.`
          : "Choose a plan below to purchase or upgrade via Razorpay.",
    };
  })();

  const availableTypes = ["live", "lifetime", "trial"].filter((type) =>
    selectablePlans.some((p) => p.plan_type === type),
  );

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-subscription-modal-title"
        className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#F8FAF9] shadow-2xl"
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-4 bg-gradient-to-r from-[#071210] via-[#0c201b] to-[#102925] px-5 py-4 text-white sm:px-7">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1AA728] to-[#2ADB79] text-[#071210] shadow-lg shadow-emerald-950/40">
              <Crown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="admin-subscription-modal-title" className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {isBlocking ? "Buy New Subscription Plan" : "Subscription & Plans"}
                </h2>
                {agency?.shop_code && (
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2ADB79]">
                    {agency.shop_code}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-white/65">
                {agency?.shop_name || "Fleet Agency"} · Instant activation via Razorpay
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={toggleAskSuperAdmin}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                askPanelOpen
                  ? "border-[#2ADB79]/50 bg-[#2ADB79]/20 text-[#2ADB79]"
                  : "border-white/15 bg-white/10 text-white hover:bg-white/15"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Ask SuperAdmin
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleDismissSkip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white/90 transition hover:bg-white/20 disabled:opacity-50"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </button>

            {isBlocking ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDismissSkip}
                aria-label="Close subscription dialog"
                className="rounded-xl p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
              <LoaderCircle className="h-8 w-8 animate-spin text-[#1AA728]" />
              <p className="text-sm font-semibold">Checking subscription &amp; loading plans...</p>
            </div>
          ) : (
            <>
              {/* Status Alert Banner */}
              <div className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${bannerConfig.tone}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${bannerConfig.iconBg}`}>
                    {requiresRenewal || isExpiringSoon || isTrialPlan ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold">{bannerConfig.title}</h3>
                    <p className="mt-0.5 text-xs leading-5 opacity-90">{bannerConfig.subtitle}</p>
                  </div>
                </div>
                {onRetryStatus && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onRetryStatus}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-current/20 bg-white/70 px-3 py-1.5 text-xs font-bold transition hover:bg-white sm:self-center"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Status
                  </button>
                )}
              </div>

              {/* Ask SuperAdmin Inline Drawer */}
              {askPanelOpen && (
                <form
                  onSubmit={handleAskSuperAdminSubmit}
                  className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#1AA728]">
                        <MessageSquare className="h-4 w-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900">Ask SuperAdmin for Assistance</h4>
                        <p className="text-xs text-slate-500">Send a subscription renewal, extension, or billing query directly to Super Admin.</p>
                      </div>
                    </div>
                    {askSent && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Request Sent
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Please extend or renew our current subscription plan.",
                      "We need assistance completing Razorpay payment.",
                      "Please assign a custom plan for our fleet agency.",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={askSubmitting}
                        onClick={() => {
                          setAskSent(false);
                          setAskMessage(preset);
                        }}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={askMessage}
                    onChange={(event) => {
                      setAskSent(false);
                      setAskMessage(event.target.value);
                    }}
                    placeholder="Write your request for Super Admin..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#1AA728] focus:bg-white focus:ring-4 focus:ring-[#1AA728]/10"
                    required
                  />

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={askSubmitting}
                      onClick={() => setAskPanelOpen(false)}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={askSubmitting || askSent}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#071210] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#102925] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {askSubmitting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {askSent ? "Sent to SuperAdmin" : askSubmitting ? "Sending..." : "Send to SuperAdmin"}
                    </button>
                  </div>
                </form>
              )}

              {errorMessage && (
                <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {!subscriptionInfo?.razorpayConfigured && (
                <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>Razorpay gateway keys (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`) are not configured on the backend server.</span>
                </div>
              )}

              {/* Plan Type Filter */}
              {availableTypes.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    1. Choose a Subscription Plan
                  </p>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setTypeFilter("all")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        typeFilter === "all" ? "bg-[#071210] text-white" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      All Plans
                    </button>
                    {availableTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setTypeFilter(type)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                          typeFilter === type ? "bg-[#1AA728] text-white" : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {type === "live" ? "Regular" : type}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Plans Grid */}
              {filteredPlans.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">No active subscription plans available</p>
                  <p className="mt-1 text-xs text-slate-500">Please ask your Super Admin to activate at least one paid plan.</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredPlans.map((plan) => {
                    const isSelected = selectedPlan?.id === plan.id;
                    const opts = getDurationOptionsForPlan(plan);
                    const startingPrice = opts[0]?.price ?? 0;
                    const enabledFeatures = Object.entries(plan.features || {})
                      .filter(([, enabled]) => Boolean(enabled))
                      .map(([key]) => formatFeatureName(key));

                    return (
                      <button
                        key={plan.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handlePlanSelect(plan)}
                        className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                          isSelected
                            ? "border-[#1AA728] bg-white ring-4 ring-[#1AA728]/15 shadow-lg shadow-emerald-900/10"
                            : "border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                {plan.plan_type === "lifetime" ? (
                                  <><InfinityIcon className="h-3 w-3 text-violet-600" /> Lifetime</>
                                ) : plan.plan_type === "trial" ? (
                                  <><Clock className="h-3 w-3 text-amber-600" /> Trial</>
                                ) : (
                                  <><Sparkles className="h-3 w-3 text-[#1AA728]" /> {plan.plan_code}</>
                                )}
                              </span>
                              <h3 className="mt-2 text-base font-extrabold text-slate-900">{plan.plan_name}</h3>
                            </div>
                            {plan.is_featured && (
                              <span className="rounded-full bg-gradient-to-r from-[#1AA728] to-[#2ADB79] px-2.5 py-0.5 text-[10px] font-extrabold text-[#071210]">
                                Popular
                              </span>
                            )}
                          </div>

                          {plan.description && (
                            <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-500">{plan.description}</p>
                          )}

                          <div className="mt-3 flex items-baseline gap-1">
                            <span className="text-2xl font-black tracking-tight text-slate-900">
                              {formatCurrency(startingPrice)}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              {plan.plan_type === "lifetime"
                                ? "one-time"
                                : plan.plan_type === "trial"
                                  ? `/ ${plan.trial_days} days`
                                  : `/ ${opts[0]?.label?.toLowerCase() || "month"}`}
                            </span>
                          </div>

                          {/* Plan Limits */}
                          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-50 p-2.5 text-[11px] font-semibold text-slate-600">
                            <span>Branches: {plan.max_branches ?? "Unlimited"}</span>
                            <span>Drivers/Staff: {plan.max_staff ?? "Unlimited"}</span>
                            <span>Vehicles: {plan.max_products ?? "Unlimited"}</span>
                            <span>Invoices/mo: {plan.max_monthly_invoices ?? "Unlimited"}</span>
                          </div>

                          {enabledFeatures.length > 0 && (
                            <ul className="mt-3 space-y-1">
                              {enabledFeatures.slice(0, 4).map((feature) => (
                                <li key={feature} className="flex items-center gap-1.5 text-xs text-slate-600">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1AA728]" />
                                  <span className="truncate">{feature}</span>
                                </li>
                              ))}
                              {enabledFeatures.length > 4 && (
                                <li className="pl-5 text-[11px] font-semibold text-emerald-700">
                                  +{enabledFeatures.length - 4} more features
                                </li>
                              )}
                            </ul>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                          <span className={`text-xs font-extrabold ${isSelected ? "text-[#1AA728]" : "text-slate-500"}`}>
                            {isSelected ? "Selected Plan" : "Select Plan"}
                          </span>
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              isSelected ? "border-[#1AA728] bg-[#1AA728] text-white" : "border-slate-300"
                            }`}
                          >
                            {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Duration & Razorpay Summary */}
              {selectedPlan && activeDurationOption && (
                <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1.2fr_1fr] sm:p-5">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      2. Select Billing Cycle
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {durationOptions.map((opt) => {
                        const active = activeDurationOption.key === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={isBusy}
                            onClick={() => setSelectedDuration(opt.key)}
                            className={`rounded-xl border p-3 text-left transition ${
                              active
                                ? "border-[#1AA728] bg-emerald-50/80 ring-2 ring-[#1AA728]/20"
                                : "border-slate-200 bg-slate-50/60 hover:border-emerald-200 hover:bg-white"
                            }`}
                          >
                            <p className="text-xs font-extrabold text-slate-800">{opt.label}</p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-500">{opt.hint}</p>
                            <p className="mt-1.5 text-sm font-black text-[#148820]">{formatCurrency(opt.price)}</p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <CalendarDays className="h-4 w-4 text-[#1AA728]" />
                        Starts: <strong className="text-slate-900">{formatDisplayDate(startDate)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Clock className="h-4 w-4 text-[#1AA728]" />
                        Valid Until:{" "}
                        <strong className="text-slate-900">
                          {selectedPlan.plan_type === "lifetime" ? "Lifetime / No Expiry" : formatDisplayDate(previewEndDate)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Checkout Summary */}
                  <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-[#071210] to-[#102925] p-4 text-white">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#2ADB79]">
                          Razorpay Checkout
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white/85">
                          <ShieldCheck className="h-3 w-3 text-[#2ADB79]" />
                          256-bit SSL
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs text-white/75">
                        <div className="flex items-center justify-between">
                          <span>Plan</span>
                          <span className="font-bold text-white">{selectedPlan.plan_name}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Billing Cycle</span>
                          <span className="font-bold text-white">{activeDurationOption.label}</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-white/10 pt-2 text-sm">
                          <span className="font-bold text-white">Total Payable</span>
                          <span className="text-xl font-black text-[#2ADB79]">{formatCurrency(payableAmount)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy || (!subscriptionInfo?.razorpayConfigured && payableAmount > 0)}
                      onClick={handlePayWithRazorpay}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1AA728] to-[#2ADB79] px-4 py-3 text-sm font-extrabold text-[#071210] shadow-lg shadow-emerald-950/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isBusy ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          {processingStage === "creating"
                            ? "Creating Razorpay Order..."
                            : processingStage === "verifying"
                              ? "Verifying Payment..."
                              : "Waiting for Razorpay..."}
                        </>
                      ) : (
                        <>
                          <CreditCard className="h-4 w-4" />
                          {payableAmount === 0
                            ? "Activate Free Trial"
                            : `Pay ${formatCurrency(payableAmount)} via Razorpay`}
                        </>
                      )}
                    </button>
                    <p className="mt-2 text-center text-[10px] text-white/55">
                      UPI, QR, Credit/Debit Cards, NetBanking &amp; Wallets
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <p className="text-xs text-slate-500">
            Need billing assistance or manual activation? Contact Super Admin or skip for now.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={toggleAskSuperAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Ask SuperAdmin
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={handleDismissSkip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
