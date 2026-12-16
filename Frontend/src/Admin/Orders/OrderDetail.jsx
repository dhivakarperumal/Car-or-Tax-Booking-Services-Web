import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  CarFront,
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  Printer,
  Route,
  ShieldCheck,
  User,
  UsersRound,
} from "lucide-react";
import api from "../../api";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import { resolveMediaUrl } from "../../utils/media";

const STATUS_WORKFLOW = [
  "Order Placed",
  "Confirmed",
  "Driver Assigned",
  "Trip in Progress",
  "Completed",
  "Cancelled",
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

const formatBookingId = (booking) =>
  booking?.booking_code || booking?.booking_id || booking?.order_id || `DN-${String(booking?.id || "").padStart(5, "0")}`;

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

const OrderDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const { invalidateCache } = useAdmin();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState("");
  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [drivers, setDrivers] = useState([]);
  const [allBookings, setAllBookings] = useState([]);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get(`/orders/${id}`),
      api.get("/drivers").catch(() => ({ data: [] })),
      api.get("/orders", { params: { status: "All" } }).catch(() => ({ data: [] })),
    ])
      .then(([detailRes, driversRes, ordersRes]) => {
        if (!active) return;
        const data = detailRes.data;
        const driverList = Array.isArray(driversRes.data) ? driversRes.data : [];
        const matched = driverList.find(
          (d) =>
            (data.driver_id && Number(d.id) === Number(data.driver_id)) ||
            (data.driver_name &&
              d.name?.trim().toLowerCase() === data.driver_name.trim().toLowerCase()),
        );
        setBooking(data);
        setDrivers(driverList);
        setAllBookings(Array.isArray(ordersRes.data) ? ordersRes.data : []);
        setSelectedStatus(data.status || "Order Placed");
        setDriverId(matched ? String(matched.id) : (data.driver_id ? String(data.driver_id) : ""));
        setDriverName(data.driver_name || "");
        setDriverPhone(data.driver_phone || matched?.phone || "");
        setVehicleNumber(data.vehicle_number || data.vehicle?.registration_number || "");
        setCancellationReason(data.cancellation_reason || "");
      })
      .catch((error) => {
        console.error("Failed to fetch booking detail:", error);
        if (active) {
          toast.error(error.response?.data?.message || "Could not load booking details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const selectableDrivers = useMemo(() => {
    const busyIds = new Set();
    const busyNames = new Set();
    const activeStatuses = new Set(["Driver Assigned", "Trip in Progress", "Delivery", "Shipped"]);
    for (const item of allBookings) {
      if (String(item.id) === String(booking?.id || id)) continue;
      if (!activeStatuses.has(item.status)) continue;
      if (item.driver_id) busyIds.add(Number(item.driver_id));
      if (item.driver_name) busyNames.add(item.driver_name.trim().toLowerCase());
    }

    return drivers.filter((driver) => {
      const isCurrentDriver =
        (driverId && Number(driver.id) === Number(driverId)) ||
        (booking?.driver_name &&
          driver.name?.trim().toLowerCase() === booking.driver_name.trim().toLowerCase());
      if (isCurrentDriver) return true;
      if (driver.status !== "Active") return false;
      if (driver.availability && driver.availability !== "Available") return false;
      if (busyIds.has(Number(driver.id))) return false;
      if (driver.name && busyNames.has(driver.name.trim().toLowerCase())) return false;
      return true;
    });
  }, [allBookings, booking, driverId, drivers, id]);

  const handlePrint = useCallback(() => {
    if (!booking) return;

    const logoUrl = `${window.location.origin}/images/logo.png`;
    const pricing = booking.pricing || {};

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>DriveNow Booking Invoice - ${formatBookingId(booking)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; padding: 36px; max-width: 820px; margin: auto; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #004D40; padding-bottom: 18px; margin-bottom: 24px; }
    .badge { display: inline-block; background: #EAFBEE; color: #004D40; padding: 4px 10px; border-radius: 6px; font-weight: 700; font-size: 11px; text-transform: uppercase; }
    .grid { display: flex; gap: 28px; flex-wrap: wrap; margin-bottom: 24px; }
    .box { flex: 1; min-width: 240px; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; }
    .box h3 { margin: 0 0 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; }
    .box p { margin: 4px 0; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 10px 12px; text-align: left; }
    th { background: #002F28; color: #F5C45E; font-size: 11px; text-transform: uppercase; }
    .total-row { font-size: 16px; font-weight: 800; color: #004D40; background: #F8FAF9; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${logoUrl}" alt="DriveNow" style="height:54px;" />
    <div style="text-align:right;">
      <div style="font-size:24px;font-weight:900;color:#004D40;">BOOKING INVOICE</div>
      <div style="font-size:13px;color:#64748b;font-weight:700;">${formatBookingId(booking)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h3>Customer Details</h3>
      <p><strong>Name:</strong> ${booking.customer_name || "Guest Customer"}</p>
      <p><strong>Phone:</strong> ${booking.customer_phone || "—"}</p>
      <p><strong>Email:</strong> ${booking.customer_email || "—"}</p>
      <p><strong>Licence:</strong> ${booking.license_number || "—"}</p>
      <p><strong>Address:</strong> ${booking.street_address || ""}, ${booking.city || ""}, ${booking.state || ""} ${booking.zip_code || ""}</p>
    </div>
    <div class="box">
      <h3>Trip & Dispatch Details</h3>
      <p><strong>Vehicle:</strong> ${booking.vehicle?.name || "Booked Vehicle"}</p>
      <p><strong>Pickup:</strong> ${booking.pickup_location || "—"} (${formatDateTime(booking.pickup_at)})</p>
      <p><strong>Drop:</strong> ${booking.drop_location || "—"} (${formatDateTime(booking.return_at)})</p>
      <p><strong>Mode:</strong> ${booking.drive_mode === "with_driver" ? "With Driver" : "Self Drive"} · ${booking.trip_type === "one_way" ? "One Way" : "Round Trip"}</p>
      ${(booking.travel_distance || booking.passengers !== null || booking.luggage !== null) ? `<p><strong>Trip Load:</strong> ${booking.travel_distance ? `${booking.travel_distance} km` : "—"} · ${booking.passengers ?? 1} passenger(s) · ${booking.luggage ?? 0} luggage</p>` : ""}
      <p><strong>Status:</strong> <span class="badge">${STATUS_DISPLAY[booking.status] || booking.status}</span></p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Fare Component</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Base Rental (${booking.rental_days || 1} day(s))</td><td style="text-align:right;">${formatMoney(pricing.base)}</td></tr>
      <tr><td>Chauffeur / Driver Allowance</td><td style="text-align:right;">${formatMoney(pricing.driver)}</td></tr>
      <tr><td>Additional Driver & Insurance</td><td style="text-align:right;">${formatMoney((pricing.additionalDriver || 0) + (pricing.insurance || 0))}</td></tr>
      <tr><td>Extra Accessories</td><td style="text-align:right;">${formatMoney(pricing.service)}</td></tr>
      <tr><td>Discount</td><td style="text-align:right;">-${formatMoney(pricing.discount)}</td></tr>
      <tr><td>GST (18%)</td><td style="text-align:right;">${formatMoney(pricing.gst)}</td></tr>
      <tr><td>Security Deposit (Refundable)</td><td style="text-align:right;">${formatMoney(pricing.deposit)}</td></tr>
      <tr class="total-row"><td>Total Booking Amount (${booking.payment_method || "Pay at Pickup"})</td><td style="text-align:right;">${formatMoney(booking.total_amount)}</td></tr>
    </tbody>
  </table>
</body>
</html>`;

    const printWindow = window.open("", "", "width=900,height=750");
    if (!printWindow) return;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  }, [booking]);

  useEffect(() => {
    if (!loading && booking && location.state?.autoPrint) {
      handlePrint();
      window.history.replaceState({}, document.title);
    }
  }, [booking, handlePrint, loading, location.state]);

  const handleStatusUpdate = async () => {
    if (!selectedStatus) {
      toast.error("Choose a status.");
      return;
    }

    if (
      (selectedStatus === "Driver Assigned" || selectedStatus === "Trip in Progress") &&
      (!driverName.trim() || !vehicleNumber.trim())
    ) {
      toast.error("Enter the driver name and vehicle registration number before dispatching.");
      return;
    }

    if (selectedStatus === "Cancelled" && !cancellationReason.trim()) {
      toast.error("Provide a cancellation reason.");
      return;
    }

    setUpdating(true);
    try {
      const payload = {
        status: selectedStatus,
        driver_id: driverId ? Number(driverId) : undefined,
        driver_name: driverName.trim(),
        driver_phone: driverPhone.trim(),
        vehicle_number: vehicleNumber.trim(),
        cancellation_reason: cancellationReason.trim(),
      };
      const { data } = await api.put(`/orders/${id}/status`, payload);
      setBooking(data);
      const [driversRes, ordersRes] = await Promise.all([
        api.get("/drivers").catch(() => null),
        api.get("/orders", { params: { status: "All" } }).catch(() => null),
      ]);
      if (Array.isArray(driversRes?.data)) setDrivers(driversRes.data);
      if (Array.isArray(ordersRes?.data)) setAllBookings(ordersRes.data);
      invalidateCache("orders");
      invalidateCache("dashboard");
      toast.success(`Booking status updated to ${STATUS_DISPLAY[selectedStatus] || selectedStatus}.`);
    } catch (error) {
      console.error("Status update error:", error);
      toast.error(error.response?.data?.message || "Failed to update booking status.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-36">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#004D40]/20 border-t-[#004D40]" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Loading booking record...
        </p>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-14 text-center">
        <p className="text-base font-bold text-slate-700">Booking not found</p>
        <Link
          to="/admin/orders/new"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#004D40] px-4 py-2 text-xs font-bold text-white"
        >
          <ArrowLeft size={14} />
          Back to New Bookings
        </Link>
      </div>
    );
  }

  const pricing = booking.pricing || {};
  const vehicleImage = booking.vehicle?.image ? resolveMediaUrl(booking.vehicle.image) : "";

  return (
    <div className="mx-auto max-w-[1480px] space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Dark-Emerald Booking Header Banner */}
      <header className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E2E8E5] bg-gradient-to-r from-[#002F28] via-[#004D40] to-[#0F766E] p-6 text-white shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <Link
            to="/admin/orders/all"
            className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
            aria-label="Back to all bookings"
            title="Back to All Bookings"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5C45E]">
              Booking Dispatch Record
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-white">
                {formatBookingId(booking)}
              </h1>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-extrabold shadow-xs ${getStatusBadgeClasses(
                  booking.status,
                )}`}
              >
                {STATUS_DISPLAY[booking.status] || booking.status}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-emerald-100/85">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white/95">
                <User size={13} className="text-[#F5C45E]" />
                {booking.customer_name || "Guest Customer"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CarFront size={13} className="text-[#F5C45E]" />
                {booking.vehicle?.name || "Booked Vehicle"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} className="text-[#F5C45E]" />
                Booked {formatDateTime(booking.created_at)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 font-bold text-[#F5C45E]">
                Total: {formatMoney(booking.total_amount)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/orders/all"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft size={14} />
            All Bookings
          </Link>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-xs font-extrabold text-[#002F28] shadow-sm transition hover:bg-[#F5C45E]"
          >
            <Printer size={15} />
            Print Booking Invoice
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Vehicle, Trip & Fare Details */}
        <div className="space-y-6 lg:col-span-8">
          {/* Vehicle & Route Summary */}
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Vehicle & Trip Schedule
            </h2>
            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
              {vehicleImage ? (
                <img
                  src={vehicleImage}
                  alt={booking.vehicle?.name || "Booked vehicle"}
                  className="h-28 w-full rounded-2xl border border-slate-200 object-cover sm:w-44"
                />
              ) : (
                <div className="flex h-28 w-full items-center justify-center rounded-2xl bg-slate-100 text-slate-400 sm:w-44">
                  <CarFront size={32} />
                </div>
              )}
              <div className="flex-1 space-y-2">
                <h3 className="text-lg font-extrabold text-slate-800">
                  {booking.vehicle?.name || "Booked Vehicle"}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-full bg-[#F8FAF9] px-3 py-1 text-[#004D40] ring-1 ring-[#E2E8E5]">
                    {booking.drive_mode === "with_driver" ? "With Chauffeur" : "Self Drive"}
                  </span>
                  <span className="rounded-full bg-[#F8FAF9] px-3 py-1 text-[#0F766E] ring-1 ring-[#E2E8E5]">
                    {booking.trip_type === "one_way" ? "One Way" : "Round Trip"}
                  </span>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
                    {booking.rental_days || 1} Day{(booking.rental_days || 1) > 1 ? "s" : ""}
                  </span>
                  {booking.travel_distance !== null && booking.travel_distance !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAF9] px-3 py-1 text-slate-700 ring-1 ring-[#E2E8E5]">
                      <Route size={12} className="text-[#0F766E]" />
                      {booking.travel_distance} km
                    </span>
                  )}
                  {booking.passengers !== null && booking.passengers !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAF9] px-3 py-1 text-slate-700 ring-1 ring-[#E2E8E5]">
                      <UsersRound size={12} className="text-[#0F766E]" />
                      {booking.passengers} Passenger{Number(booking.passengers) === 1 ? "" : "s"}
                    </span>
                  )}
                  {booking.luggage !== null && booking.luggage !== undefined && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAF9] px-3 py-1 text-slate-700 ring-1 ring-[#E2E8E5]">
                      <Briefcase size={12} className="text-[#0F766E]" />
                      {booking.luggage} Luggage
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F8FAF9] p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#004D40]">
                  <MapPin size={13} /> Pickup Location
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-800">
                  {booking.pickup_location || "—"}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <CalendarDays size={13} /> {formatDateTime(booking.pickup_at)}
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAF9] p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                  <MapPin size={13} /> Drop Location
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-800">
                  {booking.drop_location || "—"}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <CalendarDays size={13} /> {formatDateTime(booking.return_at)}
                </p>
              </div>
            </div>

            {(booking.special_requirements || booking.notes) && (
              <div className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/60 p-4 text-xs text-slate-700">
                <span className="font-bold text-amber-900">Rider Notes: </span>
                {booking.special_requirements || booking.notes}
              </div>
            )}
          </div>

          {/* Rider / Customer Information */}
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Rider & Verification Info
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <User size={17} className="mt-0.5 text-[#004D40]" />
                <div>
                  <p className="text-xs text-slate-400">Customer Name</p>
                  <p className="font-bold text-slate-800">{booking.customer_name}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone size={17} className="mt-0.5 text-[#004D40]" />
                <div>
                  <p className="text-xs text-slate-400">Mobile Number</p>
                  <p className="font-bold text-slate-800">{booking.customer_phone || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail size={17} className="mt-0.5 text-[#004D40]" />
                <div>
                  <p className="text-xs text-slate-400">Email Address</p>
                  <p className="font-bold text-slate-800">{booking.customer_email || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck size={17} className="mt-0.5 text-[#004D40]" />
                <div>
                  <p className="text-xs text-slate-400">Driving Licence &amp; Aadhaar</p>
                  <p className="font-bold text-slate-800">
                    {booking.drive_mode === "with_driver"
                      ? "Not required (With Chauffeur)"
                      : [booking.license_number || "—", booking.aadhar_number ? `Aadhaar: ${booking.aadhar_number}` : null]
                          .filter(Boolean)
                          .join(" · ")}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span className="font-bold text-slate-700">Address: </span>
              {[booking.street_address, booking.city, booking.state, booking.zip_code]
                .filter(Boolean)
                .join(", ") || "—"}
            </div>
          </div>

          {/* Itemized Fare Summary */}
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Fare Breakdown
            </h2>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Base Rental ({booking.rental_days || 1} day(s))</span>
                <span className="font-bold text-slate-800">{formatMoney(pricing.base)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Chauffeur Allowance</span>
                <span className="font-bold text-slate-800">{formatMoney(pricing.driver)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Additional Driver & Insurance</span>
                <span className="font-bold text-slate-800">
                  {formatMoney((pricing.additionalDriver || 0) + (pricing.insurance || 0))}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Accessories ({booking.accessories?.join(", ") || "None"})</span>
                <span className="font-bold text-slate-800">{formatMoney(pricing.service)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="font-bold">-{formatMoney(pricing.discount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  GST ({pricing.gstRate ?? 18}%{pricing.taxMode === "Inclusive" ? " incl." : ""})
                  {pricing.splitCgstSgst && (pricing.gst || 0) > 0
                    ? ` · CGST ${formatMoney(pricing.cgst ?? Math.round((pricing.gst || 0) / 2))} + SGST ${formatMoney(pricing.sgst ?? (pricing.gst || 0) - Math.round((pricing.gst || 0) / 2))}`
                    : ""}
                </span>
                <span className="font-bold text-slate-800">{formatMoney(pricing.gst)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Security Deposit (Refundable)</span>
                <span className="font-bold text-slate-800">{formatMoney(pricing.deposit)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-black text-[#004D40]">
                <span className="flex flex-wrap items-center gap-2">
                  <CreditCard size={17} /> Total ({booking.payment_method || "Pay at Pickup"})
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      booking.payment_status === "Paid"
                        ? "bg-emerald-100 text-emerald-700"
                        : booking.payment_status === "Overdue"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {booking.payment_status || "Pending"}
                  </span>
                </span>
                <span>{formatMoney(booking.total_amount)}</span>
              </div>
              {booking.payment_reference && (
                <p className="text-right font-mono text-xs text-slate-500">
                  Payment Ref: {booking.payment_reference}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Dispatch & Status Controls */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Dispatch & Status Update
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600">
                  Workflow Status
                </label>
                <select
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                >
                  {STATUS_WORKFLOW.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {STATUS_DISPLAY[statusOption] || statusOption}
                    </option>
                  ))}
                </select>
              </div>

              {selectedStatus === "Cancelled" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-600">
                    Cancellation Reason
                  </label>
                  <textarea
                    rows={4}
                    value={cancellationReason}
                    onChange={(event) => setCancellationReason(event.target.value)}
                    placeholder="Reason for cancelling this booking..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium outline-none focus:border-rose-500 focus:bg-white"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="detail-driver-select"
                      className="mb-1.5 block text-xs font-bold text-slate-600"
                    >
                      Select Available Driver
                    </label>
                    <select
                      id="detail-driver-select"
                      value={driverId || ""}
                      onChange={(event) => {
                        const selectedId = event.target.value;
                        const chosen = selectableDrivers.find(
                          (d) => String(d.id) === selectedId,
                        );
                        setDriverId(selectedId);
                        setDriverName(chosen?.name || "");
                        setDriverPhone(chosen?.phone || "");
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#004D40] focus:bg-white"
                    >
                      <option value="">
                        {selectableDrivers.length === 0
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
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-600">
                      Driver Mobile Number
                    </label>
                    <input
                      type="text"
                      value={driverPhone}
                      onChange={(event) => setDriverPhone(event.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-600">
                      Vehicle Registration No.
                    </label>
                    <input
                      type="text"
                      value={vehicleNumber}
                      onChange={(event) => setVehicleNumber(event.target.value)}
                      placeholder="e.g. TN 23 AB 4567"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#004D40] focus:bg-white"
                    />
                  </div>
                </>
              )}

              <button
                type="button"
                disabled={updating}
                onClick={() => void handleStatusUpdate()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#004D40] py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#002F28] disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                {updating ? "Updating Booking..." : "Save Dispatch & Status"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
