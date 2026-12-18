const crypto = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const { generateSuperAdminRecordCode } = require("../modules/recordCodes");

function requireAdmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an agency admin to manage your subscription." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired." });
  }

  if (request.auth?.role !== "admin") {
    return response.status(403).json({ message: "Agency admin access is required." });
  }
  return next();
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

function addDays(dateValue, days) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonths(dateValue, months) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

function parsePlanFeatures(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function mapActivePlan(row) {
  return {
    id: Number(row.id),
    plan_code: row.plan_code,
    plan_name: row.plan_name,
    description: row.description || "",
    plan_type: row.plan_type,
    trial_days: row.trial_days == null ? null : Number(row.trial_days),
    trial_amount: row.trial_amount == null ? null : Number(row.trial_amount),
    monthly_price: Number(row.monthly_price || 0),
    quarterly_price: Number(row.quarterly_price || 0),
    half_yearly_price: Number(row.half_yearly_price || 0),
    yearly_price: Number(row.yearly_price || 0),
    lifetime_price: row.lifetime_price == null ? null : Number(row.lifetime_price),
    duration_days: row.duration_days == null ? null : Number(row.duration_days),
    days_price: row.days_price == null ? null : Number(row.days_price),
    free_trial_days: Number(row.free_trial_days || 0),
    max_branches: row.max_branches == null ? null : Number(row.max_branches),
    max_staff: row.max_staff == null ? null : Number(row.max_staff),
    max_users: row.max_users == null ? null : Number(row.max_users),
    max_products: row.max_products == null ? null : Number(row.max_products),
    max_monthly_invoices: row.max_monthly_invoices == null ? null : Number(row.max_monthly_invoices),
    grace_period_days: Number(row.grace_period_days || 0),
    is_featured: Boolean(row.is_featured),
    features: parsePlanFeatures(row.features),
  };
}

function computePlanTerms(plan, duration, startDate) {
  const planType = String(plan.plan_type || "").toLowerCase();
  let chosenDuration = duration;
  let durationDays = null;
  let amount = 0;
  let endDate = null;
  const isLifetime = planType === "lifetime" ? 1 : 0;

  if (planType === "trial") {
    chosenDuration = "days";
    durationDays = Number(plan.trial_days);
    amount = Number(plan.trial_amount);
    if (!Number.isInteger(durationDays) || durationDays < 1) {
      const error = new Error("The selected trial plan has an invalid duration.");
      error.status = 400;
      throw error;
    }
    endDate = addDays(startDate, durationDays - 1);
  } else if (planType === "lifetime") {
    chosenDuration = "lifetime";
    amount = Number(plan.lifetime_price);
    endDate = null;
  } else {
    if (duration === "days") {
      durationDays = Number(plan.duration_days);
      amount = Number(plan.days_price);
      if (!Number.isInteger(durationDays) || durationDays < 1) {
        const error = new Error("The selected plan has no custom day duration configured.");
        error.status = 400;
        throw error;
      }
      endDate = addDays(startDate, durationDays - 1);
    } else {
      const monthCounts = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 };
      if (!Object.hasOwn(monthCounts, duration)) {
        const error = new Error("Select a valid billing duration.");
        error.status = 400;
        throw error;
      }
      amount = Number(plan[`${duration}_price`]);
      const exclusiveEnd = addMonths(startDate, monthCounts[duration]);
      endDate = addDays(exclusiveEnd, -1);
    }
  }

  if (!Number.isFinite(amount) || amount < 0 || (planType !== "trial" && amount <= 0)) {
    const error = new Error("The selected plan has no valid price for this billing duration.");
    error.status = 400;
    throw error;
  }

  return {
    chosenDuration,
    durationDays,
    amount: Number(amount.toFixed(2)),
    startDate,
    endDate,
    isLifetime,
  };
}

function getRazorpayCredentials() {
  const keyId = typeof process.env.RAZORPAY_KEY_ID === "string" ? process.env.RAZORPAY_KEY_ID.trim() : "";
  const keySecret = typeof process.env.RAZORPAY_KEY_SECRET === "string" ? process.env.RAZORPAY_KEY_SECRET.trim() : "";
  return {
    keyId,
    keySecret,
    configured: Boolean(keyId && keySecret),
  };
}

function verifyRazorpaySignature(orderId, paymentId, signature, keySecret) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  if (!/^[a-f0-9]+$/i.test(signature)) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const providedBuffer = Buffer.from(signature, "hex");
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}

