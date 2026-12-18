const express = require("express");
const jwt = require("jsonwebtoken");

const PAYMENT_METHODS = new Set(["cash", "upi", "razorpay"]);
const PAYMENT_STATUSES = new Set(["pending", "unpaid", "paid", "failed", "refunded"]);
const SORT_COLUMNS = {
  id: "pay.id",
  paymentDate: "pay.payment_date",
  amount: "pay.amount",
  paymentStatus: "pay.payment_status",
  createdAt: "pay.created_at",
  endDate: "s.end_date",
};

function requireSuperadmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a super admin to manage payments." });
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

function positiveInteger(value, fallback, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? Math.min(number, maximum) : fallback;
}

function displayPaymentMethod(method) {
  if (!method) return "N/A";
  const lower = String(method).toLowerCase();
  if (lower === "upi") return "UPI";
  if (lower === "razorpay") return "Razorpay";
  return "Cash";
}

function dateOnly(value) {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mapPayment(row) {
  const startDate = dateOnly(row.start_date);
  const endDate = dateOnly(row.end_date);
  const today = dateOnly(new Date());
  const status = row.subscription_status;
  const expired = status !== "cancelled" && endDate && endDate < today;
  return {
    id: Number(row.payment_id),
    paymentId: row.payment_code,
    shopId: Number(row.shop_id),
    shopCode: row.shop_code,
    shopName: row.shop_name,
    ownerName: row.owner_name,
    email: row.email,
    mobile: row.mobile,
    planId: row.plan_id === null ? null : Number(row.plan_id),
    planName: row.plan_name || "No plan",
    subscriptionDuration: row.duration,
    subscriptionStartDate: startDate,
    subscriptionEndDate: endDate,
    subscriptionStatus: expired ? "expired" : status,
    amount: row.amount === null ? null : Number(row.amount),
    paymentStatus: row.payment_status || "pending",
    paymentMethod: displayPaymentMethod(row.payment_method),
    paymentReference: row.transaction_id || "—",
    transactionId: row.transaction_id || "PENDING",
    refundAmount: 0,
    daysRemaining: endDate
      ? Math.max(0, Math.ceil((new Date(`${endDate}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000))
      : null,
    hasPaymentRecord: row.payment_id !== null,
  };
}

function createSuperAdminPaymentRouter(pool) {
  const router = express.Router();
  router.use(requireSuperadmin);

  router.get("/overview", async (request, response, next) => {
    try {
      const [[row]] = await pool.execute(
        `SELECT COUNT(pay.id) AS total_payments,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'paid' THEN pay.amount ELSE 0 END), 0) AS total_amount_collected,
                SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN 1 ELSE 0 END) AS pending_payments_count,
                COALESCE(SUM(CASE WHEN pay.payment_status IN ('pending', 'unpaid') THEN pay.amount ELSE 0 END), 0) AS pending_payments_amount,
                SUM(CASE WHEN pay.payment_status = 'failed' THEN 1 ELSE 0 END) AS failed_payments_count,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'failed' THEN pay.amount ELSE 0 END), 0) AS failed_payments_amount,
                SUM(CASE WHEN pay.payment_status = 'refunded' THEN 1 ELSE 0 END) AS refunded_payments_count,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'refunded' THEN pay.amount ELSE 0 END), 0) AS refunded_payments_amount,
                SUM(CASE WHEN pay.payment_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_payments_count,
                COALESCE(SUM(CASE WHEN pay.payment_status = 'cancelled' THEN pay.amount ELSE 0 END), 0) AS cancelled_payments_amount
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         WHERE gs.archived_at IS NULL`,
      );
      return response.json({
        data: {
          totalPayments: Number(row.total_payments || 0),
          totalAmountCollected: Number(row.total_amount_collected || 0),
          pendingPaymentsCount: Number(row.pending_payments_count || 0),
          pendingPaymentsAmount: Number(row.pending_payments_amount || 0),
          failedPaymentsCount: Number(row.failed_payments_count || 0),
          failedPaymentsAmount: Number(row.failed_payments_amount || 0),
          refundedPaymentsCount: Number(row.refunded_payments_count || 0),
          refundedPaymentsAmount: Number(row.refunded_payments_amount || 0),
          cancelledPaymentsCount: Number(row.cancelled_payments_count || 0),
          cancelledPaymentsAmount: Number(row.cancelled_payments_amount || 0),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", async (request, response, next) => {
    const page = positiveInteger(request.query.page, 1, 1000000);
    const limit = positiveInteger(request.query.limit, 10, 100);
    const offset = (page - 1) * limit;
    const shopType = request.query.shopType || "all";
    if (!["all", "trial", "expired", "today-expired"].includes(shopType)) {
      return response.status(400).json({ message: "Select a valid payment view." });
    }

    const planShopView = shopType !== "all";
    const conditions = ["gs.archived_at IS NULL"];
    const values = [];
    if (planShopView) {
      conditions.push("s.id = gs.current_subscription_id");
      if (shopType === "trial") {
        conditions.push("s.is_lifetime = 0 AND s.end_date IS NOT NULL AND DATEDIFF(s.end_date, CURRENT_DATE()) BETWEEN 1 AND 6");
      } else if (shopType === "expired") {
        conditions.push("(s.subscription_status = 'expired' OR (s.is_lifetime = 0 AND s.end_date IS NOT NULL AND s.end_date < CURRENT_DATE()))");
      } else {
        conditions.push("s.is_lifetime = 0 AND s.end_date = CURRENT_DATE()");
      }
    }

    const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 120) : "";
    if (search) {
      conditions.push("(pay.payment_code LIKE ? OR gs.shop_name LIKE ? OR gs.shop_code LIKE ? OR gs.owner_name LIKE ? OR gs.email LIKE ? OR gs.shop_uuid LIKE ? OR pay.transaction_id LIKE ?)");
      const searchValue = `%${search}%`;
      values.push(searchValue, searchValue, searchValue, searchValue, searchValue, searchValue, searchValue);
    }
    if (request.query.status && !PAYMENT_STATUSES.has(request.query.status)) {
      return response.status(400).json({ message: "Select a valid payment status." });
    }
    if (request.query.status) {
      conditions.push("pay.payment_status = ?");
      values.push(request.query.status);
    }
    if (request.query.planId && /^\d+$/.test(String(request.query.planId))) {
      conditions.push("s.plan_id = ?");
      values.push(Number(request.query.planId));
    }
    if (request.query.paymentMethod) {
      if (!PAYMENT_METHODS.has(String(request.query.paymentMethod).trim().toLowerCase())) {
        return response.status(400).json({ message: "Select cash or UPI as the payment method." });
      }
      conditions.push("LOWER(pay.payment_method) = LOWER(?)");
      values.push(String(request.query.paymentMethod).trim());
    }
    if (request.query.paymentDate) {
      const paymentDate = String(request.query.paymentDate);
      const parsedPaymentDate = /^\d{4}-\d{2}-\d{2}$/.test(paymentDate)
        ? new Date(`${paymentDate}T00:00:00.000Z`)
        : null;
      if (!parsedPaymentDate || Number.isNaN(parsedPaymentDate.getTime())
        || parsedPaymentDate.toISOString().slice(0, 10) !== paymentDate) {
        return response.status(400).json({ message: "Enter a valid payment date." });
      }
      conditions.push("DATE(pay.payment_date) = ?");
      values.push(paymentDate);
    }

    const joins = planShopView
      ? `LEFT JOIN gold_shop_subscriptions s ON s.id = gs.current_subscription_id
         LEFT JOIN gold_shop_payments pay ON pay.subscription_id = s.id AND pay.shop_id = gs.id`
      : `JOIN gold_shop_payments pay ON pay.shop_id = gs.id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id`;
    const where = conditions.join(" AND ");
    const sortColumn = Object.hasOwn(SORT_COLUMNS, request.query.sortBy)
      ? SORT_COLUMNS[request.query.sortBy]
      : (planShopView ? "s.end_date" : "pay.id");
    const sortOrder = String(request.query.sortOrder).toUpperCase() === "ASC" ? "ASC" : "DESC";

    try {
      const [[count]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM gold_shops gs ${joins} WHERE ${where}`,
        values,
      );
      const [rows] = await pool.query(
        `SELECT pay.id AS payment_id, pay.payment_code, gs.id AS shop_id, gs.shop_code, gs.shop_uuid, gs.shop_name, gs.owner_name,
                gs.email, gs.mobile, s.plan_id, s.plan_name, s.duration, s.start_date, s.end_date,
                s.subscription_status, pay.amount, pay.payment_status, pay.payment_method,
                pay.transaction_id
         FROM gold_shops gs ${joins}
         WHERE ${where}
         ORDER BY ${sortColumn} ${sortOrder}, gs.id DESC
         LIMIT ? OFFSET ?`,
        [...values, Number(limit), Number(offset)],
      );
      const total = Number(count.total || 0);
      return response.json({
        data: {
          items: rows.map(mapPayment),
          pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    const paymentId = positiveInteger(request.params.id, 0);
    if (!paymentId) return response.status(400).json({ message: "Invalid payment ID." });
    try {
      const [rows] = await pool.execute(
        `SELECT pay.id AS payment_id, pay.payment_code, pay.amount, pay.transaction_id, pay.payment_method,
                pay.payment_status, pay.verification_remarks, pay.payment_date, pay.created_at,
                gs.shop_code, gs.shop_uuid, gs.shop_name, gs.owner_name, gs.mobile, gs.email, gs.gst_number,
                s.plan_name, s.duration, s.subscription_status, s.start_date, s.end_date
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         WHERE pay.id = ? AND gs.archived_at IS NULL`,
        [paymentId],
      );
      const row = rows[0];
      if (!row) return response.status(404).json({ message: "Payment not found." });
      return response.json({
        data: {
          paymentId: row.payment_code,
          amount: Number(row.amount),
          paymentStatus: row.payment_status,
          refundAmount: 0,
          transactionId: row.transaction_id || "PENDING",
          invoiceNumber: row.payment_code,
          paymentMethod: displayPaymentMethod(row.payment_method),
          paymentReference: row.transaction_id || "—",
          paymentDate: row.payment_date,
          createdAt: row.created_at,
          notes: row.verification_remarks,
          rejectionReason: row.payment_status === "failed" ? row.verification_remarks : null,
          shop: {
            name: row.shop_name,
            code: row.shop_code,
            owner: row.owner_name,
            mobile: row.mobile,
            email: row.email,
            gst: row.gst_number,
          },
          subscription: {
            planName: row.plan_name,
            duration: row.duration,
            status: row.subscription_status,
            startDate: dateOnly(row.start_date),
            endDate: dateOnly(row.end_date),
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/:id/approve", async (request, response, next) => {
    const paymentId = positiveInteger(request.params.id, 0);
    const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? request.body : {};
    const transactionId = typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const paymentReference = typeof body.paymentReference === "string" ? body.paymentReference.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const paymentMethod = typeof body.paymentMethod === "string" ? body.paymentMethod.trim().toLowerCase() : "";
    if (!paymentId) return response.status(400).json({ message: "Invalid payment ID." });
    if (!PAYMENT_METHODS.has(paymentMethod)) {
      return response.status(400).json({ message: "Choose cash or UPI as the verified payment method." });
    }
    if (transactionId.length > 191 || paymentReference.length > 191 || notes.length > 1000) {
      return response.status(400).json({ message: "Payment reference or notes exceed the allowed length." });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT pay.id, pay.shop_id, pay.subscription_id, pay.payment_status, s.end_date,
                s.is_lifetime, gs.approval_status, gs.current_subscription_id
         FROM gold_shop_payments pay
         JOIN gold_shop_subscriptions s ON s.id = pay.subscription_id
         JOIN gold_shops gs ON gs.id = pay.shop_id
         WHERE pay.id = ? AND gs.archived_at IS NULL FOR UPDATE`,
        [paymentId],
      );
      const payment = rows[0];
      if (!payment) {
        const error = new Error("Payment not found.");
        error.status = 404;
        throw error;
      }
      if (Number(payment.subscription_id) !== Number(payment.current_subscription_id)) {
        const error = new Error("Only the current subscription payment can be approved.");
        error.status = 409;
        throw error;
      }
      if (!["pending", "unpaid"].includes(payment.payment_status)) {
        const error = new Error("This payment has already been processed.");
        error.status = 409;
        throw error;
      }
      if (Number(payment.is_lifetime) !== 1 && payment.end_date
        && String(payment.end_date).slice(0, 10) < new Date().toISOString().slice(0, 10)) {
        const error = new Error("This subscription period has expired. Create a new subscription before approving payment.");
        error.status = 409;
        throw error;
      }
      const remarks = [
        paymentReference ? `Reference: ${paymentReference}` : "",
        notes,
      ].filter(Boolean).join("\n").slice(0, 1000);
      await connection.execute(
        `UPDATE gold_shop_payments
         SET payment_status = 'paid', transaction_id = ?, payment_method = ?, verification_remarks = ?,
             verified_by_user_id = ?, payment_date = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [transactionId || paymentReference || null, paymentMethod, remarks || null,
          request.auth.user_id || String(request.auth.id || ""), paymentId],
      );
      await connection.execute(
        "UPDATE gold_shop_subscriptions SET payment_status = 'paid', subscription_status = 'active' WHERE id = ?",
        [payment.subscription_id],
      );
      if (payment.approval_status === "approved") {
        await connection.execute(
          "UPDATE gold_shops SET status = 'active', updated_by_user_id = ? WHERE id = ?",
          [request.auth.user_id || String(request.auth.id || ""), payment.shop_id],
        );
      }
      await connection.commit();
      return response.json({ message: "Payment approved and subscription activated." });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/:id/reject", async (request, response, next) => {
    const paymentId = positiveInteger(request.params.id, 0);
    const reason = typeof request.body?.rejectionReason === "string" ? request.body.rejectionReason.trim() : "";
    if (!paymentId) return response.status(400).json({ message: "Invalid payment ID." });
    if (!reason || reason.length > 1000) {
      return response.status(400).json({ message: "Enter a rejection reason of up to 1000 characters." });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT pay.id, pay.shop_id, pay.subscription_id, pay.payment_status,
                gs.approval_status, gs.current_subscription_id
         FROM gold_shop_payments pay
         JOIN gold_shops gs ON gs.id = pay.shop_id
         WHERE pay.id = ? AND gs.archived_at IS NULL FOR UPDATE`,
        [paymentId],
      );
      const payment = rows[0];
      if (!payment) {
        const error = new Error("Payment not found.");
        error.status = 404;
        throw error;
      }
      if (Number(payment.subscription_id) !== Number(payment.current_subscription_id)) {
        const error = new Error("Only the current subscription payment can be rejected.");
        error.status = 409;
        throw error;
      }
      if (!["pending", "unpaid"].includes(payment.payment_status)) {
        const error = new Error("This payment has already been processed.");
        error.status = 409;
        throw error;
      }
      await connection.execute(
        `UPDATE gold_shop_payments SET payment_status = 'failed', verification_remarks = ?
         WHERE id = ?`,
        [reason, paymentId],
      );
      await connection.execute(
        "UPDATE gold_shop_subscriptions SET payment_status = 'failed', subscription_status = 'cancelled' WHERE id = ?",
        [payment.subscription_id],
      );
      if (payment.approval_status === "approved") {
        await connection.execute(
          "UPDATE gold_shops SET status = 'inactive' WHERE id = ?",
          [payment.shop_id],
        );
      }
      await connection.commit();
      return response.json({ message: "Payment rejected." });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  return router;
}

module.exports = createSuperAdminPaymentRouter;
