import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  Calendar,
  CarFront,
  CheckCircle2,
  ClipboardList,
  Eye,
  Grid3X3,
  List,
  MapPin,
  Phone,
  Printer,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import api from "../../api";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { resolveMediaUrl } from "../../utils/media";

const STATUS_WORKFLOW = [
  "Order Placed",
  "Confirmed",
  "Driver Assigned",
  "Trip in Progress",
  "Completed",
];

const STATUS_DISPLAY = {
  "Order Placed": "New Booking",
  "New Order": "New Booking",
  Confirmed: "Confirmed",
  "Driver Assigned": "Driver Assigned",
  "Trip in Progress": "Trip in Progress",
  Delivery: "Driver Assigned",
  Shipped: "Trip in Progress",
  Completed: "Completed",
  Delivered: "Completed",
  Cancelled: "Cancelled",
};

const PAGE_TITLES = {
  New: {
    heading: "New Bookings",
    subtitle: "Review bookings for vehicles created by your account, verify trip schedules, and dispatch.",
  },
  All: {
    heading: "All Bookings",
    subtitle: "Complete car rental and taxi reservation ledger across all trip stages.",
  },
  Delivery: {
    heading: "Upcoming & Active Rides",
    subtitle: "Monitor assigned chauffeurs, vehicle dispatches, and ongoing trips.",
  },
  Cancelled: {
    heading: "Cancelled Bookings",
    subtitle: "Audit cancelled reservations and review customer cancellation reasons.",
  },
};

const formatBookingId = (booking) =>
  booking.booking_code || booking.booking_id || booking.order_id || `DN-${String(booking.id).padStart(5, "0")}`;

const formatMoney = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const formatDateTime = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case "Order Placed":
    case "New Order":
      return "bg-emerald-50 text-[#004D40] border-emerald-200";
    case "Confirmed":
      return "bg-teal-50 text-[#0F766E] border-teal-200";
    case "Driver Assigned":
    case "Trip in Progress":
    case "Delivery":
    case "Shipped":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Completed":
    case "Delivered":
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
    case "Cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

const isNewStatus = (status) => status === "Order Placed" || status === "New Order";
const isActiveRideStatus = (status) =>
  ["Driver Assigned", "Trip in Progress", "Delivery", "Shipped"].includes(status);
const isCompletedStatus = (status) => status === "Completed" || status === "Delivered";
const canAssignDriver = (status) => status !== "Cancelled" && !isCompletedStatus(status);

