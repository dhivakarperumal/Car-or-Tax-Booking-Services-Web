const express = require("express");
const jwt = require("jsonwebtoken");

function requireSuperadmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a super admin to view revenue reports." });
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

function positiveInt(value, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? Math.min(number, maximum) : fallback;
}

function parseDateParam(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

function displayMethod(method) {
  if (!method) return "N/A";
  const lower = String(method).toLowerCase();
  if (lower === "upi") return "UPI";
  if (lower === "razorpay") return "Razorpay";
  if (lower === "cash") return "Cash";
  return method;
}

function csvCell(value) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function pctChange(current, previous) {
  const curr = Number(current || 0);
  const prev = Number(previous || 0);
  if (prev <= 0) return curr > 0 ? 100 : 0;
  return Number((((curr - prev) / prev) * 100).toFixed(1));
}

function buildFilterClauses(query, { includePaymentMethod = false } = {}) {
  const conditions = ["gs.archived_at IS NULL"];
  const params = [];

  const startDate = parseDateParam(query.startDate);
  const endDate = parseDateParam(query.endDate);
  if (startDate) {
    conditions.push("DATE(COALESCE(pay.payment_date, pay.created_at)) >= ?");
    params.push(startDate);
  }
  if (endDate) {
    conditions.push("DATE(COALESCE(pay.payment_date, pay.created_at)) <= ?");
    params.push(endDate);
  }
  if (query.planId && query.planId !== "all" && /^\d+$/.test(String(query.planId))) {
    conditions.push("s.plan_id = ?");
    params.push(Number(query.planId));
  }
  if (query.status && query.status !== "all" && ["paid", "pending", "unpaid", "failed", "refunded"].includes(query.status)) {
    conditions.push("pay.payment_status = ?");
    params.push(query.status);
  }
  if (includePaymentMethod && query.paymentMethod && query.paymentMethod !== "all") {
    conditions.push("LOWER(pay.payment_method) = LOWER(?)");
    params.push(String(query.paymentMethod).trim());
  }
  const search = typeof query.search === "string" ? query.search.trim().slice(0, 120) : "";
  if (search) {
    conditions.push("(gs.shop_name LIKE ? OR gs.shop_code LIKE ? OR gs.owner_name LIKE ? OR pay.transaction_id LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  return {
    hasExplicitFilter: Boolean(startDate || endDate || (query.planId && query.planId !== "all") || (query.status && query.status !== "all")),
    where: conditions.join(" AND "),
    params,
  };
}

function createSuperAdminRevenueRouter(pool) {
  const router = express.Router();
  router.use(requireSuperadmin);

  router.get("/overview", async (request, response, next) => {
    try {
      const [[summary]] = await pool.execute(
        `SELECT
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0) AS totalRevenue,
           SUM(CASE WHEN pay.payment_status = 'paid' THEN 1 ELSE 0 END) AS paidTransactions,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND DATE(COALESCE(pay.payment_date, pay.created_at)) = CURRENT_DATE() THEN pay.amount ELSE 0 END), 0) AS todayRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND DATE(COALESCE(pay.payment_date, pay.created_at)) = DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY) THEN pay.amount ELSE 0 END), 0) AS yesterdayRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND YEAR(COALESCE(pay.payment_date, pay.created_at)) = YEAR(CURRENT_DATE()) AND MONTH(COALESCE(pay.payment_date, pay.created_at)) = MONTH(CURRENT_DATE()) THEN pay.amount ELSE 0 END), 0) AS thisMonthRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND DATE_FORMAT(COALESCE(pay.payment_date, pay.created_at), '%Y-%m') = DATE_FORMAT(DATE_SUB(CURRENT_DATE(), INTERVAL 1 MONTH), '%Y-%m') THEN pay.amount ELSE 0 END), 0) AS lastMonthRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND YEAR(COALESCE(pay.payment_date, pay.created_at)) = YEAR(CURRENT_DATE()) THEN pay.amount ELSE 0 END), 0) AS thisYearRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' AND YEAR(COALESCE(pay.payment_date, pay.created_at)) = YEAR(CURRENT_DATE()) - 1 THEN pay.amount ELSE 0 END), 0) AS lastYearRevenue,
           COALESCE(SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN pay.amount ELSE 0 END), 0) AS pendingPaymentsAmount,
           SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN 1 ELSE 0 END) AS pendingPaymentsCount
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         WHERE gs.archived_at IS NULL`,
      );

      const [[subs]] = await pool.execute(
        `SELECT COUNT(*) AS activeSubscribers
         FROM gold_shops gs
         JOIN gold_shop_subscriptions s ON s.id = gs.current_subscription_id
         WHERE gs.archived_at IS NULL
           AND gs.status = 'active'
           AND s.subscription_status = 'active'
           AND s.payment_status = 'paid'
           AND (s.end_date IS NULL OR s.end_date >= CURRENT_DATE())`,
      );

      let filteredSummary = null;
      const filters = buildFilterClauses(request.query);
      if (filters.hasExplicitFilter) {
        const [[filteredRow]] = await pool.execute(
          `SELECT
             COUNT(pay.id) AS filteredTransactions,
             SUM(CASE WHEN pay.payment_status = 'paid' THEN 1 ELSE 0 END) AS filteredPaidCount,
             COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0) AS filteredRevenue,
             COALESCE(SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN pay.amount ELSE 0 END), 0) AS filteredPending
           FROM gold_shop_payments pay
           JOIN gold_shops gs ON gs.id = pay.shop_id
           JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
           WHERE ${filters.where}`,
          filters.params,
        );
        filteredSummary = {
          filteredTransactions: Number(filteredRow.filteredTransactions || 0),
          filteredPaidCount: Number(filteredRow.filteredPaidCount || 0),
          filteredRevenue: Number(filteredRow.filteredRevenue || 0),
          filteredPending: Number(filteredRow.filteredPending || 0),
        };
      }

      return response.json({
        data: {
          totalRevenue: Number(summary.totalRevenue || 0),
          paidTransactions: Number(summary.paidTransactions || 0),
          todayRevenue: Number(summary.todayRevenue || 0),
          todayGrowth: pctChange(summary.todayRevenue, summary.yesterdayRevenue),
          thisMonthRevenue: Number(summary.thisMonthRevenue || 0),
          monthGrowth: pctChange(summary.thisMonthRevenue, summary.lastMonthRevenue),
          thisYearRevenue: Number(summary.thisYearRevenue || 0),
          yearGrowth: pctChange(summary.thisYearRevenue, summary.lastYearRevenue),
          totalSubscriptionRevenue: Number(summary.totalRevenue || 0),
          activeSubscribers: Number(subs.activeSubscribers || 0),
          pendingPaymentsAmount: Number(summary.pendingPaymentsAmount || 0),
          pendingPaymentsCount: Number(summary.pendingPaymentsCount || 0),
          filteredSummary,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/analytics", async (request, response, next) => {
    try {
      const filters = buildFilterClauses({ ...request.query, status: "paid" });

      const [dailyRows] = await pool.execute(
        `SELECT DATE_FORMAT(COALESCE(pay.payment_date, pay.created_at), '%Y-%m-%d') AS dateKey,
                DATE_FORMAT(COALESCE(pay.payment_date, pay.created_at), '%d %b') AS label,
                COALESCE(SUM(pay.amount), 0) AS revenue
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
           AND COALESCE(pay.payment_date, pay.created_at) >= DATE_SUB(CURRENT_DATE(), INTERVAL 30 DAY)
         GROUP BY dateKey, label
         ORDER BY dateKey ASC`,
        filters.params,
      );

      const [weeklyRows] = await pool.execute(
        `SELECT YEARWEEK(COALESCE(pay.payment_date, pay.created_at), 1) AS weekKey,
                CONCAT('Wk ', WEEK(COALESCE(pay.payment_date, pay.created_at), 1)) AS label,
                COALESCE(SUM(pay.amount), 0) AS revenue
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
           AND COALESCE(pay.payment_date, pay.created_at) >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 WEEK)
         GROUP BY weekKey, label
         ORDER BY weekKey ASC`,
        filters.params,
      );

      const [monthlyRows] = await pool.execute(
        `SELECT DATE_FORMAT(COALESCE(pay.payment_date, pay.created_at), '%Y-%m') AS monthKey,
                DATE_FORMAT(COALESCE(pay.payment_date, pay.created_at), '%b %Y') AS label,
                COALESCE(SUM(pay.amount), 0) AS revenue
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
         GROUP BY monthKey, label
         ORDER BY monthKey ASC
         LIMIT 12`,
        filters.params,
      );

      const [yearlyRows] = await pool.execute(
        `SELECT YEAR(COALESCE(pay.payment_date, pay.created_at)) AS yearKey,
                CAST(YEAR(COALESCE(pay.payment_date, pay.created_at)) AS CHAR) AS label,
                COALESCE(SUM(pay.amount), 0) AS revenue
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
         GROUP BY yearKey, label
         ORDER BY yearKey ASC`,
        filters.params,
      );

      const monthly = monthlyRows.map((row) => ({ label: row.label, revenue: Number(row.revenue || 0) }));
      const growth = monthly.map((item, idx) => ({
        label: item.label,
        revenue: item.revenue,
        growthRate: idx === 0 ? 0 : pctChange(item.revenue, monthly[idx - 1].revenue),
      }));

      return response.json({
        data: {
          daily: dailyRows.map((row) => ({ date: row.dateKey, label: row.label, revenue: Number(row.revenue || 0) })),
          weekly: weeklyRows.map((row) => ({ label: row.label, revenue: Number(row.revenue || 0) })),
          monthly,
          yearly: yearlyRows.map((row) => ({ label: row.label, revenue: Number(row.revenue || 0) })),
          growth,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/subscription-revenue", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT p.id AS planId,
                p.plan_name AS planName,
                p.monthly_price AS monthlyPrice,
                COUNT(DISTINCT s.id) AS subscribersCount,
                SUM(CASE WHEN s.subscription_status = 'active' AND (s.end_date IS NULL OR s.end_date >= CURRENT_DATE()) THEN 1 ELSE 0 END) AS activeSubscriptions,
                SUM(CASE WHEN s.subscription_status = 'expired' OR (s.end_date IS NOT NULL AND s.end_date < CURRENT_DATE()) THEN 1 ELSE 0 END) AS expiredSubscriptions,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0) AS totalRevenue
         FROM subscription_plans p
         LEFT JOIN gold_shop_subscriptions s ON s.plan_id = p.id
         LEFT JOIN gold_shops gs ON gs.id = s.shop_id AND gs.archived_at IS NULL
         LEFT JOIN gold_shop_payments pay ON pay.subscription_id = s.id AND gs.id IS NOT NULL
         GROUP BY p.id, p.plan_name, p.monthly_price
         ORDER BY totalRevenue DESC, p.id ASC`,
      );

      const totalAllRevenue = rows.reduce((sum, item) => sum + Number(item.totalRevenue || 0), 0);
      const items = rows.map((row) => {
        const rev = Number(row.totalRevenue || 0);
        return {
          planId: Number(row.planId),
          planName: row.planName,
          monthlyPrice: Number(row.monthlyPrice || 0),
          subscribersCount: Number(row.subscribersCount || 0),
          activeSubscriptions: Number(row.activeSubscriptions || 0),
          expiredSubscriptions: Number(row.expiredSubscriptions || 0),
          totalRevenue: rev,
          percentageShare: totalAllRevenue > 0 ? Number(((rev / totalAllRevenue) * 100).toFixed(1)) : 0,
        };
      });

      return response.json({ data: { items, totalAllRevenue } });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/shop-revenue", async (request, response, next) => {
    const page = positiveInt(request.query.page, 1, 100000);
    const limit = positiveInt(request.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const conditions = ["gs.archived_at IS NULL"];
    const params = [];

    const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 120) : "";
    if (search) {
      conditions.push("(gs.shop_name LIKE ? OR gs.shop_code LIKE ? OR gs.owner_name LIKE ? OR gs.city LIKE ?)");
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (request.query.planId && request.query.planId !== "all" && /^\d+$/.test(String(request.query.planId))) {
      conditions.push("cs.plan_id = ?");
      params.push(Number(request.query.planId));
    }
    const where = conditions.join(" AND ");

    let having = "";
    const statusFilter = request.query.status;
    if (statusFilter === "paid") having = "HAVING paidAmount >= totalAmount AND totalAmount > 0";
    else if (statusFilter === "partial") having = "HAVING paidAmount > 0 AND pendingAmount > 0";
    else if (statusFilter === "pending") having = "HAVING pendingAmount > 0 AND paidAmount = 0";

    try {
      const [allGroups] = await pool.query(
        `SELECT gs.id AS shopId
         FROM gold_shops gs
         LEFT JOIN gold_shop_subscriptions cs ON cs.id = gs.current_subscription_id
         LEFT JOIN gold_shop_payments pay ON pay.shop_id = gs.id
         WHERE ${where}
         GROUP BY gs.id
         ${having ? having.replace(/paidAmount/g, "COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0)").replace(/totalAmount/g, "COALESCE(SUM(pay.amount), 0)").replace(/pendingAmount/g, "COALESCE(SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN pay.amount ELSE 0 END), 0)") : ""}`,
        params,
      );
      const total = allGroups.length;

      const [rows] = await pool.query(
        `SELECT gs.id AS shopId, gs.shop_code AS shopCode, gs.shop_name AS shopName,
                gs.owner_name AS ownerName, gs.city,
                COALESCE(cs.plan_name, 'No plan') AS planName,
                COALESCE(cs.duration, 'monthly') AS subscriptionDuration,
                COALESCE(SUM(pay.amount), 0) AS totalAmount,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0) AS paidAmount,
                COALESCE(SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN pay.amount ELSE 0 END), 0) AS pendingAmount,
                MAX(pay.payment_date) AS lastPaymentDate
         FROM gold_shops gs
         LEFT JOIN gold_shop_subscriptions cs ON cs.id = gs.current_subscription_id
         LEFT JOIN gold_shop_payments pay ON pay.shop_id = gs.id
         WHERE ${where}
         GROUP BY gs.id, gs.shop_code, gs.shop_name, gs.owner_name, gs.city, cs.plan_name, cs.duration
         ${having}
         ORDER BY paidAmount DESC, gs.id DESC
         LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      );

      const items = rows.map((row, idx) => {
        const totalAmount = Number(row.totalAmount || 0);
        const paidAmount = Number(row.paidAmount || 0);
        const pendingAmount = Number(row.pendingAmount || 0);
        const paymentStatus = totalAmount > 0 && pendingAmount === 0 && paidAmount >= totalAmount
          ? "paid"
          : paidAmount > 0 && pendingAmount > 0
            ? "partial"
            : "pending";
        return {
          sNo: offset + idx + 1,
          shopId: Number(row.shopId),
          shopCode: row.shopCode,
          shopName: row.shopName,
          ownerName: row.ownerName,
          city: row.city,
          planName: row.planName,
          subscriptionDuration: row.subscriptionDuration,
          totalAmount,
          paidAmount,
          pendingAmount,
          paymentStatus,
          lastPaymentDate: row.lastPaymentDate,
        };
      });

      return response.json({
        data: {
          items,
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/payments", async (request, response, next) => {
    const page = positiveInt(request.query.page, 1, 100000);
    const limit = positiveInt(request.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const filters = buildFilterClauses(request.query, { includePaymentMethod: true });

    try {
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}`,
        filters.params,
      );
      const total = Number(countRow.total || 0);

      const [rows] = await pool.query(
        `SELECT pay.id, pay.payment_code AS paymentCode, pay.transaction_id AS transactionId, pay.payment_method AS paymentMethod,
                pay.amount, pay.payment_status AS paymentStatus,
                COALESCE(pay.payment_date, pay.created_at) AS paymentDate,
                gs.shop_code AS shopCode, gs.shop_name AS shopName, s.plan_name AS planName
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
         ORDER BY pay.id DESC
         LIMIT ? OFFSET ?`,
        [...filters.params, Number(limit), Number(offset)],
      );

      const items = rows.map((row) => ({
        id: Number(row.id),
        transactionId: row.transactionId || "PENDING",
        invoiceNumber: row.paymentCode,
        shopCode: row.shopCode,
        shopName: row.shopName,
        planName: row.planName,
        paymentDate: row.paymentDate,
        paymentMethod: displayMethod(row.paymentMethod),
        amount: Number(row.amount || 0),
        refundAmount: 0,
        paymentStatus: row.paymentStatus,
      }));

      return response.json({
        data: {
          items,
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/shops/:shopId/details", async (request, response, next) => {
    const shopId = positiveInt(request.params.shopId, 0);
    if (!shopId) return response.status(400).json({ message: "Invalid agency ID." });
    try {
      const [shops] = await pool.execute(
        `SELECT id, shop_code, shop_name, owner_name, mobile, email, gst_number, address, city, state
         FROM gold_shops WHERE id = ? AND archived_at IS NULL LIMIT 1`,
        [shopId],
      );
      if (!shops[0]) return response.status(404).json({ message: "Fleet agency not found." });

      const [subscriptions] = await pool.execute(
        `SELECT id, plan_name, duration, amount, start_date, end_date, subscription_status
         FROM gold_shop_subscriptions WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
        [shopId],
      );
      const [payments] = await pool.execute(
        `SELECT id, transaction_id, payment_method, amount, payment_status, payment_date, created_at
         FROM gold_shop_payments WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
        [shopId],
      );

      const totalInvoiced = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const totalPaid = payments.filter((p) => p.payment_status === "paid").reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const pendingBalance = payments.filter((p) => ["pending", "unpaid"].includes(p.payment_status)).reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const totalRefunded = payments.filter((p) => p.payment_status === "refunded").reduce((sum, p) => sum + Number(p.amount || 0), 0);

      return response.json({
        data: {
          shop: shops[0],
          financialSummary: { totalInvoiced, totalPaid, pendingBalance, totalRefunded },
          subscriptions: subscriptions.map((s) => ({ ...s, amount: Number(s.amount || 0) })),
          payments: payments.map((p) => ({
            ...p,
            amount: Number(p.amount || 0),
            invoice_number: `INV-${String(p.id).padStart(4, "0")}`,
            payment_method: displayMethod(p.payment_method),
          })),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/payments/:paymentId/details", async (request, response, next) => {
    const paymentId = positiveInt(request.params.paymentId, 0);
    if (!paymentId) return response.status(400).json({ message: "Invalid payment ID." });
    try {
      const [rows] = await pool.execute(
        `SELECT pay.id, pay.payment_code, pay.amount, pay.transaction_id, pay.payment_method, pay.payment_status,
                COALESCE(pay.payment_date, pay.created_at) AS payment_date,
                gs.shop_name, gs.shop_code, gs.owner_name, gs.mobile, gs.email, gs.gst_number, gs.address, gs.city,
                s.plan_name, s.duration, s.start_date, s.end_date
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE pay.id = ? AND gs.archived_at IS NULL LIMIT 1`,
        [paymentId],
      );
      const row = rows[0];
      if (!row) return response.status(404).json({ message: "Payment invoice not found." });

      const amount = Number(row.amount || 0);
      return response.json({
        data: {
          id: Number(row.id),
          invoiceNumber: row.payment_code,
          paymentDate: row.payment_date,
          paymentStatus: row.payment_status,
          transactionId: row.transaction_id || "PENDING",
          paymentMethod: displayMethod(row.payment_method),
          amount,
          refundAmount: 0,
          netAmount: amount,
          shop: {
            name: row.shop_name,
            code: row.shop_code,
            owner: row.owner_name,
            mobile: row.mobile,
            email: row.email,
            gst: row.gst_number,
            address: row.address,
            city: row.city,
          },
          subscription: {
            planName: row.plan_name,
            duration: row.duration,
            startDate: row.start_date,
            endDate: row.end_date,
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/export", async (request, response, next) => {
    try {
      const filters = buildFilterClauses(request.query);
      const [rows] = await pool.query(
        `SELECT pay.id, pay.payment_code, pay.transaction_id, gs.shop_name, gs.shop_code, s.plan_name,
                COALESCE(pay.payment_date, pay.created_at) AS payment_date,
                pay.payment_method, pay.amount, pay.payment_status
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE ${filters.where}
         ORDER BY pay.id DESC
         LIMIT 5000`,
        filters.params,
      );

      const header = ["Txn ID", "Invoice No", "Agency Name", "Agency ID", "Plan", "Payment Date", "Method", "Amount", "Status"];
      const lines = [
        header.map(csvCell).join(","),
        ...rows.map((row) => [
          row.transaction_id || "PENDING",
          row.payment_code,
          row.shop_name,
          row.shop_code,
          row.plan_name,
          row.payment_date ? new Date(row.payment_date).toISOString().slice(0, 10) : "N/A",
          displayMethod(row.payment_method),
          Number(row.amount || 0),
          row.payment_status,
        ].map(csvCell).join(",")),
      ];
      response.setHeader("Content-Type", "text/csv; charset=utf-8");
      response.setHeader("Content-Disposition", "attachment; filename=\"drivenow_revenue_report.csv\"");
      return response.send(lines.join("\n"));
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createSuperAdminRevenueRouter;
