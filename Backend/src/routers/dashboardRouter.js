const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to view dashboard." });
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

function mapAdminStageToBucket(sqlStatus, adminStatus) {
  if (sqlStatus === "cancelled" || adminStatus === "Cancelled") return "Cancelled";
  if (adminStatus === "Completed" || adminStatus === "Delivered") return "Delivered";
  if (adminStatus === "Trip in Progress" || adminStatus === "Shipped" || adminStatus === "Out for Delivery") {
    return "Shipped";
  }
  if (adminStatus === "Driver Assigned" || adminStatus === "Delivery" || adminStatus === "Packed") {
    return "Packed";
  }
  if (adminStatus === "Confirmed") return "Confirmed";
  return "Order Placed";
}

const formatInr = (amount) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

function createDashboardRouter(pool) {
  const router = express.Router();

  router.get("/", requireAdminAuth, async (request, response, next) => {
    const range = ["week", "month", "all"].includes(request.query.range)
      ? request.query.range
      : "week";
    const userScope = request.auth?.role === "admin";
    const userId = userScope ? request.auth?.user_id : null;
    if (userScope && (typeof userId !== "string" || !userId.trim())) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [bookingRows] = await pool.execute(`
        SELECT b.id, b.booking_id, b.vehicle_id, b.pickup_at, b.return_at, b.status, b.data, b.created_at,
               v.data AS vehicle_data
        FROM bookings b
        LEFT JOIN vehicles v ON v.id = b.vehicle_id
        ${userScope ? "WHERE v.created_by = ?" : ""}
        ORDER BY b.created_at DESC, b.id DESC
      `, userScope ? [userId.trim()] : []);

      const [vehicleRows] = await pool.execute(
        `SELECT id, data FROM vehicles
         ${userScope ? "WHERE created_by = ?" : ""}
         ORDER BY id DESC`,
        userScope ? [userId.trim()] : [],
      );
      const [driverRows] = await pool.execute(`
        SELECT id, driver_code, name, rating, completed_trips, availability, city, portrait, status
        FROM drivers
        WHERE status = 'Active'
        ORDER BY CASE WHEN availability = 'Available' THEN 0 WHEN availability IN ('On Trip', 'Busy') THEN 1 ELSE 2 END, id DESC
      `);
      const [[customerRow]] = await pool.execute(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'customer'",
      );
      const [[expenseRow]] = await pool.execute(
        "SELECT COALESCE(SUM(CASE WHEN approval_status != 'Rejected' THEN total_amount ELSE 0 END), 0) AS total FROM expenses",
      );

      let totalRevenue = 0;
      let paidAmount = 0;
      let pendingAmount = 0;
      let paidCount = 0;
      let pendingCount = 0;
      const upcomingTrips = [];
      const orderStatusCounts = {
        "Order Placed": 0,
        Confirmed: 0,
        Packed: 0,
        Shipped: 0,
        Delivered: 0,
        Cancelled: 0,
      };
      const vehicleBookingCounts = new Map();
      const revenueBuckets = new Map();
      const now = new Date();

      for (const row of bookingRows) {
        const bData = parseJson(row.data, {});
        const vData = parseJson(row.vehicle_data, {});
        const bucket = mapAdminStageToBucket(row.status, bData.adminStatus);
        orderStatusCounts[bucket] = (orderStatusCounts[bucket] || 0) + 1;

        const fare = Number(bData?.pricing?.total || 0);
        if (bucket !== "Cancelled") {
          totalRevenue += fare;
          const isPaid = String(bData?.paymentStatus || "").toLowerCase() === "paid";
          if (isPaid) {
            paidAmount += fare;
            paidCount += 1;
          } else {
            pendingAmount += fare;
            pendingCount += 1;
          }

          if (bucket !== "Delivered" && upcomingTrips.length < 5) {
            upcomingTrips.push({
              id: bData.bookingCode || row.booking_id || `DN-${String(row.id).padStart(5, "0")}`,
              numericId: row.id,
              customer: bData.fullName || "Guest Rider",
              vehicle: bData?.vehicle?.name || getVehicleName(vData, row.vehicle_id),
              pickupLocation: bData.pickupLocation || "—",
              dropLocation: bData.dropLocation || "—",
              pickupAt: row.pickup_at,
              driverName: bData.driverName || "",
              status: bucket,
            });
          }

          const vId = row.vehicle_id;
          if (vId) {
            const current = vehicleBookingCounts.get(vId) || {
              id: vId,
              name: bData?.vehicle?.name || getVehicleName(vData, vId),
              cat: [vData.category, vData.seating_capacity ? `${vData.seating_capacity} Seater` : ""]
                .filter(Boolean)
                .join(" • ") || "Fleet Vehicle",
              sales: 0,
              revenue: 0,
              img: bData?.vehicle?.image || getVehicleImage(vData),
            };
            current.sales += 1;
            current.revenue += fare;
            vehicleBookingCounts.set(vId, current);
          }

          const created = row.created_at ? new Date(row.created_at) : now;
          if (!Number.isNaN(created.getTime())) {
            let key = "";
            if (range === "week") {
              const diffDays = (now.getTime() - created.getTime()) / 86400000;
              if (diffDays <= 7) {
                key = created.toLocaleDateString("en-IN", { weekday: "short" });
              }
            } else if (range === "month") {
              const diffDays = (now.getTime() - created.getTime()) / 86400000;
              if (diffDays <= 31) {
                const weekNum = Math.min(4, Math.max(1, Math.ceil(created.getDate() / 7)));
                key = `Week ${weekNum}`;
              }
            } else {
              key = created.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
            }
            if (key) {
              revenueBuckets.set(key, (revenueBuckets.get(key) || 0) + fare);
            }
          }
        }
      }

      let revenueTrends = [];
      if (range === "week") {
        const days = [];
        for (let i = 6; i >= 0; i -= 1) {
          const dt = new Date(now.getTime() - i * 86400000);
          const label = dt.toLocaleDateString("en-IN", { weekday: "short" });
          days.push({ month: label, revenue: revenueBuckets.get(label) || 0 });
        }
        revenueTrends = days;
      } else if (range === "month") {
        revenueTrends = ["Week 1", "Week 2", "Week 3", "Week 4"].map((wk) => ({
          month: wk,
          revenue: revenueBuckets.get(wk) || 0,
        }));
      } else {
        const entries = Array.from(revenueBuckets.entries()).map(([month, revenue]) => ({
          month,
          revenue,
        }));
        revenueTrends = entries.length > 0
          ? entries
          : [{ month: now.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), revenue: 0 }];
      }

      let activeFleetCount = 0;
      const lowStockAlerts = [];
      for (const vRow of vehicleRows) {
        const vData = parseJson(vRow.data, {});
        const isReady = vData.publish_status === "Published" && vData.status === "Available";
        if (isReady) {
          activeFleetCount += 1;
        } else {
          const vehicleStatus = vData.status || "Available";
          const publishStatus = vData.publish_status || "Draft";
          const alertType =
            vehicleStatus === "Maintenance"
              ? "Maintenance"
              : vehicleStatus === "Booked"
                ? "Booked"
                : publishStatus;
          lowStockAlerts.push({
            id: vRow.id,
            name: getVehicleName(vData, vRow.id),
            vehicleCode: vData.vehicle_code || "",
            registrationNumber: vData.registration_number || "",
            category: vData.category || "Fleet",
            status: vehicleStatus,
            publishStatus,
            alertType,
            stock: vehicleStatus === "Available" ? 1 : 0,
            img: getVehicleImage(vData),
          });
        }
      }

      const recentOrders = bookingRows.slice(0, 8).map((row) => {
        const bData = parseJson(row.data, {});
        const bucket = mapAdminStageToBucket(row.status, bData.adminStatus);
        const bookingCode = bData.bookingCode || "";
        return {
          id: bookingCode || row.booking_id || `DN-${String(row.id).padStart(5, "0")}`,
          bookingCode,
          bookingId: row.booking_id,
          numericId: row.id,
          customer: bData.fullName || "Guest Rider",
          date: row.created_at,
          amount: formatInr(bData?.pricing?.total || 0),
          status: bucket,
        };
      });

      const topProducts = Array.from(vehicleBookingCounts.values())
        .sort((a, b) => b.sales - a.sales || b.revenue - a.revenue)
        .slice(0, 5);

      const stats = [
        {
          label: "Total Revenue",
          value: formatInr(totalRevenue),
          trend: "Live",
          trendUp: true,
          icon: "rupee",
        },
        {
          label: "Total Bookings",
          value: bookingRows.length.toLocaleString("en-IN"),
          trend: "Live",
          trendUp: true,
          icon: "bag",
        },
        {
          label: "Active Fleet",
          value: activeFleetCount.toLocaleString("en-IN"),
          trend: `${vehicleRows.length} total`,
          trendUp: activeFleetCount > 0,
          icon: "saree",
        },
        {
          label: "Riders & Customers",
          value: Number(customerRow?.count || 0).toLocaleString("en-IN"),
          trend: `${driverRows.length} drivers`,
          trendUp: true,
          icon: "users",
        },
        {
          label: "Pending Requests",
          value: orderStatusCounts["Order Placed"].toLocaleString("en-IN"),
          trend: "Dispatch",
          trendUp: orderStatusCounts["Order Placed"] === 0,
          icon: "pending",
        },
        {
          label: "Trips in Progress",
          value: (orderStatusCounts.Packed + orderStatusCounts.Shipped).toLocaleString("en-IN"),
          trend: "Active",
          trendUp: true,
          icon: "truck",
        },
        {
          label: "Unavailable Cars",
          value: lowStockAlerts.length.toLocaleString("en-IN"),
          trend: lowStockAlerts.length > 0 ? "Review" : "Clear",
          trendUp: lowStockAlerts.length === 0,
          icon: "lowstock",
        },
        {
          label: "Fleet Expenses",
          value: formatInr(expenseRow?.total || 0),
          trend: "Tracked",
          trendUp: true,
          icon: "offer",
        },
      ];

      const totalExpenses = Number(expenseRow?.total || 0);
      const driverSummary = {
        total: driverRows.length,
        available: driverRows.filter((d) => d.availability === "Available").length,
        onTrip: driverRows.filter((d) => d.availability === "On Trip" || d.availability === "Busy").length,
        offDuty: driverRows.filter(
          (d) => d.availability !== "Available" && d.availability !== "On Trip" && d.availability !== "Busy",
        ).length,
        roster: driverRows.slice(0, 5).map((d) => ({
          id: d.id,
          driverCode: d.driver_code,
          name: d.name,
          rating: Number(d.rating) || 4.8,
          completedTrips: Number(d.completed_trips) || 0,
          availability: d.availability || "Available",
          city: d.city || "Chennai",
          portrait: d.portrait || "",
        })),
      };

      const financialSummary = {
        totalRevenue,
        totalExpenses,
        netBalance: totalRevenue - totalExpenses,
        paidAmount,
        pendingAmount,
        paidCount,
        pendingCount,
        totalVehicles: vehicleRows.length,
        activeVehicles: activeFleetCount,
      };

      return response.json({
        isDemo: false,
        stats,
        revenueTrends,
        orderStatusCounts,
        lowStockAlerts: lowStockAlerts.slice(0, 6),
        recentOrders,
        topProducts,
        upcomingTrips,
        driverSummary,
        financialSummary,
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createDashboardRouter;
