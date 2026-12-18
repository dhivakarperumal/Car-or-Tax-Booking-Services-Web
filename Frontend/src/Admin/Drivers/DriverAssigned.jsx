import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  CalendarDays,
  CarFront,
  CheckCircle2,
  Clock,
  Eye,
  Grid3X3,
  List,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import api from "../../api";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { resolveMediaUrl } from "../../utils/media";

const ACTIVE_RIDE_STATUSES = new Set([
  "Driver Assigned",
  "Trip in Progress",
  "Delivery",
  "Shipped",
]);

const PENDING_DISPATCH_STATUSES = new Set(["Order Placed", "New Order", "Confirmed"]);

const formatBookingCode = (booking) =>
  booking?.booking_id || booking?.order_id || `DN-${String(booking?.id || "").padStart(5, "0")}`;

const formatDateTime = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function DriverAssigned() {
  const { invalidateCache } = useAdmin();
  const [drivers, setDrivers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [assignmentFilter, setAssignmentFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [driversRes, ordersRes] = await Promise.all([
        api.get("/drivers", { params: { mine: true } }),
        api.get("/orders", { params: { status: "All" } }),
      ]);
      setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
      setBookings(Array.isArray(ordersRes.data) ? ordersRes.data : []);
    } catch (error) {
      console.error("Failed to load driver assignments:", error);
      toast.error(error.response?.data?.message || "Could not load driver assignment status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/drivers", { params: { mine: true } }),
      api.get("/orders", { params: { status: "All" } }),
    ])
      .then(([driversRes, ordersRes]) => {
        if (!active) return;
        setDrivers(Array.isArray(driversRes.data) ? driversRes.data : []);
        setBookings(Array.isArray(ordersRes.data) ? ordersRes.data : []);
      })
      .catch((error) => {
        console.error("Failed to load driver assignments:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load driver assignment status.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const driverRows = useMemo(() => {
    const activeBookings = bookings.filter((b) => ACTIVE_RIDE_STATUSES.has(b.status));

    return drivers.map((driver) => {
      const driverNameKey = driver.name?.trim().toLowerCase() || "";
      const activeBooking = activeBookings.find(
        (b) =>
          (b.driver_id && Number(b.driver_id) === Number(driver.id)) ||
          (driverNameKey &&
            b.driver_name &&
            b.driver_name.trim().toLowerCase() === driverNameKey),
      );

      const isOnTrip =
        Boolean(activeBooking) ||
        driver.availability === "On Trip" ||
        driver.availability === "Busy";
      const isAvailable =
        !isOnTrip && driver.status === "Active" && driver.availability === "Available";

      const assignmentState = isOnTrip
        ? "Assigned"
        : isAvailable
          ? "Not Assigned"
          : "Unavailable";

      return {
        ...driver,
        activeBooking: activeBooking || null,
        assignmentState,
      };
    });
  }, [bookings, drivers]);

  const pendingBookings = useMemo(
    () => bookings.filter((b) => PENDING_DISPATCH_STATUSES.has(b.status)),
    [bookings],
  );

  const counts = useMemo(() => {
    const assigned = driverRows.filter((d) => d.assignmentState === "Assigned").length;
    const notAssigned = driverRows.filter((d) => d.assignmentState === "Not Assigned").length;
    const unavailable = driverRows.filter((d) => d.assignmentState === "Unavailable").length;
    return {
      all: driverRows.length,
      assigned,
      notAssigned,
      unavailable,
    };
  }, [driverRows]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return driverRows.filter((row) => {
      if (assignmentFilter !== "All" && row.assignmentState !== assignmentFilter) {
        return false;
      }
      if (!query) return true;
      return [
        row.name,
        row.driverCode,
        row.phone,
        row.city,
        row.activeBooking ? formatBookingCode(row.activeBooking) : "",
        row.activeBooking?.customer_name,
        row.activeBooking?.pickup_location,
        row.activeBooking?.drop_location,
        row.activeBooking?.vehicle_number,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });
  }, [assignmentFilter, driverRows, search]);

  const openAssignModal = (driver) => {
    setSelectedDriver(driver);
    const firstPending = pendingBookings[0] || null;
    setSelectedBookingId(firstPending ? String(firstPending.id) : "");
    setVehicleNumber(
      firstPending?.vehicle_number || firstPending?.vehicle?.registration_number || "",
    );
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (event) => {
    event.preventDefault();
    if (!selectedDriver || !selectedBookingId || !vehicleNumber.trim()) {
      toast.error("Select a booking and enter the vehicle registration number.");
      return;
    }

    setSubmitting(true);
    try {
      await api.put(`/orders/${selectedBookingId}/status`, {
        status: "Driver Assigned",
        driver_id: Number(selectedDriver.id),
        driver_name: selectedDriver.name,
        driver_phone: selectedDriver.phone || "",
        vehicle_number: vehicleNumber.trim(),
      });
      toast.success(`${selectedDriver.name} assigned to booking.`);
      invalidateCache("orders");
      invalidateCache("dashboard");
      setAssignModalOpen(false);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not assign driver.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReleaseDriver = async (row) => {
    if (!row.activeBooking) return;
    if (
      !window.confirm(
        `Mark booking ${formatBookingCode(row.activeBooking)} as Completed and release ${row.name}?`,
      )
    ) {
      return;
    }
    try {
      await api.put(`/orders/${row.activeBooking.id}/status`, { status: "Completed" });
      toast.success(`${row.name} is now Available.`);
      invalidateCache("orders");
      invalidateCache("dashboard");
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not complete trip.");
    }
  };

  const summaryCards = [
    {
      key: "All",
      label: "My Drivers",
      count: counts.all,
      note: "Created by your account",
      icon: Users,
      accent: "from-[#002F28] to-[#004D40]",
    },
    {
      key: "Assigned",
      label: "Assigned",
      count: counts.assigned,
      note: "Currently on trip",
      icon: UserCheck,
      accent: "from-[#D4A017] to-amber-600",
    },
    {
      key: "Not Assigned",
      label: "Not Assigned",
      count: counts.notAssigned,
      note: "Available for dispatch",
      icon: CheckCircle2,
      accent: "from-[#0F766E] to-[#1AA728]",
    },
    {
      key: "Unavailable",
      label: "Off Duty / Leave",
      count: counts.unavailable,
      note: "Not active for trips",
      icon: UserMinus,
      accent: "from-slate-600 to-slate-800",
    },
  ];

  const getStateBadge = (state) => {
    switch (state) {
      case "Assigned":
        return "border-amber-200 bg-amber-50 text-amber-800";
      case "Not Assigned":
        return "border-emerald-200 bg-emerald-50 text-emerald-700";
      default:
        return "border-slate-200 bg-slate-100 text-slate-600";
    }
  };

  return (
    <div className="min-h-screen space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
            My Drivers &amp; Employees
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Driver Assigned Status</h1>
          <p className="mt-1 text-sm text-emerald-100/85">
            Track assignments for drivers created by your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <Link
            to="/admin/orders/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <CarFront size={14} />
            New Bookings ({pendingBookings.length})
          </Link>
        </div>
      </div>

      {/* KPI Filter Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const active = assignmentFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setAssignmentFilter(card.key)}
              className={`flex items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:shadow-md ${
                active
                  ? "border-[#004D40] ring-2 ring-[#004D40]/15"
                  : "border-[#E2E8E5]"
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${card.accent} text-white shadow-md`}
              >
                <Icon size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                <h2 className="my-0.5 text-2xl font-black leading-none text-slate-800">
                  {card.count}
                </h2>
                <p className="text-[11px] text-slate-400">{card.note}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & View Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8E5] bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search driver, code, booking ID, route..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
            />
          </div>

          <select
            value={assignmentFilter}
            onChange={(event) => setAssignmentFilter(event.target.value)}
            aria-label="Filter drivers by assignment status"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-[#004D40]"
          >
            <option value="All">All Drivers ({counts.all})</option>
            <option value="Assigned">Assigned ({counts.assigned})</option>
            <option value="Not Assigned">Not Assigned ({counts.notAssigned})</option>
            <option value="Unavailable">Off Duty / Leave ({counts.unavailable})</option>
          </select>
        </div>

        <div className="flex items-center gap-1 self-end rounded-xl border border-slate-200 bg-slate-50 p-1 lg:self-auto">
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

      {/* Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[#E2E8E5] bg-white py-28">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Loading Driver Assignments...
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-[#002F28] to-[#004D40]">
                  <th className="px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Driver
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Assignment Status
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Assigned Booking &amp; Route
                  </th>
                  <th className="px-4 py-4 text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Trip Schedule / Vehicle
                  </th>
                  <th className="px-5 py-4 text-right text-[11px] font-bold uppercase tracking-wider text-[#F5C45E]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center text-sm text-slate-400">
                      No drivers created by your account match this assignment filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const img = row.portrait ? resolveMediaUrl(row.portrait) : "";
                    const booking = row.activeBooking;
                    return (
                      <tr key={row.id} className="hover:bg-[#F8FAF9]">
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-3">
                            {img ? (
                              <img
                                src={img}
                                alt={row.name}
                                className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-black text-[#004D40]">
                                {row.name?.charAt(0)?.toUpperCase() || "D"}
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-slate-800">{row.name}</p>
                              <p className="font-mono text-[11px] font-bold text-[#004D40]">
                                {row.driverCode || `DRV-${row.id}`}
                              </p>
                              {row.phone && (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                  <Phone size={11} /> {row.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top">
                          <span
                            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${getStateBadge(
                              row.assignmentState,
                            )}`}
                          >
                            {row.assignmentState}
                          </span>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {row.availability || "Available"} · {row.status}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          {booking ? (
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-extrabold text-[#004D40]">
                                  {formatBookingCode(booking)}
                                </span>
                                <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  {booking.status}
                                </span>
                              </div>
                              <p className="mt-1 text-xs font-bold text-slate-700">
                                Rider: {booking.customer_name}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin size={12} className="shrink-0 text-[#0F766E]" />
                                <span className="truncate max-w-xs">
                                  {booking.pickup_location || "—"} → {booking.drop_location || "—"}
                                </span>
                              </p>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-400">
                              <p className="font-semibold text-slate-500">No active ride assigned</p>
                              <p className="mt-0.5">
                                {row.city || "Chennai"} · {row.completedTrips || 0} completed trips
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 align-top text-xs">
                          {booking ? (
                            <div>
                              <p className="font-bold text-slate-800">
                                {booking.vehicle?.name || "Vehicle"}{" "}
                                {booking.vehicle_number ? `(${booking.vehicle_number})` : ""}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-slate-500">
                                <CalendarDays size={12} /> {formatDateTime(booking.pickup_at)}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-slate-400">
                                <Clock size={12} /> to {formatDateTime(booking.return_at)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              {Array.isArray(row.vehicleExpertise) && row.vehicleExpertise.length > 0
                                ? row.vehicleExpertise.join(", ")
                                : "All vehicle types"}
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-2">
                            {booking ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleReleaseDriver(row)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                                >
                                  <CheckCircle2 size={13} />
                                  Complete &amp; Release
                                </button>
                                <Link
                                  to={`/admin/orders/${booking.id}`}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#004D40] transition hover:bg-[#004D40] hover:text-white"
                                >
                                  <Eye size={13} />
                                  Booking
                                </Link>
                              </>
                            ) : row.assignmentState === "Not Assigned" ? (
                              <button
                                type="button"
                                onClick={() => openAssignModal(row)}
                                className="inline-flex items-center gap-1 rounded-xl bg-[#004D40] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#002F28]"
                              >
                                <CarFront size={13} />
                                Assign Ride
                              </button>
                            ) : (
                              <Link
                                to={`/admin/drivers/add/${row.id}`}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:border-[#004D40] hover:text-[#004D40]"
                              >
                                Edit Driver
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRows.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#E2E8E5] bg-white px-6 py-16 text-center text-sm text-slate-400">
              No drivers created by your account match this assignment filter.
            </div>
          ) : (
            filteredRows.map((row) => {
              const booking = row.activeBooking;
              return (
                <article
                  key={row.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <p className="font-mono text-xs font-extrabold text-[#004D40]">
                          {row.driverCode || `DRV-${row.id}`}
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-slate-800">{row.name}</h3>
                        <p className="text-xs text-slate-500">{row.phone || "No phone"}</p>
                      </div>
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${getStateBadge(
                          row.assignmentState,
                        )}`}
                      >
                        {row.assignmentState}
                      </span>
                    </div>

                    {booking ? (
                      <div className="mt-3 space-y-1.5 rounded-xl bg-amber-50/70 p-3 text-xs">
                        <p className="font-mono font-extrabold text-[#004D40]">
                          {formatBookingCode(booking)} · {booking.status}
                        </p>
                        <p className="font-bold text-slate-800">Rider: {booking.customer_name}</p>
                        <p className="text-slate-600">
                          {booking.pickup_location} → {booking.drop_location}
                        </p>
                        <p className="text-slate-500">
                          {booking.vehicle?.name} {booking.vehicle_number ? `(${booking.vehicle_number})` : ""}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-500">
                        Not assigned to any active ride · {row.city || "Chennai"}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
                    {booking ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReleaseDriver(row)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Complete &amp; Release
                        </button>
                        <Link
                          to={`/admin/orders/${booking.id}`}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#004D40]"
                        >
                          View Booking
                        </Link>
                      </>
                    ) : row.assignmentState === "Not Assigned" ? (
                      <button
                        type="button"
                        onClick={() => openAssignModal(row)}
                        className="rounded-xl bg-[#004D40] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#002F28]"
                      >
                        Assign Ride
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Assign Available Driver to Pending Booking Modal */}
      {assignModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="font-mono text-xs font-extrabold text-[#004D40]">
                    {selectedDriver?.driverCode}
                  </p>
                  <h2 className="mt-1 text-lg font-black text-slate-800">
                    Assign {selectedDriver?.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose a pending booking to dispatch this driver
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  aria-label="Close assign modal"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              {pendingBookings.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No pending bookings waiting for driver dispatch right now.
                </div>
              ) : (
                <form onSubmit={handleAssignSubmit} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="assign-booking-select"
                      className="mb-1.5 block text-xs font-bold text-slate-600"
                    >
                      Pending Booking
                    </label>
                    <select
                      id="assign-booking-select"
                      required
                      value={selectedBookingId}
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setSelectedBookingId(nextId);
                        const found = pendingBookings.find((b) => String(b.id) === nextId);
                        if (found) {
                          setVehicleNumber(
                            found.vehicle_number || found.vehicle?.registration_number || "",
                          );
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      {pendingBookings.map((booking) => (
                        <option key={booking.id} value={String(booking.id)}>
                          {formatBookingCode(booking)} — {booking.customer_name} (
                          {booking.pickup_location} → {booking.drop_location})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="assign-vehicle-reg"
                      className="mb-1.5 block text-xs font-bold text-slate-600"
                    >
                      Vehicle Registration No.
                    </label>
                    <input
                      id="assign-vehicle-reg"
                      required
                      type="text"
                      value={vehicleNumber}
                      onChange={(event) => setVehicleNumber(event.target.value)}
                      placeholder="e.g. TN01AB1001"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setAssignModalOpen(false)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-[#004D40] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#002F28] disabled:opacity-60"
                    >
                      {submitting ? "Assigning..." : "Confirm Assignment"}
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
}

export default DriverAssigned;
