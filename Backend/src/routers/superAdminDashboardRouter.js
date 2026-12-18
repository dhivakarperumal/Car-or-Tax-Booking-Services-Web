const express = require("express");
const jwt = require("jsonwebtoken");

function requireSuperadmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a super admin to view the dashboard." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired." });
  }
  if (request.auth?.role !== "superadmin") {
    return response.status(403).json({ message: "Super admin access is required." });
  }
  return next();
}

function formatMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthBuckets() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
    return {
      key: formatMonthKey(date),
      label: date.toLocaleDateString("en-IN", { month: "short" }),
    };
  });
}

function growthPercent(currentValue, previousValue) {
  const current = Number(currentValue) || 0;
  const previous = Number(previousValue) || 0;
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function number(value) {
  return Number(value) || 0;
}

function createSuperAdminDashboardRouter(pool) {
  const router = express.Router();
  router.use(requireSuperadmin);

  router.get("/stats", async (request, response, next) => {
    try {
      const [[shopStats]] = await pool.execute(
        `SELECT COUNT(gs.id) AS total_shops,
                SUM(CASE WHEN gs.status = 'active' THEN 1 ELSE 0 END) AS active_shops,
                SUM(CASE WHEN gs.approval_status = 'pending' THEN 1 ELSE 0 END) AS pending_shops,
                SUM(CASE WHEN gs.approval_status = 'rejected' THEN 1 ELSE 0 END) AS rejected_shops,
                SUM(CASE WHEN s.subscription_status = 'active'
                          AND s.payment_status = 'paid'
                          AND (s.is_lifetime = 1 OR s.end_date IS NULL OR s.end_date >= CURRENT_DATE())
                         THEN 1 ELSE 0 END) AS active_subscriptions,
                SUM(CASE WHEN s.subscription_status = 'expired'
                          OR (s.is_lifetime = 0 AND s.end_date IS NOT NULL AND s.end_date < CURRENT_DATE())
                         THEN 1 ELSE 0 END) AS expired_subscriptions
         FROM car_shops gs
         LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
         WHERE gs.archived_at IS NULL`,
      );
      const [[userStats]] = await pool.execute(
        "SELECT COUNT(*) AS total_users FROM users WHERE role <> 'superadmin'",
      );
      const [[revenueStats]] = await pool.execute(
        `SELECT COALESCE(SUM(pay.amount), 0) AS total_revenue
         FROM car_shop_payments pay
         JOIN car_shops gs ON gs.id = pay.shop_id
         WHERE gs.archived_at IS NULL AND pay.payment_status = 'paid'`,
      );
      const [[shopGrowth]] = await pool.execute(
        `SELECT SUM(created_at >= DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS current_count,
                SUM(created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)
                    AND created_at < DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS previous_count
         FROM car_shops
         WHERE archived_at IS NULL
           AND created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)`,
      );
      const [[userGrowth]] = await pool.execute(
        `SELECT SUM(created_at >= DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS current_count,
                SUM(created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)
                    AND created_at < DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS previous_count
         FROM users
         WHERE role <> 'superadmin'
           AND created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)`,
      );
      const [[subscriptionGrowth]] = await pool.execute(
        `SELECT SUM(created_at >= DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS current_count,
                SUM(created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)
                    AND created_at < DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS previous_count
         FROM car_shop_subscriptions
         WHERE created_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)`,
      );
      const [[revenueGrowth]] = await pool.execute(
        `SELECT SUM(payment_date >= DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS current_amount,
                SUM(payment_date >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)
                    AND payment_date < DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01')) AS previous_amount
         FROM car_shop_payments pay
         JOIN car_shops gs ON gs.id = pay.shop_id
         WHERE gs.archived_at IS NULL AND pay.payment_status = 'paid'
           AND payment_date >= DATE_SUB(DATE_FORMAT(CURRENT_DATE(), '%Y-%m-01'), INTERVAL 1 MONTH)`,
      );

      return response.json({
        data: {
          totalGoldShops: number(shopStats.total_shops),
          activeGoldShops: number(shopStats.active_shops),
          pendingGoldShops: number(shopStats.pending_shops),
          rejectedGoldShops: number(shopStats.rejected_shops),
          totalUsers: number(userStats.total_users),
          activeSubscriptions: number(shopStats.active_subscriptions),
          expiredSubscriptions: number(shopStats.expired_subscriptions),
          totalRevenue: number(revenueStats.total_revenue),
          changes: {
            totalGoldShops: growthPercent(shopGrowth.current_count, shopGrowth.previous_count),
            totalUsers: growthPercent(userGrowth.current_count, userGrowth.previous_count),
            activeSubscriptions: growthPercent(subscriptionGrowth.current_count, subscriptionGrowth.previous_count),
            totalRevenue: growthPercent(revenueGrowth.current_amount, revenueGrowth.previous_amount),
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/analytics", async (request, response, next) => {
    try {
      const buckets = monthBuckets();
      const startDate = `${buckets[0].key}-01`;
      const endDate = `${formatMonthKey(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1))}-01`;
      const [
        [revenueRows],
        [registrationRows],
        [subscriptionRows],
        [shopStatusRows],
        [recentShops],
        [recentPayments],
        [recentHelpRequests],
      ] = await Promise.all([
        pool.execute(
          `SELECT DATE_FORMAT(pay.payment_date, '%Y-%m') AS period, SUM(pay.amount) AS value
           FROM car_shop_payments pay
           JOIN car_shops gs ON gs.id = pay.shop_id
           WHERE gs.archived_at IS NULL AND pay.payment_status = 'paid'
             AND pay.payment_date >= ? AND pay.payment_date < ?
           GROUP BY period`,
          [startDate, endDate],
        ),
        pool.execute(
          `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS value
           FROM car_shops
           WHERE archived_at IS NULL AND created_at >= ? AND created_at < ?
           GROUP BY period`,
          [startDate, endDate],
        ),
        pool.execute(
          `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period, COUNT(*) AS value
           FROM car_shop_subscriptions
           WHERE created_at >= ? AND created_at < ?
           GROUP BY period`,
          [startDate, endDate],
        ),
        pool.execute(
          `SELECT SUM(CASE WHEN gs.status = 'active' THEN 1 ELSE 0 END) AS active,
                  SUM(CASE WHEN s.subscription_status = 'expired'
                            OR (s.is_lifetime = 0 AND s.end_date IS NOT NULL AND s.end_date < CURRENT_DATE())
                           THEN 1 ELSE 0 END) AS expired
           FROM car_shops gs
           LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
           WHERE gs.archived_at IS NULL AND gs.approval_status = 'approved'`,
        ),
        pool.execute(
          `SELECT gs.id, gs.shop_code, gs.shop_name, gs.owner_name, gs.email, gs.mobile,
                  s.plan_name, gs.created_at, gs.approval_status
           FROM car_shops gs
           LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
           WHERE gs.archived_at IS NULL
           ORDER BY gs.created_at DESC, gs.id DESC
           LIMIT 8`,
        ),
        pool.execute(
          `SELECT pay.id, pay.payment_code, gs.shop_name, s.plan_name, pay.amount, pay.payment_date,
                  pay.payment_method, pay.payment_status
           FROM car_shop_payments pay
           JOIN car_shops gs ON gs.id = pay.shop_id
           JOIN car_shop_subscriptions s ON s.id = pay.subscription_id
           WHERE gs.archived_at IS NULL
           ORDER BY COALESCE(pay.payment_date, pay.created_at) DESC, pay.id DESC
           LIMIT 8`,
        ),
        pool.execute(
          `SELECT a.id, a.shop_id, a.actor_name, a.details, a.created_at,
                  gs.shop_name, gs.shop_code
           FROM car_shop_activity a
           JOIN car_shops gs ON gs.id = a.shop_id
           WHERE gs.archived_at IS NULL AND a.action = 'subscription.help_requested'
           ORDER BY a.created_at DESC, a.id DESC
           LIMIT 8`,
        ),
      ]);
      const byPeriod = (rows) => new Map(rows.map((row) => [row.period, number(row.value)]));
      const revenues = byPeriod(revenueRows);
      const registrations = byPeriod(registrationRows);
      const subscriptions = byPeriod(subscriptionRows);
      const periodSeries = (source, field) => buckets.map(({ key, label }) => ({ label, [field]: source.get(key) || 0 }));

      return response.json({
        data: {
          monthlyRevenue: periodSeries(revenues, "revenue"),
          shopRegistrations: periodSeries(registrations, "registrations"),
          subscriptionGrowth: periodSeries(subscriptions, "subscriptions"),
          shopStatus: {
            active: number(shopStatusRows[0]?.active),
            expired: number(shopStatusRows[0]?.expired),
          },
          recentShops,
          recentPayments: recentPayments.map((payment) => ({
            ...payment,
            id: Number(payment.id),
            paymentId: payment.payment_code,
            amount: number(payment.amount),
            payment_method: payment.payment_method === "upi"
              ? "UPI"
              : payment.payment_method === "razorpay"
                ? "Razorpay"
                : payment.payment_method
                  ? "Cash"
                  : "N/A",
          })),
          recentHelpRequests: recentHelpRequests.map((item) => {
            let parsedDetails = item.details;
            if (typeof parsedDetails === "string") {
              try {
                parsedDetails = JSON.parse(parsedDetails);
              } catch {
                parsedDetails = {};
              }
            }
            return {
              id: Number(item.id),
              shop_id: Number(item.shop_id),
              shop_name: item.shop_name,
              shop_code: item.shop_code,
              actor_name: item.actor_name,
              message: parsedDetails?.message || "Agency requested subscription assistance.",
              current_plan: parsedDetails?.currentPlan || null,
              created_at: item.created_at,
            };
          }),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createSuperAdminDashboardRouter;
