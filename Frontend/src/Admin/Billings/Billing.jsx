import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Grid3X3,
  IndianRupee,
  List,
  Printer,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import api from "../../api";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { useAuth } from "../../PrivateRouter/AuthContext";

const PAYMENT_STATUS_OPTIONS = ["Paid", "Pending", "Overdue", "Refunded"];
const PAYMENT_METHOD_OPTIONS = [
  "Pay at Pickup",
  "Cash",
  "UPI",
  "Card",
  "Online",
  "Bank Transfer",
];

const formatBookingId = (booking) =>
  booking.booking_code || booking.booking_id || booking.order_id || `DN-${String(booking.id).padStart(5, "0")}`;

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const normalizePaymentStatus = (status) => {
  const value = String(status || "").trim().toLowerCase();
  if (value === "paid") return "Paid";
  if (value === "overdue") return "Overdue";
  if (value === "refunded") return "Refunded";
  return "Pending";
};

const normalizePaymentMethod = (method) => {
  const value = String(method || "").trim();
  if (!value || value.toLowerCase() === "pay_at_pickup") return "Pay at Pickup";
  return value;
};

const getPaymentBadgeClass = (status) => {
  switch (normalizePaymentStatus(status)) {
    case "Paid":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "Pending":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "Overdue":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "Refunded":
      return "border-slate-200 bg-slate-100 text-slate-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
};

const getTripBadgeClass = (status) => {
  if (status === "Cancelled") return "text-rose-600";
  if (status === "Completed" || status === "Delivered") return "text-emerald-700";
  return "text-slate-500";
};

const Billing = () => {
  const { ordersCache, setOrdersCache, invalidateCache } = useAdmin();
  const { user } = useAuth();
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);
  const [fleetVehicles, setFleetVehicles] = useState([]);
  const [carIdFilter, setCarIdFilter] = useState("All");
  const billingCacheKey = currentUserId
    ? `BillingVehicleMine:${currentUserId}:${carIdFilter}`
    : null;
  const cachedBookings = billingCacheKey ? ordersCache[billingCacheKey] : null;
  const [bookings, setBookings] = useState(() => cachedBookings || []);
  const [loading, setLoading] = useState(!cachedBookings);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [todayDateParts] = useState(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      date: now.getDate(),
    };
  });
  const itemsPerPage = 10;

  const ownedVehicles = useMemo(
    () =>
      fleetVehicles.filter(
        (vehicle) =>
          currentUserId &&
          vehicle.created_by != null &&
          String(vehicle.created_by) === currentUserId,
      ),
    [currentUserId, fleetVehicles],
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    id: null,
    bookingCode: "",
    customerName: "",
    amount: 0,
    paymentStatus: "Pending",
    paymentMethod: "Pay at Pickup",
    paymentReference: "",
    paymentNotes: "",
  });

  const fetchPayments = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh && cachedBookings) {
        setBookings(cachedBookings);
        setLoading(false);
      } else {
        setLoading(true);
      }

      try {
        const { data } = await api.get("/orders", {
          params: {
            status: "All",
            vehicleMine: true,
            ...(carIdFilter !== "All" ? { carId: carIdFilter } : {}),
          },
        });
        const list = Array.isArray(data) ? data : [];
        setBookings(list);
        if (billingCacheKey) {
          setOrdersCache((prev) => ({ ...prev, [billingCacheKey]: list }));
        }
      } catch (error) {
        console.error("Failed to fetch booking payments:", error);
        toast.error(error.response?.data?.message || "Failed to load booking payments.");
      } finally {
        setLoading(false);
      }
    },
    [billingCacheKey, cachedBookings, carIdFilter, setOrdersCache],
  );

  useEffect(() => {
    let active = true;

    api
      .get("/orders", {
        params: {
          status: "All",
          vehicleMine: true,
          ...(carIdFilter !== "All" ? { carId: carIdFilter } : {}),
        },
      })
      .then(({ data }) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setBookings(list);
        if (billingCacheKey) {
          setOrdersCache((prev) => ({ ...prev, [billingCacheKey]: list }));
        }
      })
      .catch((error) => {
        console.error("Failed to fetch booking payments:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Failed to load booking payments.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [billingCacheKey, carIdFilter, setOrdersCache]);

  useEffect(() => {
    let active = true;
    api.get("/vehicles")
      .then(({ data }) => {
        if (active) setFleetVehicles(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Could not load vehicles for billing filters:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load vehicles for billing filters.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const paymentRecords = useMemo(
    () =>
      bookings
        .filter(
          (booking) =>
            currentUserId &&
            booking.vehicle_created_by != null &&
            String(booking.vehicle_created_by) === currentUserId,
        )
        .map((booking) => ({
          ...booking,
          bookingCode: formatBookingId(booking),
          amount: Number(booking.total_amount || booking.pricing?.total || 0),
          normalizedPaymentStatus: normalizePaymentStatus(booking.payment_status),
          normalizedPaymentMethod: normalizePaymentMethod(booking.payment_method),
        })),
    [bookings, currentUserId],
  );

  const summaryStats = useMemo(() => {
    const activeRecords = paymentRecords.filter((item) => item.status !== "Cancelled");

    const totalBilled = activeRecords.reduce((sum, item) => sum + item.amount, 0);
    const paidRecords = paymentRecords.filter((item) => item.normalizedPaymentStatus === "Paid");
    const collectedAmount = paidRecords.reduce((sum, item) => sum + item.amount, 0);
    const pendingRecords = activeRecords.filter(
      (item) =>
        item.normalizedPaymentStatus === "Pending" ||
        item.normalizedPaymentStatus === "Overdue",
    );
    const pendingAmount = pendingRecords.reduce((sum, item) => sum + item.amount, 0);

    const todayRecords = activeRecords.filter((item) => {
      const created = new Date(item.created_at);
      return (
        !Number.isNaN(created.getTime()) &&
        created.getFullYear() === todayDateParts.year &&
        created.getMonth() === todayDateParts.month &&
        created.getDate() === todayDateParts.date
      );
    });
    const todayAmount = todayRecords.reduce((sum, item) => sum + item.amount, 0);

    return [
      {
        label: "Total Billed",
        value: formatMoney(totalBilled),
        note: `${activeRecords.length} active booking${activeRecords.length === 1 ? "" : "s"}`,
        icon: IndianRupee,
        accent: "from-[#002F28] to-[#004D40]",
      },
      {
        label: "Collected (Paid)",
        value: formatMoney(collectedAmount),
        note: `${paidRecords.length} settled invoice${paidRecords.length === 1 ? "" : "s"}`,
        icon: CheckCircle2,
        accent: "from-[#0F766E] to-[#1AA728]",
      },
      {
        label: "Pending Collection",
        value: formatMoney(pendingAmount),
        note: `${pendingRecords.length} awaiting payment`,
        icon: Clock,
        accent: "from-[#D4A017] to-amber-600",
      },
      {
        label: "Today's Volume",
        value: formatMoney(todayAmount),
        note: `${todayRecords.length} booking${todayRecords.length === 1 ? "" : "s"} today`,
        icon: CalendarDays,
        accent: "from-slate-700 to-slate-900",
      },
    ];
  }, [paymentRecords, todayDateParts]);

  const filteredRecords = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return paymentRecords.filter((item) => {
      if (statusFilter !== "All" && item.normalizedPaymentStatus !== statusFilter) {
        return false;
      }
      if (methodFilter !== "All" && item.normalizedPaymentMethod !== methodFilter) {
        return false;
      }
      if (!query) return true;
      return [
        item.bookingCode,
        item.customer_name,
        item.customer_phone,
        item.customer_email,
        item.vehicle?.name,
        item.payment_reference,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [methodFilter, paymentRecords, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecords = filteredRecords.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  const openPaymentModal = (record) => {
    setPaymentForm({
      id: record.id,
      bookingCode: record.bookingCode,
      customerName: record.customer_name || "Guest Customer",
      amount: record.amount,
      paymentStatus: record.normalizedPaymentStatus,
      paymentMethod: record.normalizedPaymentMethod,
      paymentReference: record.payment_reference || "",
      paymentNotes: record.payment_notes || "",
    });
    setModalOpen(true);
  };

  const submitPaymentUpdate = async (payload, targetId) => {
    setSubmitting(true);
    try {
      const { data } = await api.put(`/orders/${targetId}/payment`, payload);
      setBookings((prev) => prev.map((item) => (item.id === data.id ? data : item)));
      invalidateCache("orders");
      invalidateCache("dashboard");
      toast.success(`Payment updated to ${data.payment_status}.`);
      setModalOpen(false);
    } catch (error) {
      console.error("Failed to update payment:", error);
      toast.error(error.response?.data?.message || "Could not update payment status.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalSubmit = (event) => {
    event.preventDefault();
    if (!paymentForm.id) return;
    void submitPaymentUpdate(
      {
        payment_status: paymentForm.paymentStatus,
        payment_method: paymentForm.paymentMethod,
        payment_reference: paymentForm.paymentReference.trim(),
        payment_notes: paymentForm.paymentNotes.trim(),
      },
      paymentForm.id,
    );
  };

  const handleQuickMarkPaid = (record) => {
    void submitPaymentUpdate(
      {
        payment_status: "Paid",
        payment_method:
          record.normalizedPaymentMethod === "Pay at Pickup"
            ? "Cash"
            : record.normalizedPaymentMethod,
        payment_reference: record.payment_reference || "",
        payment_notes: record.payment_notes || "",
      },
      record.id,
    );
  };

  const handlePrintLedger = () => {
    const printWindow = window.open("", "_blank", "width=1024,height=720");
    if (!printWindow) {
      toast.error("Please allow pop-ups to print the payment ledger.");
      return;
    }

    const rows = filteredRecords
      .map(
        (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.bookingCode}</td>
        <td>${item.customer_name || "Guest Customer"}</td>
        <td>${item.vehicle?.name || "Booked Vehicle"}</td>
        <td>${item.normalizedPaymentMethod}</td>
        <td>${item.normalizedPaymentStatus}</td>
        <td>${formatMoney(item.amount)}</td>
        <td>${formatDate(item.created_at)}</td>
      </tr>`,
      )
      .join("");

    printWindow.document.write(
      `<!doctype html><html><head><title>DriveNow Booking Payments</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}h1{color:#004D40;margin:0 0 6px}p{color:#64748b;margin:0 0 20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:10px;text-align:left;font-size:12px}th{background:#002F28;color:#F5C45E;text-transform:uppercase;font-size:11px}tr:nth-child(even){background:#f8faf9}</style></head><body><h1>DriveNow — Booking Payments Ledger</h1><p>${filteredRecords.length} payment record${filteredRecords.length === 1 ? "" : "s"}</p><table><thead><tr><th>#</th><th>Booking ID</th><th>Customer</th><th>Vehicle</th><th>Method</th><th>Status</th><th>Amount</th><th>Booked Date</th></tr></thead><tbody>${
        rows || '<tr><td colspan="8">No payment records found</td></tr>'
      }</tbody></table></body></html>`,
    );
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  return (
    <div className="min-h-screen space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Booking Finance
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">My Booking Payments</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Review payments for customers who booked vehicles created by your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchPayments(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handlePrintLedger}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Printer size={14} />
            Print Ledger
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                <h2 className="my-0.5 truncate text-2xl font-black leading-none text-slate-800">
                  {stat.value}
                </h2>
                <p className="text-[11px] text-slate-400">{stat.note}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & View Switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search booking ID, rider, phone, car, or txn ID..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={carIdFilter}
            onChange={(event) => {
              setCarIdFilter(event.target.value);
              setCurrentPage(1);
              setLoading(true);
            }}
            aria-label="Filter billing by car"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All My Cars</option>
            {ownedVehicles.map((vehicle) => {
              const vehicleName =
                vehicle.name ||
                [vehicle.brand, vehicle.model].filter(Boolean).join(" ") ||
                vehicle.registration_number ||
                `Car #${vehicle.id}`;
              return (
                <option key={vehicle.id} value={String(vehicle.id)}>
                  {vehicle.registration_number
                    ? `${vehicleName} (${vehicle.registration_number})`
                    : vehicleName}
                </option>
              );
            })}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by payment status"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All Statuses</option>
            {PAYMENT_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(event) => {
              setMethodFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by payment method"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All Methods</option>
            {PAYMENT_METHOD_OPTIONS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 self-end lg:self-auto">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`rounded-lg p-2 transition ${
                viewMode === "table"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <List size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-label="Card view"
              className={`rounded-lg p-2 transition ${
                viewMode === "card"
                  ? "bg-[#004D40] text-white shadow-xs"
                  : "text-slate-500 hover:text-[#004D40]"
              }`}
            >
              <Grid3X3 size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Table / Card Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white py-28">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading booking payments...
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40] text-left">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Booking ID
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Rider & Vehicle
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Amount
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Payment Method
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Payment Status
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Booked On
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {paginatedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center text-sm text-slate-400">
                      No booking payment records match your current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((item) => (
                    <tr key={item.id} className="transition hover:bg-[#F8FAF9]">
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <p className="font-mono text-xs font-extrabold text-[#004D40]">
                          {item.bookingCode}
                        </p>
                        <p className={`mt-1 text-[11px] font-bold ${getTripBadgeClass(item.status)}`}>
                          {item.status}
                        </p>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <p className="font-bold text-slate-800">
                          {item.customer_name || "Guest Customer"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.vehicle?.name || "Booked Vehicle"} · {item.rental_days || 1} day
                          {(item.rental_days || 1) > 1 ? "s" : ""}
                        </p>
                        {item.customer_phone && (
                          <p className="mt-0.5 text-[11px] text-slate-400">{item.customer_phone}</p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <p className="text-sm font-black text-slate-800">{formatMoney(item.amount)}</p>
                        {item.pricing?.deposit > 0 && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Incl. {formatMoney(item.pricing.deposit)} deposit
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                          <CreditCard size={13} className="text-[#004D40]" />
                          {item.normalizedPaymentMethod}
                        </span>
                        {item.payment_reference && (
                          <p className="mt-1 font-mono text-[11px] text-slate-400">
                            Ref: {item.payment_reference}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${getPaymentBadgeClass(
                            item.normalizedPaymentStatus,
                          )}`}
                        >
                          {item.normalizedPaymentStatus}
                        </span>
                        {item.paid_at && item.normalizedPaymentStatus === "Paid" && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            Paid {formatDate(item.paid_at)}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 align-top text-xs font-semibold text-slate-600">
                        {formatDate(item.created_at)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-2">
                          {item.normalizedPaymentStatus !== "Paid" && item.status !== "Cancelled" && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleQuickMarkPaid(item)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <CheckCircle2 size={13} />
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openPaymentModal(item)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-[#004D40] hover:text-[#004D40]"
                          >
                            <Wallet size={13} />
                            Update
                          </button>
                          <Link
                            to={`/admin/orders/${item.id}`}
                            aria-label={`View booking ${item.bookingCode}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#004D40] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                          >
                            <Eye size={13} />
                            View
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {paginatedRecords.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#E2E8E5] bg-white px-6 py-16 text-center text-sm text-slate-400">
              No booking payment records match your current filters.
            </div>
          ) : (
            paginatedRecords.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-mono text-xs font-extrabold text-[#004D40]">
                        {item.bookingCode}
                      </p>
                      <h3 className="mt-1 font-bold text-slate-800">
                        {item.customer_name || "Guest Customer"}
                      </h3>
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${getPaymentBadgeClass(
                        item.normalizedPaymentStatus,
                      )}`}
                    >
                      {item.normalizedPaymentStatus}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-400">Amount</p>
                      <p className="mt-0.5 text-base font-black text-slate-800">
                        {formatMoney(item.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Payment Method</p>
                      <p className="mt-0.5 font-bold text-slate-700">
                        {item.normalizedPaymentMethod}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Vehicle</p>
                      <p className="mt-0.5 truncate font-semibold text-slate-700">
                        {item.vehicle?.name || "Booked Vehicle"}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Booked On</p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {formatDate(item.created_at)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {item.normalizedPaymentStatus !== "Paid" && item.status !== "Cancelled" && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleQuickMarkPaid(item)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 size={13} />
                      Mark Paid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openPaymentModal(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#004D40] hover:text-[#004D40]"
                  >
                    <Wallet size={13} />
                    Update
                  </button>
                  <Link
                    to={`/admin/orders/${item.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#004D40] transition hover:bg-[#004D40] hover:text-white"
                  >
                    <Eye size={13} />
                    View
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white px-5 py-3.5 text-xs">
          <p className="font-semibold text-slate-500">
            Showing {(safePage - 1) * itemsPerPage + 1}–
            {Math.min(safePage * itemsPerPage, filteredRecords.length)} of {filteredRecords.length}{" "}
            records
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                type="button"
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`min-w-8 rounded-lg border px-2.5 py-1.5 font-bold transition ${
                  safePage === page
                    ? "border-[#004D40] bg-[#004D40] text-white"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Update Payment Modal */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="font-mono text-xs font-extrabold text-[#004D40]">
                    {paymentForm.bookingCode}
                  </p>
                  <h2 className="mt-1 text-lg font-black text-slate-800">
                    Update Booking Payment
                  </h2>
                  <p className="text-xs text-slate-500">
                    {paymentForm.customerName} · {formatMoney(paymentForm.amount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close payment modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleModalSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    Payment Status
                  </label>
                  <select
                    value={paymentForm.paymentStatus}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({ ...prev, paymentStatus: event.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  >
                    {PAYMENT_STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    Payment Method
                  </label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({ ...prev, paymentMethod: event.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    Transaction / Receipt Reference
                  </label>
                  <input
                    type="text"
                    value={paymentForm.paymentReference}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({ ...prev, paymentReference: event.target.value }))
                    }
                    placeholder="e.g. UPI-43918274 or REC-102"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    Payment Notes
                  </label>
                  <textarea
                    rows={3}
                    value={paymentForm.paymentNotes}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({ ...prev, paymentNotes: event.target.value }))
                    }
                    placeholder="Optional notes on settlement, deposit adjustment, or refund..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                  />
                </div>

                {paymentForm.paymentStatus === "Overdue" && (
                  <p className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    <AlertCircle size={15} className="shrink-0" />
                    Marking as overdue highlights this booking in pending collections.
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
                  >
                    <CheckCircle2 size={14} />
                    {submitting ? "Saving..." : "Save Payment"}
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

export default Billing;