const Orders = ({ statusFilter = "All" }) => {
  const { ordersCache, setOrdersCache, invalidateCache } = useAdmin();
  const { user } = useAuth();
  const currentUserId = user?.user_id == null ? "" : String(user.user_id);
  const vehicleOwnerScope = ["New", "All", "Delivery", "Cancelled"].includes(statusFilter);
  const [activeStatus, setActiveStatus] = useState(statusFilter);
  const [fleetVehicles, setFleetVehicles] = useState([]);
  const [carIdFilter, setCarIdFilter] = useState("All");
  const [bookings, setBookings] = useState(() =>
    vehicleOwnerScope ? [] : ordersCache[statusFilter] || [],
  );
  const [allBookings, setAllBookings] = useState(() =>
    vehicleOwnerScope ? [] : ordersCache.All || [],
  );
  const [loading, setLoading] = useState(
    vehicleOwnerScope || !ordersCache[statusFilter],
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("assign");
  const [isHeaderModal, setIsHeaderModal] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [driversLoading, setDriversLoading] = useState(false);
  const [selectedBookingForModal, setSelectedBookingForModal] = useState(null);
  const [modalData, setModalData] = useState({
    bookingId: null,
    bookingCode: "",
    status: "",
    driverId: "",
    driverName: "",
    driverPhone: "",
    vehicleNumber: "",
    reason: "",
  });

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

  const loadBookings = useCallback(
    async (statusToLoad, forceRefresh = false) => {
      if (!forceRefresh && !vehicleOwnerScope && ordersCache[statusToLoad]) {
        setBookings(ordersCache[statusToLoad]);
      } else {
        setLoading(true);
      }

      try {
        const scopeParams = {
          ...(vehicleOwnerScope ? { vehicleMine: true } : {}),
          ...(carIdFilter !== "All" ? { carId: carIdFilter } : {}),
        };
        const [filteredRes, allRes] = await Promise.all([
          api.get(`/orders`, { params: { status: statusToLoad, ...scopeParams } }),
          statusToLoad === "All"
            ? Promise.resolve(null)
            : api.get(`/orders`, { params: { status: "All", ...scopeParams } }),
        ]);

        const list = Array.isArray(filteredRes.data) ? filteredRes.data : [];
        const fullList = statusToLoad === "All"
          ? list
          : (Array.isArray(allRes?.data) ? allRes.data : list);

        setBookings(list);
        setAllBookings(fullList);
        if (!vehicleOwnerScope) {
          setOrdersCache((prev) => ({
            ...prev,
            [statusToLoad]: list,
            All: fullList,
          }));
        }
      } catch (error) {
        console.error("Could not load admin bookings:", error);
        toast.error(error.response?.data?.message || "Failed to load bookings.");
      } finally {
        setLoading(false);
      }
    },
    [carIdFilter, ordersCache, setOrdersCache, vehicleOwnerScope],
  );

  const loadDrivers = useCallback(async () => {
    setDriversLoading(true);
    try {
      const { data } = await api.get("/drivers");
      const list = Array.isArray(data) ? data : [];
      setDrivers(list);
      return list;
    } catch (error) {
      console.error("Could not load drivers:", error);
      toast.error(error.response?.data?.message || "Could not load drivers list.");
      return [];
    } finally {
      setDriversLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!showModal) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !modalSubmitting) {
        setShowModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalSubmitting, showModal]);

  useEffect(() => {
    let active = true;
    api.get("/drivers")
      .then(({ data }) => {
        if (active) setDrivers(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Could not load drivers:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/vehicles")
      .then(({ data }) => {
        if (active) setFleetVehicles(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error("Could not load vehicles for booking filters:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load vehicles for booking filters.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const scopeParams = {
      ...(vehicleOwnerScope ? { vehicleMine: true } : {}),
      ...(carIdFilter !== "All" ? { carId: carIdFilter } : {}),
    };
    Promise.all([
      api.get(`/orders`, { params: { status: activeStatus, ...scopeParams } }),
      activeStatus === "All"
        ? Promise.resolve(null)
        : api.get(`/orders`, { params: { status: "All", ...scopeParams } }),
    ])
      .then(([filteredRes, allRes]) => {
        if (!active) return;
        const list = Array.isArray(filteredRes.data) ? filteredRes.data : [];
        const fullList = activeStatus === "All"
          ? list
          : (Array.isArray(allRes?.data) ? allRes.data : list);
        setBookings(list);
        setAllBookings(fullList);
        if (!vehicleOwnerScope) {
          setOrdersCache((prev) => ({
            ...prev,
            [activeStatus]: list,
            All: fullList,
          }));
        }
      })
      .catch((error) => {
        console.error("Could not load admin bookings:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Failed to load bookings.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeStatus, carIdFilter, setOrdersCache, vehicleOwnerScope]);

  const performStatusUpdate = async (bookingId, updatePayload) => {
    setModalSubmitting(true);
    try {
      await api.put(`/orders/${bookingId}/status`, updatePayload);
      toast.success(`Booking updated to ${STATUS_DISPLAY[updatePayload.status] || updatePayload.status}`);
      invalidateCache("orders");
      invalidateCache("dashboard");
      await Promise.all([loadBookings(activeStatus, true), loadDrivers()]);
      setShowModal(false);
    } catch (error) {
      console.error("Could not update booking status:", error);
      toast.error(error.response?.data?.message || "Failed to update booking status.");
    } finally {
      setModalSubmitting(false);
    }
  };

  const populateAssignModalBooking = useCallback(
    (booking, forcedStatus = null, driverPool = drivers) => {
      if (!booking) {
        setSelectedBookingForModal(null);
        setModalData({
          bookingId: null,
          bookingCode: "",
          status: "Driver Assigned",
          driverId: "",
          driverName: "",
          driverPhone: "",
          vehicleNumber: "",
          reason: "",
        });
        return;
      }

      const matchedDriver = driverPool.find(
        (d) =>
          (booking.driver_id && Number(d.id) === Number(booking.driver_id)) ||
          (booking.driver_name &&
            d.name?.trim().toLowerCase() === booking.driver_name.trim().toLowerCase()),
      );
      const nextStatus =
        forcedStatus || (isActiveRideStatus(booking.status) ? booking.status : "Driver Assigned");

      setSelectedBookingForModal(booking);
      setModalData({
        bookingId: booking.id,
        bookingCode: formatBookingId(booking),
        status: nextStatus,
        driverId: matchedDriver
          ? String(matchedDriver.id)
          : booking.driver_id
            ? String(booking.driver_id)
            : "",
        driverName: booking.driver_name || matchedDriver?.name || "",
        driverPhone: booking.driver_phone || matchedDriver?.phone || "",
        vehicleNumber: booking.vehicle_number || booking.vehicle?.registration_number || "",
        reason: "",
      });
    },
    [drivers],
  );

  const syncModalDriverWithFreshList = useCallback((booking) => {
    if (!booking) return;
    void loadDrivers().then((freshDrivers) => {
      if (!freshDrivers.length) return;
      const freshMatch = freshDrivers.find(
        (d) =>
          (booking.driver_id && Number(d.id) === Number(booking.driver_id)) ||
          (booking.driver_name &&
            d.name?.trim().toLowerCase() === booking.driver_name.trim().toLowerCase()),
      );
      if (!freshMatch) return;
      setModalData((prev) => {
        if (prev.bookingId !== booking.id) return prev;
        return {
          ...prev,
          driverId: prev.driverId || String(freshMatch.id),
          driverName: prev.driverName || freshMatch.name || "",
          driverPhone: prev.driverPhone || freshMatch.phone || "",
        };
      });
    });
  }, [loadDrivers]);

  const openDriverModal = (booking, forcedStatus = null, fromHeader = false) => {
    const isReadOnly = !forcedStatus && !canAssignDriver(booking.status);
    setIsHeaderModal(fromHeader);
    setModalMode(isReadOnly ? "view-driver" : "assign");
    populateAssignModalBooking(booking, forcedStatus);
    setShowModal(true);
    syncModalDriverWithFreshList(booking);
  };

  const handleQuickStatusChange = (booking, nextStatus) => {
    if (nextStatus === "Driver Assigned" || nextStatus === "Trip in Progress") {
      openDriverModal(booking, nextStatus, false);
      return;
    }

    if (nextStatus === "Cancelled") {
      setIsHeaderModal(false);
      setSelectedBookingForModal(booking);
      setModalMode("cancel");
      setModalData({
        bookingId: booking.id,
        bookingCode: formatBookingId(booking),
        status: "Cancelled",
        driverId: "",
        driverName: "",
        driverPhone: "",
        vehicleNumber: "",
        reason: booking.cancellation_reason || "",
      });
      setShowModal(true);
      return;
    }

    void performStatusUpdate(booking.id, { status: nextStatus });
  };

  const selectableDrivers = useMemo(() => {
    const busyIds = new Set();
    const busyNames = new Set();
    for (const item of allBookings) {
      if (item.id === modalData.bookingId) continue;
      if (!isActiveRideStatus(item.status)) continue;
      if (item.driver_id) busyIds.add(Number(item.driver_id));
      if (item.driver_name) busyNames.add(item.driver_name.trim().toLowerCase());
    }

    return drivers.filter((driver) => {
      const isCurrentDriver =
        (modalData.driverId && Number(driver.id) === Number(modalData.driverId)) ||
        (modalData.driverName &&
          driver.name?.trim().toLowerCase() === modalData.driverName.trim().toLowerCase());
      if (isCurrentDriver) return true;
      if (driver.status !== "Active") return false;
      if (driver.availability && driver.availability !== "Available") return false;
      if (busyIds.has(Number(driver.id))) return false;
      if (driver.name && busyNames.has(driver.name.trim().toLowerCase())) return false;
      return true;
    });
  }, [allBookings, drivers, modalData.bookingId, modalData.driverId, modalData.driverName]);

  const selectedDriverDetails = useMemo(() => {
    if (!modalData.driverId && !modalData.driverName) return null;
    return (
      drivers.find(
        (driver) =>
          (modalData.driverId && Number(driver.id) === Number(modalData.driverId)) ||
          (modalData.driverName &&
            driver.name?.trim().toLowerCase() === modalData.driverName.trim().toLowerCase()),
      ) || null
    );
  }, [drivers, modalData.driverId, modalData.driverName]);

  const handleModalSubmit = (event) => {
    event.preventDefault();
    if (!modalData.bookingId) return;

    if (modalData.status === "Cancelled") {
      if (!modalData.reason.trim()) {
        toast.error("Please enter a cancellation reason.");
        return;
      }
      void performStatusUpdate(modalData.bookingId, {
        status: "Cancelled",
        cancellation_reason: modalData.reason.trim(),
      });
      return;
    }

    if (!modalData.driverName.trim() || !modalData.vehicleNumber.trim()) {
      toast.error("Select an available driver and enter the vehicle registration number.");
      return;
    }

    void performStatusUpdate(modalData.bookingId, {
      status: modalData.status,
      driver_id: modalData.driverId ? Number(modalData.driverId) : undefined,
      driver_name: modalData.driverName.trim(),
      driver_phone: modalData.driverPhone.trim(),
      vehicle_number: modalData.vehicleNumber.trim(),
    });
  };

  const filteredBookings = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return bookings.filter((booking) => {
      const paymentMethod = (booking.payment_method || "Pay at Pickup").toLowerCase();
      if (paymentFilter !== "All") {
        if (paymentFilter === "Pay at Pickup" && !paymentMethod.includes("pickup")) return false;
        if (paymentFilter === "Online" && paymentMethod.includes("pickup")) return false;
      }

      if (!query) return true;
      return [
        formatBookingId(booking),
        booking.customer_name,
        booking.customer_email,
        booking.customer_phone,
        booking.vehicle?.name,
        booking.pickup_location,
        booking.drop_location,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [bookings, paymentFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentItems = filteredBookings.slice(startIndex, startIndex + itemsPerPage);

  const summarySource = allBookings.length > 0 ? allBookings : bookings;
  const assignableBookings = useMemo(
    () =>
      [...summarySource]
        .filter((b) => canAssignDriver(b.status))
        .sort((a, b) => Number(Boolean(a.driver_name)) - Number(Boolean(b.driver_name))),
    [summarySource],
  );
  const assignedBookingsList = useMemo(
    () => summarySource.filter((b) => Boolean(b.driver_name)),
    [summarySource],
  );

  const openHeaderAssignedModal = (initialTab = null) => {
    setIsHeaderModal(true);
    const targetTab =
      initialTab || (assignedBookingsList.length > 0 ? "header-assigned" : "assign");

    if (targetTab === "assign") {
      const firstTarget = assignableBookings[0] || null;
      setModalMode("assign");
      populateAssignModalBooking(firstTarget, null);
      setShowModal(true);
      if (firstTarget) {
        syncModalDriverWithFreshList(firstTarget);
      } else {
        void loadDrivers();
      }
      return;
    }

    setModalMode("header-assigned");
    setSelectedBookingForModal(null);
    setShowModal(true);
    void loadDrivers();
  };

  const summaryStats = useMemo(
    () => [
      {
        label: "Total Bookings",
        count: summarySource.length,
        note: "All reservations",
        icon: ClipboardList,
        accent: "from-[#002F28] to-[#004D40]",
      },
      {
        label: "New Requests",
        count: summarySource.filter((b) => isNewStatus(b.status) || b.status === "Confirmed").length,
        note: "Ready for dispatch",
        icon: CheckCircle2,
        accent: "from-[#0F766E] to-[#008577]",
      },
      {
        label: "Active Rides",
        count: summarySource.filter((b) => isActiveRideStatus(b.status)).length,
        note: "Assigned / ongoing",
        icon: Truck,
        accent: "from-[#D4A017] to-amber-600",
      },
      {
        label: "Completed",
        count: summarySource.filter((b) => isCompletedStatus(b.status)).length,
        note: "Trips finished",
        icon: CarFront,
        accent: "from-[#1AA728] to-emerald-600",
      },
      {
        label: "Cancelled",
        count: summarySource.filter((b) => b.status === "Cancelled").length,
        note: "Closed bookings",
        icon: XCircle,
        accent: "from-rose-500 to-red-600",
      },
    ],
    [summarySource],
  );

  const handlePrintTable = () => {
    const printWindow = window.open("", "", "width=1100,height=750");
    if (!printWindow) return;

    const rows = filteredBookings
      .map(
        (booking, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${formatBookingId(booking)}</td>
        <td>${booking.customer_name || "Guest Customer"} (${booking.customer_phone || "—"})</td>
        <td>${booking.vehicle?.name || "Booked Vehicle"}</td>
        <td>${booking.pickup_location || "—"} → ${booking.drop_location || "—"}</td>
        <td>${formatMoney(booking.total_amount)}</td>
        <td>${booking.driver_name ? `${booking.driver_name}${booking.driver_phone ? ` (${booking.driver_phone})` : ""}` : "Not Assigned"}</td>
        <td>${STATUS_DISPLAY[booking.status] || booking.status}</td>
        <td>${formatDateTime(booking.pickup_at)}</td>
      </tr>`,
      )
      .join("");

    printWindow.document.write(
      `<!doctype html><html><head><title>DriveNow Bookings Report</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}h1{color:#004D40;margin:0 0 6px}p{color:#64748b;margin:0 0 20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:10px;text-align:left;font-size:12px}th{background:#002F28;color:#F5C45E;text-transform:uppercase;font-size:11px}tr:nth-child(even){background:#f8faf9}</style></head><body><h1>DriveNow — ${
        PAGE_TITLES[activeStatus]?.heading || "Bookings Report"
      }</h1><p>${filteredBookings.length} booking${filteredBookings.length === 1 ? "" : "s"}</p><table><thead><tr><th>#</th><th>Booking ID</th><th>Customer</th><th>Vehicle</th><th>Route</th><th>Fare</th><th>Assigned Driver</th><th>Status</th><th>Pickup</th></tr></thead><tbody>${
        rows || '<tr><td colspan="9">No bookings found</td></tr>'
      }</tbody></table></body></html>`,
    );
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  const pageHeader = PAGE_TITLES[activeStatus] || PAGE_TITLES.All;

  return (
    <div className="min-h-screen space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Intro Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            Booking Operations
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{pageHeader.heading}</h1>
          <p className="mt-1 text-sm text-emerald-100/85">{pageHeader.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadBookings(activeStatus, true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => openHeaderAssignedModal()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#F5C45E]/45 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-sm transition hover:bg-white/25"
          >
            <UserCheck size={14} className="text-[#F5C45E]" />
            Assigned Driver
            {assignedBookingsList.length > 0 && (
              <span className="rounded-full bg-[#F5C45E] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#002F28]">
                {assignedBookingsList.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrintTable}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Printer size={14} />
            Print Report
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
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
              <div>
                <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                <h3 className="my-0.5 text-2xl font-black leading-none text-slate-800">
                  {stat.count}
                </h3>
                <p className="text-[11px] text-slate-400">{stat.note}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search booking ID, rider, phone, car, or route..."
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#004D40] focus:bg-white"
            />
          </div>

          <select
            value={carIdFilter}
            onChange={(event) => {
              setCarIdFilter(event.target.value);
              setCurrentPage(1);
              setLoading(true);
            }}
            aria-label="Filter bookings by car"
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
            value={activeStatus}
            onChange={(event) => {
              setActiveStatus(event.target.value);
              setCurrentPage(1);
              setLoading(true);
            }}
            aria-label="Filter bookings by workflow stage"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="New">New Bookings</option>
            <option value="All">All Bookings</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Delivery">Upcoming & Active</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(event) => {
              setPaymentFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter bookings by payment type"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All Payments</option>
            <option value="Pay at Pickup">Pay at Pickup</option>
            <option value="Online">Online Paid</option>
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

      {/* Table or Card View */}
      {viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40] text-left">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Booking ID
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Rider
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Vehicle & Trip
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Schedule
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Total Fare
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Assigned Driver
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Status
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm font-semibold text-slate-400">
                      Loading bookings...
                    </td>
                  </tr>
                ) : currentItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-14 text-center">
                      <CarFront size={32} className="mx-auto text-slate-300" />
                      <p className="mt-3 text-sm font-bold text-slate-600">
                        No bookings found in this view.
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Switch filters above or wait for new customer reservations.
                      </p>
                    </td>
                  </tr>
                ) : (
                  currentItems.map((booking) => {
                    const vehicleImg = booking.vehicle?.image
                      ? resolveMediaUrl(booking.vehicle.image)
                      : "";
                    const currentWorkflowOptions = Array.from(
                      new Set([...STATUS_WORKFLOW, "Cancelled", booking.status]),
                    );

                    return (
                      <tr
                        key={booking.id}
                        className="transition-colors hover:bg-[#F8FAF9]"
                      >
                        <td className="whitespace-nowrap px-5 py-4 align-top">
                          <Link
                            to={`/admin/orders/${booking.id}`}
                            className="text-xs font-black tracking-wide text-[#004D40] hover:underline"
                          >
                            {formatBookingId(booking)}
                          </Link>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatDateTime(booking.created_at)}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-extrabold text-[#004D40]">
                              {(booking.customer_name || "G").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800">
                                {booking.customer_name || "Guest Customer"}
                              </p>
                              <p className="text-xs text-slate-500">
                                {booking.customer_phone || booking.customer_email || "—"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div className="flex items-start gap-3">
                            {vehicleImg ? (
                              <img
                                src={vehicleImg}
                                alt={booking.vehicle?.name || "Vehicle"}
                                className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                                <CarFront size={18} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-800">
                                {booking.vehicle?.name || "Booked Vehicle"}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin size={12} className="shrink-0 text-[#0F766E]" />
                                <span className="truncate max-w-[210px]">
                                  {booking.pickup_location || "—"} → {booking.drop_location || "—"}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-slate-600">
                          <p className="font-semibold text-slate-800">
                            {formatDateTime(booking.pickup_at)}
                          </p>
                          <p className="mt-0.5 text-slate-400">
                            to {formatDateTime(booking.return_at)}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          <p className="text-sm font-black text-slate-800">
                            {formatMoney(booking.total_amount)}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                            {booking.rental_days || 1} day{(booking.rental_days || 1) > 1 ? "s" : ""} ·{" "}
                            {booking.payment_method || "Pay at Pickup"}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          {booking.driver_name ? (
                            <button
                              type="button"
                              onClick={() => openDriverModal(booking)}
                              className="group flex w-full max-w-[210px] cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left transition hover:border-[#004D40] hover:bg-emerald-50"
                              title={canAssignDriver(booking.status) ? "Click to view or change assigned driver" : "Click to view assigned driver details"}
                            >
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#004D40] text-white">
                                <UserCheck size={14} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#004D40]">
                                  {booking.driver_name}
                                </p>
                                <p className="truncate text-[10px] font-semibold text-slate-500">
                                  {booking.driver_phone || booking.vehicle_number || (canAssignDriver(booking.status) ? "Click to change" : "Assigned")}
                                </p>
                              </div>
                            </button>
                          ) : canAssignDriver(booking.status) ? (
                            <button
                              type="button"
                              onClick={() => openDriverModal(booking)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#004D40]/25 bg-[#F8FAF9] px-3 py-2 text-xs font-extrabold text-[#004D40] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                            >
                              <UserPlus size={14} />
                              Assign Driver
                            </button>
                          ) : (
                            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                              Not Assigned
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          <select
                            value={booking.status}
                            onChange={(event) => handleQuickStatusChange(booking, event.target.value)}
                            aria-label={`Change status for ${formatBookingId(booking)}`}
                            className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none transition ${getStatusBadgeClasses(
                              booking.status,
                            )}`}
                          >
                            {currentWorkflowOptions.map((optionStatus) => (
                              <option key={optionStatus} value={optionStatus}>
                                {STATUS_DISPLAY[optionStatus] || optionStatus}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/admin/orders/${booking.id}`}
                              state={{ autoPrint: true }}
                              aria-label={`Print booking ${formatBookingId(booking)}`}
                              title="Print booking"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#004D40] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                            >
                              <Printer size={15} />
                            </Link>
                            <Link
                              to={`/admin/orders/${booking.id}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#004D40] shadow-xs transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                            >
                              <Eye size={14} />
                              Details
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 px-5 py-4">
            <p className="text-xs font-semibold text-slate-500">
              Showing {filteredBookings.length === 0 ? 0 : startIndex + 1} to{" "}
              {Math.min(startIndex + itemsPerPage, filteredBookings.length)} of{" "}
              {filteredBookings.length} bookings
            </p>
            <div className="flex items-center gap-3">
              <select
                value={itemsPerPage}
                onChange={(event) => {
                  setItemsPerPage(Number(event.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={safePage === 1}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="px-2 text-xs font-bold text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={safePage >= totalPages}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {loading ? (
            <div className="col-span-full rounded-2xl border border-[#E2E8E5] bg-white p-10 text-center text-sm font-semibold text-slate-400">
              Loading bookings...
            </div>
          ) : currentItems.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#E2E8E5] bg-white p-10 text-center text-sm font-semibold text-slate-400">
              No bookings found.
            </div>
          ) : (
            currentItems.map((booking) => (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Booking Ref
                      </p>
                      <h3 className="mt-0.5 text-sm font-black text-[#004D40]">
                        {formatBookingId(booking)}
                      </h3>
                    </div>
                    <span
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${getStatusBadgeClasses(
                        booking.status,
                      )}`}
                    >
                      {STATUS_DISPLAY[booking.status] || booking.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 text-sm">
                    <div>
                      <p className="font-bold text-slate-800">{booking.vehicle?.name || "Vehicle"}</p>
                      <p className="text-xs text-slate-500">
                        {booking.customer_name} · {booking.customer_phone || "—"}
                      </p>
                    </div>
                    <p className="flex items-start gap-2 text-xs text-slate-600">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[#0F766E]" />
                      <span>
                        {booking.pickup_location || "—"} → {booking.drop_location || "—"}
                      </span>
                    </p>
                    <p className="flex items-start gap-2 text-xs text-slate-600">
                      <Calendar size={14} className="mt-0.5 shrink-0 text-[#D4A017]" />
                      <span>
                        {formatDateTime(booking.pickup_at)} — {formatDateTime(booking.return_at)}
                      </span>
                    </p>
                    <div className="pt-1">
                      {booking.driver_name ? (
                        <button
                          type="button"
                          onClick={() => openDriverModal(booking)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left transition hover:border-[#004D40]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <UserCheck size={14} className="shrink-0 text-[#004D40]" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-[#004D40]">
                                {booking.driver_name}
                              </p>
                              <p className="truncate text-[10px] font-semibold text-slate-500">
                                {booking.driver_phone || booking.vehicle_number || "Assigned Driver"}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-[#004D40]">
                            {canAssignDriver(booking.status) ? "Change" : "View"}
                          </span>
                        </button>
                      ) : canAssignDriver(booking.status) ? (
                        <button
                          type="button"
                          onClick={() => openDriverModal(booking)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#004D40]/25 bg-[#F8FAF9] px-3 py-2 text-xs font-extrabold text-[#004D40] transition hover:border-[#004D40] hover:bg-[#004D40] hover:text-white"
                        >
                          <UserPlus size={14} />
                          Assign Driver
                        </button>
                      ) : (
                        <p className="text-xs font-semibold text-slate-400">
                          Driver: Not Assigned
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-[11px] text-slate-400">Total Fare</p>
                    <p className="text-base font-black text-slate-800">
                      {formatMoney(booking.total_amount)}
                    </p>
                  </div>
                  <Link
                    to={`/admin/orders/${booking.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#002F28]"
                  >
                    <Eye size={14} />
                    Manage
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Dispatch / Assigned Driver / Cancellation Modal */}
      {showModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="orders-modal-title"
          >
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => !modalSubmitting && setShowModal(false)}
            />
            <div className="relative my-auto flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div
                className={`flex shrink-0 items-start justify-between p-6 text-white ${
                  modalMode === "cancel"
                    ? "bg-rose-600"
                    : "bg-gradient-to-r from-[#002F28] to-[#004D40]"
                }`}
              >
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#F5C45E]">
                    {modalMode === "header-assigned"
                      ? "Booking Dispatch"
                      : modalData.bookingCode || "Dispatch Driver"}
                  </p>
                  <h3 id="orders-modal-title" className="mt-1 text-lg font-extrabold">
                    {modalMode === "cancel"
                      ? "Cancel Booking"
                      : modalMode === "header-assigned"
                        ? "Assigned Drivers Overview"
                        : modalMode === "view-driver"
                          ? "Assigned Driver Details"
                          : selectedBookingForModal?.driver_name
                            ? "Update Assigned Driver"
                            : "Assign Driver"}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={modalSubmitting}
                  onClick={() => setShowModal(false)}
                  aria-label="Close popup"
                  className="cursor-pointer rounded-lg p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              {isHeaderModal && modalMode !== "cancel" && modalMode !== "view-driver" && (
                <div className="flex shrink-0 gap-2 border-b border-slate-100 bg-[#F8FAF9] px-6 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode("header-assigned");
                      setSelectedBookingForModal(null);
                    }}
                    className={`flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      modalMode === "header-assigned"
                        ? "bg-[#004D40] text-white shadow-xs"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#004D40]"
                    }`}
                  >
                    Assigned List ({assignedBookingsList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextTarget =
                        selectedBookingForModal || assignableBookings[0] || null;
                      setModalMode("assign");
                      populateAssignModalBooking(nextTarget, null);
                      if (nextTarget) syncModalDriverWithFreshList(nextTarget);
                    }}
                    className={`flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      modalMode === "assign"
                        ? "bg-[#004D40] text-white shadow-xs"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#004D40]"
                    }`}
                  >
                    Assign Driver ({assignableBookings.length})
                  </button>
                </div>
              )}

              {modalMode === "header-assigned" ? (
                <div className="space-y-3 overflow-y-auto p-6">
                  {assignedBookingsList.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAF9] px-5 py-10 text-center">
                      <UserPlus size={28} className="mx-auto text-slate-300" />
                      <p className="mt-3 text-sm font-bold text-slate-700">
                        No drivers assigned yet
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Assign a chauffeur to any open booking to track trips here.
                      </p>
                      {assignableBookings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const firstTarget = assignableBookings[0];
                            setModalMode("assign");
                            populateAssignModalBooking(firstTarget, null);
                            syncModalDriverWithFreshList(firstTarget);
                          }}
                          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#002F28]"
                        >
                          <UserPlus size={14} />
                          Assign Driver Now
                        </button>
                      )}
                    </div>
                  ) : (
                    assignedBookingsList.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-4 transition hover:border-[#004D40]/30"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-black text-[#004D40]">
                                {formatBookingId(item)}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClasses(
                                  item.status,
                                )}`}
                              >
                                {STATUS_DISPLAY[item.status] || item.status}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-extrabold text-slate-800">
                              {item.driver_name}
                              {item.driver_phone ? (
                                <span className="ml-2 text-xs font-semibold text-slate-500">
                                  · {item.driver_phone}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {canAssignDriver(item.status) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setModalMode("assign");
                                  populateAssignModalBooking(item, null);
                                  syncModalDriverWithFreshList(item);
                                }}
                                className="cursor-pointer rounded-lg bg-[#004D40] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#002F28]"
                              >
                                Change
                              </button>
                            )}
                            <Link
                              to={`/admin/orders/${item.id}`}
                              onClick={() => setShowModal(false)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#004D40] transition hover:border-[#004D40]"
                            >
                              Details
                            </Link>
                          </div>
                        </div>

                        <div className="mt-2.5 grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-2">
                          <p className="truncate">
                            <span className="font-semibold text-slate-700">Rider:</span>{" "}
                            {item.customer_name || "Guest Customer"}
                          </p>
                          <p className="truncate">
                            <span className="font-semibold text-slate-700">Vehicle:</span>{" "}
                            {item.vehicle?.name || "Vehicle"}
                            {item.vehicle_number ? ` (${item.vehicle_number})` : ""}
                          </p>
                          <p className="truncate sm:col-span-2">
                            <span className="font-semibold text-slate-700">Route:</span>{" "}
                            {item.pickup_location || "—"} → {item.drop_location || "—"}
                          </p>
                        </div>
                      </div>
                    ))
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="w-full cursor-pointer rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : modalMode === "view-driver" ? (
                <div className="space-y-4 overflow-y-auto p-6">
                  {selectedBookingForModal && (
                    <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-800">
                          {selectedBookingForModal.customer_name || "Guest Customer"}
                        </p>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusBadgeClasses(
                            selectedBookingForModal.status,
                          )}`}
                        >
                          {STATUS_DISPLAY[selectedBookingForModal.status] ||
                            selectedBookingForModal.status}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        {selectedBookingForModal.vehicle?.name || "Vehicle"} ·{" "}
                        {selectedBookingForModal.pickup_location || "—"} →{" "}
                        {selectedBookingForModal.drop_location || "—"}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    {selectedDriverDetails?.portrait ? (
                      <img
                        src={resolveMediaUrl(selectedDriverDetails.portrait)}
                        alt={modalData.driverName}
                        className="h-12 w-12 shrink-0 rounded-xl border border-emerald-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#004D40] text-base font-black text-white">
                        {(modalData.driverName || "D").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Assigned Chauffeur
                      </p>
                      <p className="truncate text-base font-black text-[#002F28]">
                        {modalData.driverName || "—"}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                        {selectedDriverDetails?.driverCode && (
                          <span className="font-mono text-[#004D40]">
                            {selectedDriverDetails.driverCode}
                          </span>
                        )}
                        {modalData.driverPhone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone size={12} className="text-[#004D40]" />
                            {modalData.driverPhone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-bold uppercase tracking-wider text-slate-400">
                        Vehicle Number
                      </p>
                      <p className="mt-1 font-extrabold text-slate-800">
                        {modalData.vehicleNumber || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="font-bold uppercase tracking-wider text-slate-400">
                        Pickup Schedule
                      </p>
                      <p className="mt-1 font-extrabold text-slate-800">
                        {formatDateTime(selectedBookingForModal?.pickup_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="flex-1 cursor-pointer rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Close
                    </button>
                    {selectedBookingForModal && (
                      <Link
                        to={`/admin/orders/${selectedBookingForModal.id}`}
                        onClick={() => setShowModal(false)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#004D40] py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#002F28]"
                      >
                        <Eye size={14} />
                        View Booking
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleModalSubmit} className="space-y-4 overflow-y-auto p-6">
                  {isHeaderModal && modalMode === "assign" && (
                    <div>
                      <label
                        htmlFor="header-assign-booking-select"
                        className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                      >
                        Select Booking
                      </label>
                      {assignableBookings.length === 0 ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                          No open bookings available for driver assignment right now.
                        </div>
                      ) : (
                        <select
                          id="header-assign-booking-select"
                          required
                          value={modalData.bookingId ? String(modalData.bookingId) : ""}
                          onChange={(event) => {
                            const chosenBooking = assignableBookings.find(
                              (b) => String(b.id) === event.target.value,
                            );
                            if (chosenBooking) {
                              populateAssignModalBooking(chosenBooking, null);
                              syncModalDriverWithFreshList(chosenBooking);
                            }
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                        >
                          {assignableBookings.map((item) => (
                            <option key={item.id} value={String(item.id)}>
                              {formatBookingId(item)} — {item.customer_name || "Guest"} (
                              {item.driver_name ? `Driver: ${item.driver_name}` : "Unassigned"})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {selectedBookingForModal && modalMode === "assign" && (
                    <div className="rounded-2xl border border-[#E2E8E5] bg-[#F8FAF9] p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-800">
                          {selectedBookingForModal.customer_name || "Guest Customer"}
                          {selectedBookingForModal.customer_phone
                            ? ` · ${selectedBookingForModal.customer_phone}`
                            : ""}
                        </p>
                        <span className="font-bold text-[#004D40]">
                          {formatMoney(selectedBookingForModal.total_amount)}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-slate-600">
                        <CarFront size={13} className="shrink-0 text-[#0F766E]" />
                        <span className="truncate">
                          {selectedBookingForModal.vehicle?.name || "Booked Vehicle"} ·{" "}
                          {selectedBookingForModal.pickup_location || "—"} →{" "}
                          {selectedBookingForModal.drop_location || "—"}
                        </span>
                      </p>
                    </div>
                  )}

                  {modalMode === "cancel" ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Cancellation Reason
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={modalData.reason}
                        onChange={(event) =>
                          setModalData((prev) => ({ ...prev, reason: event.target.value }))
                        }
                        placeholder="Explain why this booking is being cancelled..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-medium outline-none focus:border-rose-500 focus:bg-white"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label
                          htmlFor="assign-status-select"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Trip Status
                        </label>
                        <select
                          id="assign-status-select"
                          value={modalData.status}
                          onChange={(event) =>
                            setModalData((prev) => ({ ...prev, status: event.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                        >
                          <option value="Driver Assigned">Driver Assigned</option>
                          <option value="Trip in Progress">Trip in Progress</option>
                        </select>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label
                            htmlFor="assign-driver-select"
                            className="block text-xs font-bold uppercase tracking-wider text-slate-500"
                          >
                            Select Available Driver
                          </label>
                          <span className="text-[11px] font-semibold text-[#004D40]">
                            {driversLoading ? "Refreshing..." : `${selectableDrivers.length} available`}
                          </span>
                        </div>
                        <select
                          id="assign-driver-select"
                          required
                          value={modalData.driverId || ""}
                          onChange={(event) => {
                            const selectedId = event.target.value;
                            const chosen = selectableDrivers.find(
                              (d) => String(d.id) === selectedId,
                            );
                            setModalData((prev) => ({
                              ...prev,
                              driverId: selectedId,
                              driverName: chosen?.name || "",
                              driverPhone: chosen?.phone || "",
                            }));
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                        >
                          <option value="">
                            {driversLoading && drivers.length === 0
                              ? "Loading drivers..."
                              : selectableDrivers.length === 0
                                ? "No available drivers right now"
                                : "Choose an available driver..."}
                          </option>
                          {selectableDrivers.map((driver) => (
                            <option key={driver.id} value={String(driver.id)}>
                              {driver.name} ({driver.driverCode || `DRV-${driver.id}`})
                              {driver.phone ? ` · ${driver.phone}` : ""}
                            </option>
                          ))}
                        </select>
                        {!driversLoading && selectableDrivers.length === 0 && (
                          <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                            All active drivers are currently assigned or unavailable.{" "}
                            <Link to="/admin/drivers" className="text-[#004D40] underline">
                              Manage drivers
                            </Link>
                          </p>
                        )}
                      </div>

                      {selectedDriverDetails && (
                        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                          {selectedDriverDetails.portrait ? (
                            <img
                              src={resolveMediaUrl(selectedDriverDetails.portrait)}
                              alt={selectedDriverDetails.name}
                              className="h-10 w-10 shrink-0 rounded-lg border border-emerald-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#004D40] text-xs font-black text-white">
                              {selectedDriverDetails.name?.charAt(0)?.toUpperCase() || "D"}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="truncate font-extrabold text-[#002F28]">
                              {selectedDriverDetails.name} ·{" "}
                              <span className="font-mono text-[#004D40]">
                                {selectedDriverDetails.driverCode || `DRV-${selectedDriverDetails.id}`}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-slate-600">
                              {selectedDriverDetails.designation || "Professional Chauffeur"}
                              {selectedDriverDetails.city ? ` · ${selectedDriverDetails.city}` : ""}
                            </p>
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="assign-driver-phone"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Driver Contact Phone
                        </label>
                        <input
                          id="assign-driver-phone"
                          type="text"
                          value={modalData.driverPhone}
                          onChange={(event) =>
                            setModalData((prev) => ({ ...prev, driverPhone: event.target.value }))
                          }
                          placeholder="e.g. +91 98765 43210"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="assign-vehicle-number"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                          Vehicle Registration Number
                        </label>
                        <input
                          id="assign-vehicle-number"
                          required
                          type="text"
                          value={modalData.vehicleNumber}
                          onChange={(event) =>
                            setModalData((prev) => ({ ...prev, vehicleNumber: event.target.value }))
                          }
                          placeholder="e.g. TN 23 AB 4567"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                        />
                      </div>
                    </>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      disabled={modalSubmitting}
                      onClick={() => setShowModal(false)}
                      className="flex-1 cursor-pointer rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={modalSubmitting}
                      className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-extrabold text-white shadow-sm transition disabled:opacity-60 ${
                        modalMode === "cancel"
                          ? "bg-rose-600 hover:bg-rose-700"
                          : "bg-[#004D40] hover:bg-[#002F28]"
                      }`}
                    >
                      {modalSubmitting
                        ? "Saving..."
                        : modalMode === "cancel"
                          ? "Confirm Cancel"
                          : "Save Driver Assignment"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default Orders;
