const express = require("express");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");

const PLAN_COLUMNS = `
  id, plan_code, plan_name, description, plan_type, trial_days, trial_amount,
  monthly_price, quarterly_price, half_yearly_price, yearly_price, lifetime_price,
  duration_days, days_price, free_trial_days, max_branches, max_staff, max_users,
  max_products, max_monthly_invoices, grace_period_days, status, is_featured,
  display_order, features, created_at, updated_at
`;

const PRICE_FIELDS = [
  ["monthlyPrice", "monthly_price"],
  ["quarterlyPrice", "quarterly_price"],
  ["halfYearlyPrice", "half_yearly_price"],
  ["yearlyPrice", "yearly_price"],
];
const LIMIT_FIELDS = [
  ["maxBranches", "max_branches"],
  ["maxStaff", "max_staff"],
  ["maxUsers", "max_users"],
  ["maxProducts", "max_products"],
  ["maxMonthlyInvoices", "max_monthly_invoices"],
];

function requireSuperadmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a super admin to manage subscription plans." });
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

function optionalNumber(value, label, { integer = false, min = 0 } = {}) {
  if (value === "" || value === null || value === undefined) return { value: null };
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || (integer && !Number.isInteger(number))) {
    return { error: `${label} must be ${integer ? "a whole number" : "a number"} greater than or equal to ${min}.` };
  }
  return { value: number };
}

function normalizePlan(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Plan details must be an object." };
  }

  const planName = typeof body.planName === "string" ? body.planName.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const planType = body.planType;
  const status = body.status;
  if (planName.length < 2 || planName.length > 80) {
    return { error: "Plan name must be between 2 and 80 characters." };
  }
  if (description.length > 5000) return { error: "Plan description cannot exceed 5000 characters." };
  if (!["live", "trial", "lifetime"].includes(planType)) {
    return { error: "Select a valid plan type." };
  }
  if (!["active", "inactive"].includes(status)) {
    return { error: "Select a valid plan status." };
  }

  const values = {
    plan_name: planName,
    description: description || null,
    plan_type: planType,
    status,
  };
  for (const [field, column] of PRICE_FIELDS) {
    const parsed = optionalNumber(body[field], field, { min: 0 });
    if (parsed.error) return parsed;
    values[column] = parsed.value ?? 0;
  }

  const optionalFields = [
    ["trialDays", "trial_days", { integer: true, min: 1 }],
    ["trialAmount", "trial_amount", { min: 0 }],
    ["lifetimePrice", "lifetime_price", { min: 0.01 }],
    ["durationDays", "duration_days", { integer: true, min: 1 }],
    ["daysPrice", "days_price", { min: 0.01 }],
    ["freeTrialDays", "free_trial_days", { integer: true, min: 0 }],
    ["gracePeriodDays", "grace_period_days", { integer: true, min: 0 }],
    ["displayOrder", "display_order", { integer: true, min: 0 }],
  ];
  for (const [field, column, options] of optionalFields) {
    const parsed = optionalNumber(body[field], field, options);
    if (parsed.error) return parsed;
    values[column] = parsed.value ?? (["free_trial_days", "grace_period_days", "display_order"].includes(column) ? 0 : null);
  }

  for (const [field, column] of LIMIT_FIELDS) {
    const parsed = optionalNumber(body[field], field, { integer: true, min: 0 });
    if (parsed.error) return parsed;
    values[column] = parsed.value;
  }

  if (planType === "trial" && (values.trial_days === null || values.trial_amount === null)) {
    return { error: "Trial plans require trial days and a trial amount." };
  }
  if (planType === "lifetime" && values.lifetime_price === null) {
    return { error: "Lifetime plans require a one-time price." };
  }
  if (planType === "live" && (values.duration_days === null) !== (values.days_price === null)) {
    return { error: "Set both a custom term duration and price, or leave both empty." };
  }
  if (planType === "live" && PRICE_FIELDS.some(([, column]) => values[column] === null)) {
    return { error: "Live plans require prices for each billing period." };
  }

  const features = body.features === undefined ? {} : body.features;
  if (!features || typeof features !== "object" || Array.isArray(features)) {
    return { error: "Plan features must be an object." };
  }
  if (Object.values(features).some((enabled) => typeof enabled !== "boolean")) {
    return { error: "Plan feature values must be true or false." };
  }
  values.is_featured = body.isFeatured === true;
  values.features = JSON.stringify(features);
  return { data: values };
}

