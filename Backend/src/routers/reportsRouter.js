const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to view reports." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired." });
  }

  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function parseJson(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getVehicleImage(vehicleData) {
  if (!vehicleData || typeof vehicleData !== "object") return "";
  if (typeof vehicleData.image === "string" && vehicleData.image.trim()) return vehicleData.image.trim();
  if (Array.isArray(vehicleData.images) && vehicleData.images[0]) return vehicleData.images[0];
  if (Array.isArray(vehicleData.variants) && vehicleData.variants[0]?.images?.[0]) {
    return vehicleData.variants[0].images[0];
  }
  return "";
}

function getVehicleName(vehicleData, fallbackId) {
  if (!vehicleData || typeof vehicleData !== "object") return `Vehicle #${fallbackId}`;
  return (
    vehicleData.name ||
    [vehicleData.brand, vehicleData.model, vehicleData.variant].filter(Boolean).join(" ") ||
    `Vehicle #${fallbackId}`
  );
}

function normalizePaymentStatus(status) {
  const value = String(status || "").trim().toLowerCase();
  if (value === "paid") return "Paid";
  if (value === "overdue") return "Overdue";
  if (value === "refunded") return "Refunded";
  return "Pending";
}

function normalizeBookingStage(sqlStatus, adminStatus) {
  if (sqlStatus === "cancelled" || adminStatus === "Cancelled") return "Cancelled";
  if (adminStatus === "Completed" || adminStatus === "Delivered") return "Completed";
  if (adminStatus === "Trip in Progress" || adminStatus === "Shipped") return "Trip in Progress";
  if (adminStatus === "Driver Assigned" || adminStatus === "Delivery") return "Driver Assigned";
  if (adminStatus === "Confirmed") return "Confirmed";
  return "New Booking";
}

function getRangeStart(range, now) {
  const start = new Date(now);
  if (range === "30d") {
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === "6m") {
    start.setMonth(start.getMonth() - 5, 1);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === "12m") {
    start.setMonth(start.getMonth() - 11, 1);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  return null;
}

function getMonthKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey) {
  const [yearStr, monthStr] = monthKey.split("-");
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function buildMonthSlots(range, now) {
  const count = range === "6m" ? 6 : 12;
  const slots = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = getMonthKey(dt);
    slots.push({
      key,
      label: formatMonthLabel(key),
      revenue: 0,
      expenses: 0,
      bookings: 0,
    });
  }
  return slots;
}

function createReportsRouter(pool) {
  const router = express.Router();

  router.get("/", requireAdminAuth, async (request, response, next) => {
    const range = ["30d", "6m", "12m", "all"].includes(request.query.range)
      ? request.query.range
      : "12m";
    const ownerUserId = request.auth?.role === "admin"
      ? (typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "")
      : "";
    if (request.auth?.role === "admin" && !ownerUserId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    const ownerParams = ownerUserId ? [ownerUserId] : [];

    try {
      const now = new Date();
      const rangeStart = getRangeStart(range, now);

      const [bookingRows] = await pool.execute(`
        SELECT b.id, b.booking_id, b.vehicle_id, b.status, b.data, b.created_at,
               v.data AS vehicle_data
        FROM bookings b
        LEFT JOIN vehicles v ON v.id = b.vehicle_id
        ${ownerUserId ? "WHERE COALESCE(v.created_by, v.user_id) = ?" : ""}
        ORDER BY b.created_at DESC, b.id DESC
      `, ownerParams);

      const [expenseRows] = await pool.execute(`
        SELECT id, total_amount, expense_date, approval_status, payment_status, created_at
        FROM expenses
        WHERE approval_status != 'Rejected'
        ${ownerUserId ? "AND created_by = ?" : ""}
        ORDER BY expense_date DESC, id DESC
      `, ownerParams);

      const [vehicleRows] = await pool.execute(
        `SELECT id, data FROM vehicles
         ${ownerUserId ? "WHERE COALESCE(created_by, user_id) = ?" : ""}
         ORDER BY id DESC`,
        ownerParams,
      );
      const [customerRows] = await pool.execute(
        ownerUserId
          ? `SELECT u.id, u.created_at
             FROM users u
             WHERE u.role = 'customer'
               AND EXISTS (
                 SELECT 1
                 FROM bookings b
                 JOIN vehicles v ON v.id = b.vehicle_id
                 WHERE b.customer_user_id = u.user_id
                   AND COALESCE(v.created_by, v.user_id) = ?
               )
             ORDER BY u.created_at DESC`
          : "SELECT id, created_at FROM users WHERE role = 'customer'",
        ownerParams,
      );
      const [[driverRow]] = await pool.execute(
        `SELECT COUNT(*) AS count FROM drivers
         WHERE status = 'Active'
         ${ownerUserId ? "AND created_by = ?" : ""}`,
        ownerParams,
      );

      const inRange = (value) => {
        if (!rangeStart) return true;
        const dt = value ? new Date(value) : null;
        return dt && !Number.isNaN(dt.getTime()) && dt >= rangeStart;
      };

      const filteredBookings = bookingRows.filter((row) => inRange(row.created_at));
      const filteredExpenses = expenseRows.filter((row) =>
        inRange(row.expense_date || row.created_at),
      );
      const filteredCustomers = customerRows.filter((row) => inRange(row.created_at));

      let grossRevenue = 0;
      let collectedRevenue = 0;
      let pendingRevenue = 0;
      let activeBookingsCount = 0;
      let completedBookings = 0;
      let cancelledBookings = 0;

      const statusBreakdown = {
        "New Booking": 0,
        Confirmed: 0,
        "Driver Assigned": 0,
        "Trip in Progress": 0,
        Completed: 0,
        Cancelled: 0,
      };

      const paymentBreakdown = {
        Paid: { count: 0, amount: 0 },
        Pending: { count: 0, amount: 0 },
        Overdue: { count: 0, amount: 0 },
        Refunded: { count: 0, amount: 0 },
      };

      const categoryMap = new Map();
      const vehicleMap = new Map();

      let seriesBuckets = [];
      const seriesMap = new Map();

      if (range === "30d") {
        seriesBuckets = ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"].map((label) => ({
          key: label,
          label,
          revenue: 0,
          expenses: 0,
          bookings: 0,
        }));
      } else if (range === "6m" || range === "12m") {
        seriesBuckets = buildMonthSlots(range, now);
      }

      for (const bucket of seriesBuckets) {
        seriesMap.set(bucket.key, bucket);
      }

      const resolveSeriesBucket = (dateValue) => {
        const dt = dateValue ? new Date(dateValue) : null;
        if (!dt || Number.isNaN(dt.getTime())) return null;

        if (range === "30d") {
          const daysAgo = Math.max(0, Math.floor((now.getTime() - dt.getTime()) / 86400000));
          const weekIndex = Math.min(4, Math.max(0, 4 - Math.floor(daysAgo / 7)));
          return seriesMap.get(`Week ${weekIndex + 1}`) || null;
        }

        const key = getMonthKey(dt);
        if (range === "all" && !seriesMap.has(key)) {
          const createdBucket = {
            key,
            label: formatMonthLabel(key),
            revenue: 0,
            expenses: 0,
            bookings: 0,
          };
          seriesMap.set(key, createdBucket);
          seriesBuckets.push(createdBucket);
        }
        return seriesMap.get(key) || null;
      };

      for (const row of filteredBookings) {
        const bData = parseJson(row.data, {});
        const vData = parseJson(row.vehicle_data, {});
        const stage = normalizeBookingStage(row.status, bData.adminStatus);
        const paymentStatus = normalizePaymentStatus(bData.paymentStatus);
        const fare = Number(bData?.pricing?.total || 0);

        statusBreakdown[stage] = (statusBreakdown[stage] || 0) + 1;

        if (paymentBreakdown[paymentStatus]) {
          paymentBreakdown[paymentStatus].count += 1;
          paymentBreakdown[paymentStatus].amount += fare;
        }

        if (stage === "Cancelled") {
          cancelledBookings += 1;
          continue;
        }

        activeBookingsCount += 1;
        if (stage === "Completed") completedBookings += 1;

        grossRevenue += fare;
        if (paymentStatus === "Paid") {
          collectedRevenue += fare;
        } else if (paymentStatus === "Pending" || paymentStatus === "Overdue") {
          pendingRevenue += fare;
        }

        const categoryLabel =
          String(vData.category || vData.vehicle_type || "General Fleet").trim() || "General Fleet";
        const catEntry = categoryMap.get(categoryLabel) || {
          label: categoryLabel,
          count: 0,
          revenue: 0,
        };
        catEntry.count += 1;
        catEntry.revenue += fare;
        categoryMap.set(categoryLabel, catEntry);

        const vehicleId = row.vehicle_id || bData?.vehicle?.id;
        if (vehicleId) {
          const vehicleName = bData?.vehicle?.name || getVehicleName(vData, vehicleId);
          const vehicleEntry = vehicleMap.get(vehicleId) || {
            id: vehicleId,
            name: vehicleName,
            category: categoryLabel,
            image: bData?.vehicle?.image || getVehicleImage(vData),
            bookings: 0,
            revenue: 0,
          };
          vehicleEntry.bookings += 1;
          vehicleEntry.revenue += fare;
          vehicleMap.set(vehicleId, vehicleEntry);
        }

        const bucket = resolveSeriesBucket(row.created_at);
        if (bucket) {
          bucket.revenue += fare;
          bucket.bookings += 1;
        }
      }

      let totalExpenses = 0;
      for (const exp of filteredExpenses) {
        const amount = Number(exp.total_amount || 0);
        totalExpenses += amount;
        const bucket = resolveSeriesBucket(exp.expense_date || exp.created_at);
        if (bucket) {
          bucket.expenses += amount;
        }
      }

      if (range === "all") {
        seriesBuckets.sort((a, b) => a.key.localeCompare(b.key));
        if (seriesBuckets.length === 0) {
          const key = getMonthKey(now);
          seriesBuckets = [{ key, label: formatMonthLabel(key), revenue: 0, expenses: 0, bookings: 0 }];
        }
      }

      const totalBookings = filteredBookings.length;
      const avgBookingValue = activeBookingsCount > 0 ? Math.round(grossRevenue / activeBookingsCount) : 0;
      const cancelRate = totalBookings > 0 ? Number(((cancelledBookings / totalBookings) * 100).toFixed(1)) : 0;
      const netProfit = grossRevenue - totalExpenses;

      const totalCategoryRevenue = Array.from(categoryMap.values()).reduce(
        (sum, item) => sum + item.revenue,
        0,
      );
      const totalCategoryCount = Array.from(categoryMap.values()).reduce(
        (sum, item) => sum + item.count,
        0,
      );

      const categoryDistribution = Array.from(categoryMap.values())
        .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
        .map((item) => {
          const share = totalCategoryRevenue > 0
            ? Math.round((item.revenue / totalCategoryRevenue) * 100)
            : (totalCategoryCount > 0 ? Math.round((item.count / totalCategoryCount) * 100) : 0);
          return {
            label: item.label,
            count: item.count,
            revenue: item.revenue,
            percent: share,
          };
        });

      const topVehicles = Array.from(vehicleMap.values())
        .sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings)
        .slice(0, 6);

      let availableFleet = 0;
      for (const vRow of vehicleRows) {
        const vData = parseJson(vRow.data, {});
        if (vData.publish_status === "Published" && vData.status === "Available") {
          availableFleet += 1;
        }
      }

      return response.json({
        range,
        summary: {
          grossRevenue,
          collectedRevenue,
          pendingRevenue,
          totalExpenses,
          netProfit,
          totalBookings,
          activeBookings: activeBookingsCount,
          completedBookings,
          cancelledBookings,
          avgBookingValue,
          cancelRate,
          newCustomers: filteredCustomers.length,
          totalCustomers: customerRows.length,
          activeFleet: availableFleet,
          totalFleet: vehicleRows.length,
          activeDrivers: Number(driverRow?.count || 0),
        },
        monthlySeries: seriesBuckets,
        categoryDistribution,
        paymentBreakdown,
        statusBreakdown,
        topVehicles,
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createReportsRouter;