function createAdminSubscriptionRouter(pool) {
  const router = express.Router();
  router.use(requireAdmin);

  async function findAgencyRow(auth, connection = pool) {
    const [rows] = await connection.execute(
      `SELECT gs.id, gs.shop_uuid, gs.shop_code, gs.shop_name, gs.owner_name,
              gs.mobile, gs.email, gs.status AS shop_status, gs.approval_status,
              gs.current_subscription_id,
              s.id AS subscription_id, s.plan_id, s.plan_name, s.duration, s.duration_days,
              s.amount AS subscription_amount, s.start_date, s.end_date, s.is_lifetime,
              s.subscription_status, s.payment_status AS sub_payment_status,
              p.plan_type,
              pay.id AS payment_id, pay.payment_code, pay.payment_status AS pay_payment_status,
              pay.payment_method, pay.transaction_id, pay.razorpay_order_id, pay.payment_date
       FROM car_shops gs
       LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
       LEFT JOIN subscription_plans p ON p.id = s.plan_id
       LEFT JOIN car_shop_payments pay ON pay.subscription_id = s.id
       WHERE gs.archived_at IS NULL
         AND (gs.owner_user_id = ? OR (? IS NOT NULL AND gs.id = ?))
       ORDER BY (gs.owner_user_id = ?) DESC, gs.id ASC
       LIMIT 1`,
      [auth.id, auth.gold_shop_id || null, auth.gold_shop_id || null, auth.id],
    );
    return rows[0] || null;
  }

  async function listActivePlans(connection = pool) {
    const [rows] = await connection.execute(
      `SELECT id, plan_code, plan_name, description, plan_type, trial_days, trial_amount,
              monthly_price, quarterly_price, half_yearly_price, yearly_price, lifetime_price,
              duration_days, days_price, free_trial_days, max_branches, max_staff, max_users,
              max_products, max_monthly_invoices, grace_period_days, is_featured, features
       FROM subscription_plans
       WHERE status = 'active'
       ORDER BY is_featured DESC, display_order ASC, id ASC`,
    );
    return rows.map(mapActivePlan);
  }

  async function getSubscriptionStatus(auth) {
    const [row, plans] = await Promise.all([findAgencyRow(auth), listActivePlans()]);
    const { keyId, configured: razorpayConfigured } = getRazorpayCredentials();

    if (!row) {
      return {
        hasAgency: false,
        isExpired: false,
        requiresRenewal: false,
        isExpiringSoon: false,
        isTrialPlan: false,
        shouldPromptRenewal: false,
        reason: "no_agency",
        agency: null,
        subscription: null,
        payment: null,
        plans,
        razorpayConfigured,
        razorpayKeyId: razorpayConfigured ? keyId : null,
      };
    }

    const today = dateOnly(new Date());
    const startDate = dateOnly(row.start_date);
    const endDate = dateOnly(row.end_date);
    const isLifetime = Number(row.is_lifetime || 0) === 1 || String(row.duration || "").toLowerCase() === "lifetime";
    const hasCurrentSub = Boolean(row.current_subscription_id && row.subscription_id);
    const paymentStatus = row.pay_payment_status || row.sub_payment_status || "pending";
    const dateExpired = Boolean(!isLifetime && endDate && endDate < today);
    const daysRemaining = isLifetime || !endDate
      ? null
      : Math.ceil((new Date(`${endDate}T00:00:00.000Z`) - new Date(`${today}T00:00:00.000Z`)) / 86400000);

    let reason = "active";
    if (!hasCurrentSub) {
      reason = "no_subscription";
    } else if (dateExpired || row.subscription_status === "expired" || row.subscription_status === "cancelled") {
      reason = "expired";
    } else if (paymentStatus !== "paid") {
      reason = "payment_pending";
    } else if (row.shop_status !== "active") {
      reason = "inactive";
    }

    const requiresRenewal = reason !== "active";
    const isExpired = reason === "expired";
    const isTrialPlan = hasCurrentSub && String(row.plan_type || "").toLowerCase() === "trial";
    const isExpiringSoon = !requiresRenewal && !isLifetime && daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 4;
    const shouldPromptRenewal = requiresRenewal || isExpiringSoon || isTrialPlan;

    return {
      hasAgency: true,
      isExpired,
      requiresRenewal,
      isExpiringSoon,
      isTrialPlan,
      shouldPromptRenewal,
      reason,
      agency: {
        id: Number(row.id),
        shop_code: row.shop_code,
        shop_name: row.shop_name,
        owner_name: row.owner_name,
        mobile: row.mobile,
        email: row.email,
        status: row.shop_status,
        approval_status: row.approval_status,
      },
      subscription: hasCurrentSub
        ? {
            id: Number(row.subscription_id),
            plan_id: Number(row.plan_id),
            plan_name: row.plan_name,
            plan_type: row.plan_type || (isLifetime ? "lifetime" : "live"),
            duration: row.duration,
            duration_days: row.duration_days == null ? null : Number(row.duration_days),
            amount: Number(row.subscription_amount || 0),
            start_date: startDate,
            end_date: endDate,
            is_lifetime: isLifetime,
            subscription_status: dateExpired ? "expired" : row.subscription_status,
            payment_status: paymentStatus,
            days_remaining: daysRemaining,
          }
        : null,
      payment: row.payment_id
        ? {
            id: Number(row.payment_id),
            payment_code: row.payment_code,
            payment_status: paymentStatus,
            payment_method: row.payment_method,
            transaction_id: row.transaction_id,
            razorpay_order_id: row.razorpay_order_id,
            payment_date: row.payment_date,
          }
        : null,
      plans,
      razorpayConfigured,
      razorpayKeyId: razorpayConfigured ? keyId : null,
    };
  }

  router.get("/status", async (request, response, next) => {
    try {
      return response.json(await getSubscriptionStatus(request.auth));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/history", async (request, response, next) => {
    try {
      const agency = await findAgencyRow(request.auth);
      if (!agency) {
        return response.json({ history: { current: null, upcoming: [], previous: [] } });
      }
      const [subscriptions] = await pool.execute(
        `SELECT s.id AS subscription_id, s.plan_name, s.duration, s.duration_days,
                s.amount, s.start_date, s.end_date, s.is_lifetime,
                s.subscription_status, s.payment_status,
                p.plan_type, p.trial_days
         FROM car_shop_subscriptions s
         LEFT JOIN subscription_plans p ON p.id = s.plan_id
         WHERE s.shop_id = ?
         ORDER BY s.start_date DESC, s.id DESC`,
        [agency.id],
      );
      const today = dateOnly(new Date());
      const mapped = subscriptions.map((row) => ({
        ...row,
        subscription_id: Number(row.subscription_id),
        amount: row.amount == null ? null : Number(row.amount),
        duration_days: row.duration_days == null ? null : Number(row.duration_days),
        trial_days: row.trial_days == null ? null : Number(row.trial_days),
        start_date: dateOnly(row.start_date),
        end_date: dateOnly(row.end_date),
        payment_status: row.payment_status || "pending",
        subscription_status: row.subscription_status || "pending",
      }));
      const current = mapped.find((item) =>
        String(item.subscription_status).toLowerCase() === "active"
        && String(item.payment_status).toLowerCase() === "paid"
        && (!item.end_date || item.end_date >= today)
      ) || null;
      const upcoming = mapped.filter((item) =>
        item.subscription_id !== current?.subscription_id
        && item.start_date && item.start_date > today
      );
      const previous = mapped.filter((item) =>
        item.subscription_id !== current?.subscription_id
        && !upcoming.some((future) => future.subscription_id === item.subscription_id)
      );
      return response.json({ history: { current, upcoming, previous } });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/plans", async (request, response, next) => {
    try {
      const plans = await listActivePlans();
      return response.json({ plans });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/create-order", async (request, response, next) => {
    const planId = Number(request.body?.planId);
    const duration = typeof request.body?.duration === "string" ? request.body.duration.trim() : "monthly";

    if (!Number.isInteger(planId) || planId < 1) {
      return response.status(400).json({ message: "Select a valid subscription plan." });
    }

    const connection = await pool.getConnection();
    try {
      const agency = await findAgencyRow(request.auth, connection);
      if (!agency) {
        return response.status(404).json({ message: "No fleet agency is linked to this admin account." });
      }
      if (agency.approval_status === "rejected" || agency.shop_status === "rejected") {
        return response.status(403).json({ message: "This agency application was rejected. Contact support." });
      }
      if (agency.shop_status === "suspended") {
        return response.status(403).json({ message: "This agency account is suspended. Contact Super Admin." });
      }

      const [planRows] = await connection.execute(
        "SELECT * FROM subscription_plans WHERE id = ? AND status = 'active' LIMIT 1",
        [planId],
      );
      const plan = planRows[0];
      if (!plan) {
        return response.status(404).json({ message: "The selected subscription plan is unavailable." });
      }

      const today = dateOnly(new Date());
      const terms = computePlanTerms(plan, duration, today);

      if (terms.amount === 0) {
        const [[priorSubs]] = await connection.execute(
          "SELECT COUNT(*) AS total FROM car_shop_subscriptions WHERE shop_id = ?",
          [agency.id],
        );
        if (Number(priorSubs.total || 0) > 0) {
          return response.status(400).json({
            message: "Free trial plans are only available for new onboarding. Please select a paid plan.",
          });
        }

        await connection.beginTransaction();
        const [subRes] = await connection.execute(
          `INSERT INTO car_shop_subscriptions
            (shop_id, plan_id, plan_name, duration, duration_days, amount, start_date, end_date, is_lifetime, subscription_status, payment_status, created_by_user_id)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 'active', 'paid', ?)`,
          [
            agency.id,
            plan.id,
            plan.plan_name,
            terms.chosenDuration,
            terms.durationDays,
            terms.startDate,
            terms.endDate,
            terms.isLifetime,
            request.auth.user_id || String(request.auth.id),
          ],
        );
        const paymentCode = await generateSuperAdminRecordCode(connection, "payment");
        await connection.execute(
          `INSERT INTO car_shop_payments
            (payment_code, shop_id, subscription_id, amount, payment_method, payment_status, payment_date, verification_remarks)
           VALUES (?, ?, ?, 0, 'upi', 'paid', CURRENT_TIMESTAMP, 'Zero-amount trial activated')`,
          [paymentCode, agency.id, subRes.insertId],
        );
        await connection.execute(
          `UPDATE car_shops
           SET current_subscription_id = ?,
               status = CASE WHEN approval_status = 'approved' THEN 'active' ELSE status END,
               updated_by_user_id = ?
           WHERE id = ?`,
          [subRes.insertId, request.auth.user_id || String(request.auth.id), agency.id],
        );
        await connection.execute(
          `INSERT INTO car_shop_activity (shop_id, action, actor_user_id, actor_name, details)
           VALUES (?, 'subscription.activated', ?, ?, ?)`,
          [
            agency.id,
            request.auth.user_id || String(request.auth.id),
            agency.owner_name || "Agency Admin",
            JSON.stringify({ planId: plan.id, planName: plan.plan_name, duration: terms.chosenDuration }),
          ],
        );
        await connection.commit();
        return response.json({
          freeActivated: true,
          message: "Trial plan activated.",
          status: await getSubscriptionStatus(request.auth),
        });
      }

      const { keyId, keySecret, configured } = getRazorpayCredentials();
      if (!configured) {
        return response.status(503).json({
          message: "Razorpay payment gateway is not configured on the server.",
        });
      }

      const amountPaise = Math.round(terms.amount * 100);
      if (!Number.isInteger(amountPaise) || amountPaise < 100) {
        return response.status(400).json({ message: "Plan amount must be at least ₹1 for Razorpay checkout." });
      }

      const receipt = `sub_${agency.id}_${Date.now()}`.slice(0, 40);
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      let rzpResponse;
      try {
        rzpResponse = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHeader}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: "INR",
            receipt,
            notes: {
              shop_id: String(agency.id),
              shop_code: agency.shop_code || "",
              plan_id: String(plan.id),
              plan_name: plan.plan_name,
              duration: terms.chosenDuration,
            },
          }),
        });
      } catch (networkError) {
        console.error("Razorpay network request failed:", networkError);
        return response.status(502).json({
          message: "Unable to reach Razorpay API. Check server internet connectivity.",
        });
      }

      const rzpData = await rzpResponse.json().catch(() => ({}));
      if (!rzpResponse.ok || !rzpData?.id) {
        console.error("Razorpay order creation failed:", rzpResponse.status, rzpData);
        const rzpDesc = rzpData?.error?.description || "";
        const message = rzpResponse.status === 401
          ? "Razorpay authentication failed. Update RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Backend/.env with valid active keys."
          : (rzpDesc || "Could not create Razorpay payment order.");
        return response.status(502).json({ message });
      }

      await connection.beginTransaction();
      const [subResult] = await connection.execute(
        `INSERT INTO car_shop_subscriptions
          (shop_id, plan_id, plan_name, duration, duration_days, amount, start_date, end_date, is_lifetime, subscription_status, payment_status, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)`,
        [
          agency.id,
          plan.id,
          plan.plan_name,
          terms.chosenDuration,
          terms.durationDays,
          terms.amount,
          terms.startDate,
          terms.endDate,
          terms.isLifetime,
          request.auth.user_id || String(request.auth.id),
        ],
      );
      const paymentCode = await generateSuperAdminRecordCode(connection, "payment");
      const [payResult] = await connection.execute(
        `INSERT INTO car_shop_payments
          (payment_code, shop_id, subscription_id, amount, razorpay_order_id, payment_method, payment_status)
         VALUES (?, ?, ?, ?, ?, 'razorpay', 'pending')`,
        [paymentCode, agency.id, subResult.insertId, terms.amount, rzpData.id],
      );
      await connection.commit();

      return response.status(201).json({
        keyId,
        order: {
          id: rzpData.id,
          amount: rzpData.amount,
          currency: rzpData.currency || "INR",
          receipt: rzpData.receipt,
        },
        subscriptionId: subResult.insertId,
        paymentId: payResult.insertId,
        planName: plan.plan_name,
        duration: terms.chosenDuration,
        amount: terms.amount,
        startDate: terms.startDate,
        endDate: terms.endDate,
        isLifetime: Boolean(terms.isLifetime),
        agency: {
          shop_name: agency.shop_name,
          owner_name: agency.owner_name,
          email: agency.email,
          mobile: agency.mobile,
        },
      });
    } catch (error) {
      try { await connection.rollback(); } catch {}
      if (error.status) {
        return response.status(error.status).json({ message: error.message });
      }
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/verify-payment", async (request, response, next) => {
    const orderId = typeof request.body?.razorpay_order_id === "string" ? request.body.razorpay_order_id.trim() : "";
    const paymentId = typeof request.body?.razorpay_payment_id === "string" ? request.body.razorpay_payment_id.trim() : "";
    const signature = typeof request.body?.razorpay_signature === "string" ? request.body.razorpay_signature.trim() : "";

    if (!orderId || !paymentId || !signature) {
      return response.status(400).json({ message: "Razorpay payment verification parameters are required." });
    }

    const { keySecret, configured } = getRazorpayCredentials();
    if (!configured) {
      return response.status(503).json({ message: "Razorpay payment gateway is not configured on the server." });
    }

    if (!verifyRazorpaySignature(orderId, paymentId, signature, keySecret)) {
      return response.status(400).json({ message: "Razorpay payment signature verification failed." });
    }

    const connection = await pool.getConnection();
    try {
      const agency = await findAgencyRow(request.auth, connection);
      if (!agency) {
        return response.status(404).json({ message: "No fleet agency is linked to this admin account." });
      }

      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT pay.id, pay.shop_id, pay.subscription_id, pay.payment_status,
                s.plan_id, s.plan_name, s.duration, gs.approval_status
         FROM car_shop_payments pay
         JOIN car_shop_subscriptions s ON s.id = pay.subscription_id
         JOIN car_shops gs ON gs.id = pay.shop_id
         WHERE pay.razorpay_order_id = ? AND pay.shop_id = ? AND gs.archived_at IS NULL
         FOR UPDATE`,
        [orderId, agency.id],
      );
      const payment = rows[0];
      if (!payment) {
        await connection.rollback();
        return response.status(404).json({ message: "Razorpay order record not found for this agency." });
      }

      if (payment.payment_status === "paid") {
        await connection.commit();
        return response.json({
          message: "Subscription payment already verified.",
          alreadyProcessed: true,
          status: await getSubscriptionStatus(request.auth),
        });
      }

      const actorId = request.auth.user_id || String(request.auth.id || "");
      await connection.execute(
        `UPDATE car_shop_payments
         SET payment_status = 'paid',
             transaction_id = ?,
             razorpay_payment_id = ?,
             razorpay_signature = ?,
             payment_method = 'razorpay',
             verification_remarks = 'Verified via Razorpay Checkout',
             verified_by_user_id = ?,
             payment_date = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [paymentId, paymentId, signature, actorId, payment.id],
      );

      await connection.execute(
        `UPDATE car_shop_subscriptions
         SET subscription_status = 'expired'
         WHERE shop_id = ? AND id != ? AND subscription_status = 'active'`,
        [agency.id, payment.subscription_id],
      );

      await connection.execute(
        `UPDATE car_shop_subscriptions
         SET payment_status = 'paid', subscription_status = 'active'
         WHERE id = ?`,
        [payment.subscription_id],
      );

      await connection.execute(
        `UPDATE car_shops
         SET current_subscription_id = ?,
             status = CASE WHEN approval_status = 'approved' THEN 'active' ELSE status END,
             updated_by_user_id = ?
         WHERE id = ?`,
        [payment.subscription_id, actorId, agency.id],
      );

      await connection.execute(
        `INSERT INTO car_shop_activity (shop_id, action, actor_user_id, actor_name, details)
         VALUES (?, 'subscription.renewed_razorpay', ?, ?, ?)`,
        [
          agency.id,
          actorId,
          agency.owner_name || "Agency Admin",
          JSON.stringify({
            subscriptionId: payment.subscription_id,
            planId: payment.plan_id,
            planName: payment.plan_name,
            duration: payment.duration,
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
          }),
        ],
      );

      await connection.commit();
      return response.json({
        message: "Payment verified and new plan activated!",
        status: await getSubscriptionStatus(request.auth),
      });
    } catch (error) {
      try { await connection.rollback(); } catch {}
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/payment-failed", async (request, response, next) => {
    const orderId = typeof request.body?.razorpay_order_id === "string" ? request.body.razorpay_order_id.trim() : "";
    const reason = typeof request.body?.reason === "string" ? request.body.reason.trim().slice(0, 900) : "Razorpay payment failed";
    if (!orderId) return response.status(400).json({ message: "Order ID is required." });

    try {
      const agency = await findAgencyRow(request.auth);
      if (!agency) return response.status(404).json({ message: "Agency not found." });

      const [rows] = await pool.execute(
        "SELECT id, subscription_id, payment_status FROM car_shop_payments WHERE razorpay_order_id = ? AND shop_id = ? LIMIT 1",
        [orderId, agency.id],
      );
      const payment = rows[0];
      if (!payment || payment.payment_status === "paid") {
        return response.json({ recorded: false });
      }

      await pool.execute(
        "UPDATE car_shop_payments SET payment_status = 'failed', verification_remarks = ? WHERE id = ? AND payment_status = 'pending'",
        [reason, payment.id],
      );
      await pool.execute(
        "UPDATE car_shop_subscriptions SET payment_status = 'failed', subscription_status = 'cancelled' WHERE id = ? AND payment_status = 'pending'",
        [payment.subscription_id],
      );
      return response.json({ recorded: true });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/ask-superadmin", async (request, response, next) => {
    const rawMessage = typeof request.body?.message === "string" ? request.body.message.trim() : "";
    const message = rawMessage.slice(0, 2000);
    const requestedPlanId = Number(request.body?.requestedPlanId) || null;
    const requestedDuration = typeof request.body?.requestedDuration === "string"
      ? request.body.requestedDuration.trim().slice(0, 32)
      : null;

    if (message.length < 5) {
      return response.status(400).json({ message: "Please enter a brief message for Super Admin (at least 5 characters)." });
    }

    try {
      const agency = await findAgencyRow(request.auth);
      if (!agency) {
        return response.status(404).json({ message: "No fleet agency is linked to this admin account." });
      }

      const actorId = request.auth.user_id || String(request.auth.id || "");
      const actorName = agency.owner_name || agency.shop_name || "Agency Admin";
      const details = {
        message,
        currentPlan: agency.plan_name || "None",
        subscriptionStatus: agency.subscription_status || "none",
        endDate: dateOnly(agency.end_date),
        requestedPlanId,
        requestedDuration,
      };

      await pool.execute(
        `INSERT INTO car_shop_activity (shop_id, action, actor_user_id, actor_name, details)
         VALUES (?, 'subscription.help_requested', ?, ?, ?)`,
        [agency.id, actorId, actorName, JSON.stringify(details)],
      );

      try {
        await pool.execute(
          `INSERT INTO contact_messages (name, email, phone, topic, booking_id, subject, message)
           VALUES (?, ?, ?, 'Subscription Request', ?, ?, ?)`,
          [
            actorName.slice(0, 120),
            (agency.email || "admin@drivenow.local").slice(0, 191),
            agency.mobile ? String(agency.mobile).slice(0, 32) : null,
            agency.shop_code ? String(agency.shop_code).slice(0, 64) : null,
            `Subscription Support · ${agency.shop_name}`.slice(0, 191),
            message,
          ],
        );
      } catch (contactError) {
        // Activity record is primary; contact_messages insert is secondary if table/columns differ.
        console.warn("Could not mirror ask-superadmin request to contact_messages:", contactError.message);
      }

      return response.status(201).json({
        message: "Your request has been sent to Super Admin.",
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createAdminSubscriptionRouter;
module.exports.computePlanTerms = computePlanTerms;
module.exports.verifyRazorpaySignature = verifyRazorpaySignature;