function createPlanCode(name) {
  const prefix = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "PLAN";
  return `${prefix}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function mapPlan(row) {
  const plan = { ...row, active_subscriptions: 0 };
  for (const [, column] of [...PRICE_FIELDS, ["trialAmount", "trial_amount"], ["lifetimePrice", "lifetime_price"], ["daysPrice", "days_price"]]) {
    if (plan[column] !== null && plan[column] !== undefined) plan[column] = Number(plan[column]);
  }
  for (const [, column] of [
    ["trialDays", "trial_days"],
    ["durationDays", "duration_days"],
    ["freeTrialDays", "free_trial_days"],
    ["maxBranches", "max_branches"],
    ["maxStaff", "max_staff"],
    ["maxUsers", "max_users"],
    ["maxProducts", "max_products"],
    ["maxMonthlyInvoices", "max_monthly_invoices"],
    ["gracePeriodDays", "grace_period_days"],
    ["displayOrder", "display_order"],
  ]) {
    if (plan[column] !== null && plan[column] !== undefined) plan[column] = Number(plan[column]);
  }
  if (typeof plan.features === "string") {
    try {
      plan.features = JSON.parse(plan.features);
    } catch (error) {
      throw new Error(`Could not decode features for subscription plan ${plan.id}: ${error.message}`);
    }
  }
  return plan;
}

function createSubscriptionPlanRouter(pool) {
  const router = express.Router();
  router.use(requireSuperadmin);

  router.get("/", async (request, response, next) => {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(request.query.pageSize, 10) || 10));
    const search = typeof request.query.search === "string" ? request.query.search.trim() : "";
    const status = ["active", "inactive"].includes(request.query.status) ? request.query.status : "all";
    const conditions = [];
    const parameters = [];
    if (search) {
      conditions.push("(plan_name LIKE ? OR plan_code LIKE ?)");
      parameters.push(`%${search}%`, `%${search}%`);
    }
    if (status !== "all") {
      conditions.push("status = ?");
      parameters.push(status);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    try {
      const [[countRow]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM subscription_plans ${where}`,
        parameters,
      );
      const [rows] = await pool.query(
        `SELECT ${PLAN_COLUMNS} FROM subscription_plans ${where}
         ORDER BY display_order ASC, created_at DESC, id DESC LIMIT ? OFFSET ?`,
        [...parameters, Number(pageSize), Number((page - 1) * pageSize)],
      );
      const [summaryRows] = await pool.execute(
        `SELECT COUNT(*) AS total_plans,
                SUM(status = 'active') AS active_plans,
                SUM(status = 'inactive') AS inactive_plans
         FROM subscription_plans`,
      );
      let activeCountByPlan = new Map();
      let totalAgenciesUsing = 0;
      try {
        const [usageRows] = await pool.execute(
          `SELECT s.plan_id, COUNT(*) AS active_subscriptions
           FROM gold_shops gs
           JOIN gold_shop_subscriptions s ON s.id = gs.current_subscription_id
           WHERE gs.archived_at IS NULL
             AND gs.status = 'active'
             AND s.subscription_status = 'active'
             AND s.payment_status = 'paid'
             AND (s.end_date IS NULL OR s.end_date >= CURRENT_DATE())
           GROUP BY s.plan_id`,
        );
        for (const item of usageRows) {
          const count = Number(item.active_subscriptions || 0);
          activeCountByPlan.set(Number(item.plan_id), count);
          totalAgenciesUsing += count;
        }
      } catch {
        // Subscription usage lookup is optional if agency tables are not yet populated.
      }
      const summary = summaryRows[0] || {};
      return response.json({
        plans: rows.map((row) => ({
          ...mapPlan(row),
          active_subscriptions: activeCountByPlan.get(Number(row.id)) || 0,
        })),
        summary: {
          total_plans: Number(summary.total_plans || 0),
          active_plans: Number(summary.active_plans || 0),
          inactive_plans: Number(summary.inactive_plans || 0),
          total_shops_using: totalAgenciesUsing,
        },
        pagination: {
          page,
          pageSize,
          total: Number(countRow.total || 0),
          totalPages: Math.max(1, Math.ceil(Number(countRow.total || 0) / pageSize)),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", async (request, response, next) => {
    const { data, error } = normalizePlan(request.body);
    if (error) return response.status(400).json({ message: error });

    try {
      const planCode = createPlanCode(data.plan_name);
      const columns = Object.keys(data);
      const [result] = await pool.execute(
        `INSERT INTO subscription_plans (plan_code, ${columns.join(", ")})
         VALUES (?, ${columns.map(() => "?").join(", ")})`,
        [planCode, ...columns.map((column) => data[column])],
      );
      const [rows] = await pool.execute(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [result.insertId]);
      return response.status(201).json({ message: "Subscription plan created.", plan: mapPlan(rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid plan ID." });
    try {
      const [rows] = await pool.execute(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [id]);
      if (!rows[0]) return response.status(404).json({ message: "Subscription plan not found." });
      return response.json({ plan: mapPlan(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid plan ID." });
    const { data, error } = normalizePlan(request.body);
    if (error) return response.status(400).json({ message: error });

    try {
      const [existing] = await pool.execute("SELECT id FROM subscription_plans WHERE id = ?", [id]);
      if (!existing[0]) return response.status(404).json({ message: "Subscription plan not found." });
      const columns = Object.keys(data);
      await pool.execute(
        `UPDATE subscription_plans SET ${columns.map((column) => `${column} = ?`).join(", ")} WHERE id = ?`,
        [...columns.map((column) => data[column]), id],
      );
      const [rows] = await pool.execute(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [id]);
      return response.json({ message: "Subscription plan updated.", plan: mapPlan(rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/:id/status", async (request, response, next) => {
    const id = Number(request.params.id);
    const status = request.body?.status;
    if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid plan ID." });
    if (!["active", "inactive"].includes(status)) return response.status(400).json({ message: "Select a valid plan status." });
    try {
      const [existing] = await pool.execute("SELECT id FROM subscription_plans WHERE id = ?", [id]);
      if (!existing[0]) return response.status(404).json({ message: "Subscription plan not found." });
      await pool.execute("UPDATE subscription_plans SET status = ? WHERE id = ?", [status, id]);
      return response.json({ message: `Plan ${status}.` });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/:id/duplicate", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid plan ID." });
    try {
      const [rows] = await pool.execute(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [id]);
      if (!rows[0]) return response.status(404).json({ message: "Subscription plan not found." });
      const original = mapPlan(rows[0]);
      const data = normalizePlan({
        ...original,
        planName: `${original.plan_name} (Copy)`.slice(0, 80),
        planType: original.plan_type,
        status: "inactive",
        trialDays: original.trial_days,
        trialAmount: original.trial_amount,
        monthlyPrice: original.monthly_price,
        quarterlyPrice: original.quarterly_price,
        halfYearlyPrice: original.half_yearly_price,
        yearlyPrice: original.yearly_price,
        lifetimePrice: original.lifetime_price,
        durationDays: original.duration_days,
        daysPrice: original.days_price,
        freeTrialDays: original.free_trial_days,
        maxBranches: original.max_branches,
        maxStaff: original.max_staff,
        maxUsers: original.max_users,
        maxProducts: original.max_products,
        maxMonthlyInvoices: original.max_monthly_invoices,
        gracePeriodDays: original.grace_period_days,
        isFeatured: Boolean(original.is_featured),
      });
      if (data.error) return response.status(400).json({ message: data.error });
      const columns = Object.keys(data.data);
      const [result] = await pool.execute(
        `INSERT INTO subscription_plans (plan_code, ${columns.join(", ")})
         VALUES (?, ${columns.map(() => "?").join(", ")})`,
        [createPlanCode(data.data.plan_name), ...columns.map((column) => data.data[column])],
      );
      const [created] = await pool.execute(`SELECT ${PLAN_COLUMNS} FROM subscription_plans WHERE id = ?`, [result.insertId]);
      return response.status(201).json({ message: "Subscription plan duplicated.", plan: mapPlan(created[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid plan ID." });
    try {
      const [result] = await pool.execute("DELETE FROM subscription_plans WHERE id = ?", [id]);
      if (!result.affectedRows) return response.status(404).json({ message: "Subscription plan not found." });
      return response.json({ message: "Subscription plan deleted." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createSubscriptionPlanRouter;
