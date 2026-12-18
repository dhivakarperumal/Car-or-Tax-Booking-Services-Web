const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { generateSuperAdminRecordCode } = require("../modules/recordCodes");

const uploadsDirectory = path.resolve(__dirname, "..", "..", "uploads", "gold-shops");
const profileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
}).single("profilePhoto");

function requireSuperadmin(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as a super admin to manage fleet agencies." });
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

function parseMultipartPayload(request, response, next) {
  if (typeof request.body?.payload === "string") {
    try {
      request.body = JSON.parse(request.body.payload);
    } catch {
      return response.status(400).json({ message: "Agency details must contain valid JSON." });
    }
  }
  return next();
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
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

function encryptAadhaar(value) {
  const key = crypto.scryptSync(process.env.JWT_SECRET, "gold-shop-aadhaar-v1", 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptAadhaar(value) {
  if (!String(value || "").startsWith("enc:v1:")) return value;
  const [, , ivHex, tagHex, dataHex] = value.split(":");
  try {
    const key = crypto.scryptSync(process.env.JWT_SECRET, "gold-shop-aadhaar-v1", 32);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
  } catch (cause) {
    const error = new Error("Could not decrypt stored agency identity data.");
    error.cause = cause;
    throw error;
  }
}

function normalizeShop(body, { creating }) {
  const value = (key) => typeof body?.[key] === "string" ? body[key].trim() : "";
  const shopName = value("shopName");
  const ownerName = value("ownerName");
  const mobile = value("mobile");
  const email = value("email").toLowerCase();
  const aadhaar = value("aadhaarNumber");
  const address = value("address");
  const city = value("city");
  const district = value("district");
  const state = value("state");
  const pincode = value("pincode");
  const gstNumber = value("gstNumber").toUpperCase();
  const notes = value("notes");
  const credentials = body?.credentials;
  if (shopName.length < 2 || shopName.length > 150) return { error: "Agency name must be between 2 and 150 characters." };
  if (ownerName.length < 2 || ownerName.length > 150) return { error: "Owner name must be between 2 and 150 characters." };
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "Enter a valid 10-digit Indian mobile number." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) return { error: "Enter a valid email address." };
  if (!/^\d{12}$/.test(aadhaar)) return { error: "Aadhaar number must contain exactly 12 digits." };
  if (gstNumber && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstNumber)) {
    return { error: "Enter a valid 15-character GSTIN." };
  }
  if (!address || address.length > 2000) return { error: "Agency address is required and must be 2000 characters or fewer." };
  if (!city || city.length > 120 || !district || district.length > 120 || !state || state.length > 120) {
    return { error: "Enter valid city, district, and state values." };
  }
  if (!/^[1-9]\d{5}$/.test(pincode)) return { error: "Enter a valid 6-digit Indian pincode." };
  if (notes.length > 5000) return { error: "Admin notes cannot exceed 5000 characters." };
  const maxBranches = Number(body.maxBranches ?? 1);
  const maxStaff = Number(body.maxStaff ?? 1);
  if (!Number.isSafeInteger(maxBranches) || maxBranches < 1 || !Number.isSafeInteger(maxStaff) || maxStaff < 1) {
    return { error: "Branch and staff limits must be positive whole numbers." };
  }
  if (creating) {
    const username = typeof credentials?.username === "string" ? credentials.username.trim() : "";
    const password = typeof credentials?.password === "string" ? credentials.password : "";
    if (!/^[A-Za-z0-9._@+-]{3,150}$/.test(username)) return { error: "Enter a valid agency admin username." };
    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return { error: "Agency admin password must be at least 8 characters and no more than 72 bytes." };
    }
    return {
      data: {
        shop_name: shopName,
        owner_name: ownerName,
        mobile,
        email,
        aadhaar_number: encryptAadhaar(aadhaar),
        gst_number: gstNumber || null,
        address,
        city,
        district,
        state,
        pincode,
        max_branches: maxBranches,
        max_staff: maxStaff,
        notes: notes || null,
        owner_username: username,
        pending_password_hash: bcrypt.hashSync(password, 12),
      },
    };
  }
  return {
    data: {
      shop_name: shopName,
      owner_name: ownerName,
      mobile,
      email,
      aadhaar_number: encryptAadhaar(aadhaar),
      gst_number: gstNumber || null,
      address,
      city,
      district,
      state,
      pincode,
      max_branches: maxBranches,
      max_staff: maxStaff,
      notes: notes || null,
    },
  };
}

function profileFileExtension(file) {
  if (file.mimetype === "image/jpeg" && file.buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (file.mimetype === "image/png" && file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
}

function mapShop(row, { includeAadhaar = true } = {}) {
  if (!row) return null;
  const safeRow = { ...row };
  delete safeRow.pending_password_hash;
  if (!includeAadhaar) delete safeRow.aadhaar_number;
  const endDate = row.account_end_date ? String(row.account_end_date).slice(0, 10) : "";
  const expired = Boolean(endDate) && endDate < new Date().toISOString().slice(0, 10);
  const shop = {
    ...safeRow,
    ...(includeAadhaar ? { aadhaar_number: decryptAadhaar(row.aadhaar_number) } : {}),
    max_branches: Number(row.max_branches || 1),
    max_staff: Number(row.max_staff || 1),
    subscription_amount: row.subscription_amount == null ? null : Number(row.subscription_amount),
    amount: row.subscription_amount == null ? null : Number(row.subscription_amount),
    is_lifetime: Number(row.is_lifetime || 0),
    subscription_status: expired ? "expired" : row.subscription_status,
    subscription_is_current: Boolean(row.current_subscription_id)
      && row.subscription_status !== "expired"
      && row.payment_status === "paid"
      && !expired,
    active_subscriptions: Boolean(row.current_subscription_id)
      && row.subscription_status === "active"
      && row.payment_status === "paid"
      && !expired ? 1 : 0,
    current_payment_status: row.current_payment_status || row.payment_status || null,
  };
  return shop;
}

function createShopRouter(pool) {
  const router = express.Router();
  router.use(requireSuperadmin);

  async function getShop(id, connection = pool) {
    const [rows] = await connection.execute(
      `SELECT gs.*, ou.user_id AS owner_user_uuid, ou.username AS owner_login_username,
              cu.username AS created_by_name, uu.username AS updated_by_name,
              s.plan_name, s.duration, s.duration_days, s.amount AS subscription_amount,
              s.start_date AS account_start_date, s.end_date AS account_end_date,
              s.subscription_status, s.payment_status,
              s.id AS subscription_id, s.is_lifetime,
              p.plan_type AS account_plan_type,
              pay.id AS current_payment_id, pay.payment_status AS current_payment_status
       FROM car_shops gs
       LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
       LEFT JOIN subscription_plans p ON p.id = s.plan_id
       LEFT JOIN car_shop_payments pay ON pay.subscription_id = s.id
       LEFT JOIN users ou ON ou.id = gs.owner_user_id
       LEFT JOIN users cu ON cu.user_id = gs.created_by_user_id
       LEFT JOIN users uu ON uu.user_id = gs.updated_by_user_id
       WHERE gs.id = ? AND gs.archived_at IS NULL LIMIT 1`,
      [id],
    );
    return mapShop(rows[0]);
  }

  async function recordActivity(connection, shopId, request, action, details = null) {
    await connection.execute(
      `INSERT INTO car_shop_activity (shop_id, action, actor_user_id, actor_name, details)
       VALUES (?, ?, ?, 'Super Admin', ?)`,
      [shopId, action, request.auth.user_id || String(request.auth.id || ""), details ? JSON.stringify(details) : null],
    );
  }

  async function createSubscription(connection, shopId, planId, duration, startDateValue, request) {
    const startDate = parseDate(startDateValue);
    if (!Number.isInteger(Number(planId)) || Number(planId) < 1 || !startDate) {
      const error = new Error("Select a valid subscription plan and start date.");
      error.status = 400;
      throw error;
    }
    const [plans] = await connection.execute("SELECT * FROM subscription_plans WHERE id = ? AND status = 'active'", [Number(planId)]);
    const plan = plans[0];
    if (!plan) {
      const error = new Error("The selected subscription plan is unavailable.");
      error.status = 400;
      throw error;
    }
    const planType = String(plan.plan_type).toLowerCase();
    let amount;
    let endDate = null;
    let periodStart = startDate;
    let chosenDuration = duration;
    let durationDays = null;

    if (planType === "trial") {
      chosenDuration = "days";
      durationDays = Number(plan.trial_days);
      amount = Number(plan.trial_amount);
      endDate = addDays(startDate, durationDays - 1);
    } else if (planType === "lifetime") {
      chosenDuration = "lifetime";
      amount = Number(plan.lifetime_price);
    } else {
      const freeTrialDays = Number(plan.free_trial_days || 0);
      if (freeTrialDays) periodStart = addDays(startDate, freeTrialDays);
      if (duration === "days") {
        durationDays = Number(plan.duration_days);
        amount = Number(plan.days_price);
        endDate = durationDays > 0 ? addDays(periodStart, durationDays - 1) : null;
      } else {
        const monthCounts = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 };
        if (!Object.hasOwn(monthCounts, duration)) {
          const error = new Error("Select a valid billing duration.");
          error.status = 400;
          throw error;
        }
        amount = Number(plan[`${duration}_price`]);
        const exclusiveEnd = addMonths(periodStart, monthCounts[duration]);
        endDate = addDays(exclusiveEnd, -1);
      }
    }
    if (!Number.isFinite(amount) || amount < 0 || (planType !== "trial" && amount <= 0)) {
      const error = new Error("The selected plan has no valid price for this billing duration.");
      error.status = 400;
      throw error;
    }
    if (planType === "trial" && (!Number.isInteger(durationDays) || durationDays < 1)) {
      const error = new Error("The selected trial plan has an invalid duration.");
      error.status = 400;
      throw error;
    }
    if (planType === "live" && duration === "days" && (!Number.isInteger(durationDays) || durationDays < 1)) {
      const error = new Error("The selected plan has no valid custom-day duration.");
      error.status = 400;
      throw error;
    }
    if (endDate && endDate < periodStart) {
      const error = new Error("Subscription end date cannot be before its start date.");
      error.status = 400;
      throw error;
    }
    const isLifetime = planType === "lifetime" ? 1 : 0;
    const [result] = await connection.execute(
      `INSERT INTO car_shop_subscriptions
        (shop_id, plan_id, plan_name, duration, duration_days, amount, start_date, end_date, is_lifetime, subscription_status, payment_status, created_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [shopId, plan.id, plan.plan_name, chosenDuration, durationDays, amount, periodStart, endDate, isLifetime,
        amount === 0 ? "active" : "pending", amount === 0 ? "paid" : "pending",
        request.auth.user_id || String(request.auth.id || "")],
    );
    const paymentCode = await generateSuperAdminRecordCode(connection, "payment");
    await connection.execute(
      `INSERT INTO car_shop_payments (payment_code, shop_id, subscription_id, amount, payment_status, payment_date)
       VALUES (?, ?, ?, ?, ?, ${amount === 0 ? "CURRENT_TIMESTAMP" : "NULL"})`,
      [paymentCode, shopId, result.insertId, amount, amount === 0 ? "paid" : "pending"],
    );
    await connection.execute(
      `UPDATE car_shops
       SET current_subscription_id = ?,
           status = CASE WHEN approval_status = 'approved' THEN 'inactive' ELSE status END
       WHERE id = ?`,
      [result.insertId, shopId],
    );
    return result.insertId;
  }

  async function getFullShop(id) {
    const shop = await getShop(id);
    if (!shop) return null;
    const [subscriptions] = await pool.execute(
      `SELECT id, plan_id, plan_name, duration, duration_days, amount, start_date, end_date,
              is_lifetime, subscription_status, payment_status, created_at
       FROM car_shop_subscriptions WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
      [id],
    );
    const [payments] = await pool.execute(
      `SELECT id, subscription_id, amount, transaction_id, razorpay_order_id, razorpay_payment_id,
              payment_method, payment_status, verification_remarks, payment_date, created_at
       FROM car_shop_payments WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
      [id],
    );
    const [documents] = await pool.execute(
      `SELECT id, original_name, mime_type, file_size, document_type, created_at
       FROM car_shop_documents WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
      [id],
    );
    const [activity] = await pool.execute(
      `SELECT id, action, actor_name, details, created_at
       FROM car_shop_activity WHERE shop_id = ? ORDER BY created_at DESC, id DESC`,
      [id],
    );
    for (const subscription of subscriptions) {
      subscription.amount = Number(subscription.amount);
      subscription.is_lifetime = Number(subscription.is_lifetime);
    }
    for (const payment of payments) payment.amount = Number(payment.amount);
    for (const event of activity) {
      if (typeof event.details === "string") event.details = JSON.parse(event.details);
    }
    return { ...shop, subscriptions, payments, documents, activity };
  }

  async function addProfilePhoto(connection, shopId, file, request) {
    if (!file) return null;
    const extension = profileFileExtension(file);
    if (!extension) {
      const error = new Error("The profile photo must be a valid JPG or PNG image.");
      error.status = 400;
      throw error;
    }
    const storedName = `${crypto.randomUUID()}.${extension}`;
    await fs.mkdir(uploadsDirectory, { recursive: true });
    await fs.writeFile(path.join(uploadsDirectory, storedName), file.buffer, { flag: "wx" });
    try {
      const url = `/uploads/gold-shops/${storedName}`;
      await connection.execute("UPDATE car_shops SET profile_photo_url = ? WHERE id = ?", [url, shopId]);
      await connection.execute(
        `INSERT INTO car_shop_documents
          (shop_id, original_name, stored_name, mime_type, file_size, uploaded_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [shopId, path.basename(file.originalname).slice(0, 255), storedName, file.mimetype, file.size,
          request.auth.user_id || String(request.auth.id || "")],
      );
      return storedName;
    } catch (error) {
      await fs.rm(path.join(uploadsDirectory, storedName), { force: true });
      throw error;
    }
  }

  router.get("/", async (request, response, next) => {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(request.query.pageSize, 10) || 10));
    const search = typeof request.query.search === "string" ? request.query.search.trim() : "";
    const status = ["active", "inactive", "pending", "suspended", "rejected"].includes(request.query.status)
      ? request.query.status : "all";
    const conditions = ["gs.archived_at IS NULL"];
    const params = [];
    if (search) {
      conditions.push("(gs.shop_name LIKE ? OR gs.shop_code LIKE ? OR gs.owner_name LIKE ? OR gs.mobile LIKE ?)");
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (status !== "all") {
      conditions.push("gs.status = ?");
      params.push(status);
    }
    if (request.query.planId && request.query.planId !== "all") {
      const planId = Number(request.query.planId);
      if (!Number.isInteger(planId) || planId < 1) return response.status(400).json({ message: "Invalid subscription plan filter." });
      conditions.push("s.plan_id = ?");
      params.push(planId);
    }
    const where = conditions.join(" AND ");
    try {
      const [[total]] = await pool.execute(`SELECT COUNT(*) AS total FROM car_shops gs LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id WHERE ${where}`, params);
      const [rows] = await pool.query(
        `SELECT gs.*, s.plan_name, s.duration, s.duration_days, s.amount AS subscription_amount,
                s.start_date AS account_start_date, s.end_date AS account_end_date,
                s.subscription_status, s.payment_status, s.id AS subscription_id, s.is_lifetime,
                p.plan_type AS account_plan_type,
                pay.id AS current_payment_id, pay.payment_status AS current_payment_status,
                CASE WHEN s.subscription_status = 'active' AND (s.end_date IS NULL OR s.end_date >= CURRENT_DATE()) THEN 1 ELSE 0 END AS subscription_is_current
         FROM car_shops gs
         LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
         LEFT JOIN subscription_plans p ON p.id = s.plan_id
         LEFT JOIN car_shop_payments pay ON pay.subscription_id = s.id
         WHERE ${where} ORDER BY gs.created_at DESC, gs.id DESC LIMIT ? OFFSET ?`,
        [...params, Number(pageSize), Number((page - 1) * pageSize)],
      );
      const [summaryRows] = await pool.execute(
        `SELECT COUNT(*) AS total_shops,
                SUM(gs.status = 'pending') AS pending_shops,
                SUM(gs.status = 'active' AND s.subscription_status = 'active'
                    AND s.payment_status = 'paid'
                    AND (s.end_date IS NULL OR s.end_date >= CURRENT_DATE())) AS active_shops
         FROM car_shops gs
         LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
         WHERE gs.archived_at IS NULL`,
      );
      const [[expired]] = await pool.execute(
        `SELECT COUNT(*) AS expired_subscriptions
         FROM car_shops gs JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
         WHERE gs.archived_at IS NULL AND (s.subscription_status = 'expired' OR (s.end_date IS NOT NULL AND s.end_date < CURRENT_DATE()))`,
      );
      const summary = summaryRows[0] || {};
      return response.json({
        shops: rows.map((row) => mapShop(row, { includeAadhaar: false })),
        summary: {
          total_shops: Number(summary.total_shops || 0),
          pending_shops: Number(summary.pending_shops || 0),
          active_shops: Number(summary.active_shops || 0),
          expired_subscriptions: Number(expired.expired_subscriptions || 0),
        },
        pagination: {
          page,
          pageSize,
          total: Number(total.total || 0),
          totalPages: Math.max(1, Math.ceil(Number(total.total || 0) / pageSize)),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", profileUpload, parseMultipartPayload, async (request, response, next) => {
    const { data, error } = normalizeShop(request.body, { creating: true });
    if (error) return response.status(400).json({ message: error });
    const connection = await pool.getConnection();
    let transactionStarted = false;
    let uploadedFileName = null;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const shopUuid = crypto.randomUUID();
      const shopCode = await generateSuperAdminRecordCode(connection, "agency");
      const [result] = await connection.execute(
        `INSERT INTO car_shops
          (shop_uuid, shop_code, ${Object.keys(data).join(", ")}, created_by_user_id, updated_by_user_id)
         VALUES (?, ?, ${Object.keys(data).map(() => "?").join(", ")}, ?, ?)`,
        [shopUuid, shopCode, ...Object.values(data),
          request.auth.user_id || String(request.auth.id || ""), request.auth.user_id || String(request.auth.id || "")],
      );
      await createSubscription(
        connection, result.insertId, request.body.subscription?.planId, request.body.subscription?.duration,
        request.body.subscription?.startDate, request,
      );
      uploadedFileName = await addProfilePhoto(connection, result.insertId, request.file, request);
      await recordActivity(connection, result.insertId, request, "shop.created");
      await connection.commit();
      transactionStarted = false;
      return response.status(201).json({ message: "Fleet agency created and submitted for approval.", shop: await getShop(result.insertId) });
    } catch (err) {
      if (transactionStarted) await connection.rollback();
      if (uploadedFileName) await fs.rm(path.join(uploadsDirectory, uploadedFileName), { force: true });
      if (err.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "An agency with this email or mobile number already exists." });
      return next(err);
    } finally {
      connection.release();
    }
  });

  router.get("/:id/payment", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    try {
      const shop = await getShop(id);
      if (!shop) return response.status(404).json({ message: "Fleet agency not found." });
      const full = await getFullShop(id);
      const payment = full.payments.find((item) => Number(item.subscription_id) === Number(shop.current_subscription_id)) || null;
      return response.json({ shop: full, payment });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/:id/documents/:documentId", async (request, response, next) => {
    const shopId = Number(request.params.id);
    const documentId = Number(request.params.documentId);
    if (!Number.isSafeInteger(shopId) || shopId < 1 || !Number.isSafeInteger(documentId) || documentId < 1) {
      return response.status(400).json({ message: "Invalid agency or document ID." });
    }
    try {
      const [documents] = await pool.execute(
        "SELECT original_name, stored_name, mime_type FROM car_shop_documents WHERE id = ? AND shop_id = ?",
        [documentId, shopId],
      );
      if (!documents[0]) return response.status(404).json({ message: "Agency document not found." });
      return response.download(path.join(uploadsDirectory, path.basename(documents[0].stored_name)), documents[0].original_name);
    } catch (error) {
      return next(error);
    }
  });

  router.get("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    try {
      const shop = await getFullShop(id);
      if (!shop) return response.status(404).json({ message: "Fleet agency not found." });
      return response.json({ shop });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", profileUpload, parseMultipartPayload, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    const { data, error } = normalizeShop(request.body, { creating: false });
    if (error) return response.status(400).json({ message: error });
    const connection = await pool.getConnection();
    let transactionStarted = false;
    let uploadedFileName = null;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const [existing] = await connection.execute("SELECT id, owner_user_id, owner_username FROM car_shops WHERE id = ? AND archived_at IS NULL FOR UPDATE", [id]);
      if (!existing[0]) {
        await connection.rollback();
        transactionStarted = false;
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      const columns = Object.keys(data);
      await connection.execute(
        `UPDATE car_shops SET ${columns.map((column) => `${column} = ?`).join(", ")}, updated_by_user_id = ? WHERE id = ?`,
        [...Object.values(data), request.auth.user_id || String(request.auth.id || ""), id],
      );
      if (existing[0].owner_user_id) {
        await connection.execute(
          "UPDATE users SET username = ?, email = ?, phone = ? WHERE id = ?",
          [existing[0].owner_username, data.email, data.mobile, existing[0].owner_user_id],
        );
      }
      uploadedFileName = await addProfilePhoto(connection, id, request.file, request);
      await recordActivity(connection, id, request, "shop.updated");
      await connection.commit();
      transactionStarted = false;
      return response.json({ message: "Fleet agency updated.", shop: await getShop(id) });
    } catch (err) {
      if (transactionStarted) await connection.rollback();
      if (uploadedFileName) await fs.rm(path.join(uploadsDirectory, uploadedFileName), { force: true });
      if (err.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "An agency or user with this email or mobile number already exists." });
      return next(err);
    } finally {
      connection.release();
    }
  });

  router.patch("/:id/status", async (request, response, next) => {
    const id = Number(request.params.id);
    const status = request.body?.status;
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    if (!["active", "suspended"].includes(status)) return response.status(400).json({ message: "Agency status must be active or suspended." });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT gs.approval_status, s.subscription_status, s.payment_status, s.end_date
         FROM car_shops gs LEFT JOIN car_shop_subscriptions s ON s.id = gs.current_subscription_id
         WHERE gs.id = ? AND gs.archived_at IS NULL FOR UPDATE`,
        [id],
      );
      if (!rows[0]) {
        await connection.rollback();
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      if (status === "active" && (rows[0].approval_status !== "approved"
        || rows[0].payment_status !== "paid"
        || rows[0].subscription_status !== "active"
        || (rows[0].end_date && String(rows[0].end_date).slice(0, 10) < new Date().toISOString().slice(0, 10)))) {
        await connection.rollback();
        return response.status(409).json({ message: "Approval and a current paid subscription are required to activate this agency." });
      }
      await connection.execute("UPDATE car_shops SET status = ?, updated_by_user_id = ? WHERE id = ?",
        [status, request.auth.user_id || String(request.auth.id || ""), id]);
      await recordActivity(connection, id, request, status === "active" ? "shop.activated" : "shop.suspended");
      await connection.commit();
      return response.json({ message: `Agency ${status}.` });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/:id/approve", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT id, shop_uuid, owner_name, owner_username, mobile, email, pending_password_hash,
                approval_status, owner_user_id, current_subscription_id
         FROM car_shops WHERE id = ? AND archived_at IS NULL FOR UPDATE`,
        [id],
      );
      const shop = rows[0];
      if (!shop) {
        await connection.rollback();
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      if (shop.approval_status !== "pending") {
        await connection.rollback();
        return response.status(409).json({ message: "Only pending agencies can be approved." });
      }
      const [currentSubscriptionRows] = await connection.execute(
        `SELECT s.subscription_status, s.payment_status, s.end_date, s.is_lifetime
         FROM car_shop_subscriptions s WHERE s.id = ?`,
        [shop.current_subscription_id],
      );
      const currentSubscription = currentSubscriptionRows[0];
      const canActivate = currentSubscription
        && currentSubscription.subscription_status === "active"
        && currentSubscription.payment_status === "paid"
        && (Number(currentSubscription.is_lifetime) === 1
          || !currentSubscription.end_date
          || String(currentSubscription.end_date).slice(0, 10) >= new Date().toISOString().slice(0, 10));
      let ownerUserId = shop.owner_user_id;
      if (!ownerUserId) {
        const userId = crypto.randomUUID();
        const [created] = await connection.execute(
          `INSERT INTO users (user_id, shop_uuid, customer_code, username, email, phone, password_hash, role, status)
           VALUES (?, ?, NULL, ?, ?, ?, ?, 'admin', 'active')`,
          [userId, shop.shop_uuid, shop.owner_username, shop.email, shop.mobile, shop.pending_password_hash],
        );
        ownerUserId = created.insertId;
      } else {
        await connection.execute(
          `UPDATE users
           SET shop_uuid = ?,
               role = CASE WHEN role = 'superadmin' THEN 'superadmin' ELSE 'admin' END,
               status = 'active'
           WHERE id = ?`,
          [shop.shop_uuid, ownerUserId],
        );
      }
      await connection.execute(
        `UPDATE car_shops SET approval_status = 'approved', owner_user_id = ?, pending_password_hash = NULL,
                status = ?,
                updated_by_user_id = ? WHERE id = ?`,
        [ownerUserId, canActivate ? "active" : "inactive", request.auth.user_id || String(request.auth.id || ""), id],
      );
      await recordActivity(connection, id, request, "shop.approved");
      await connection.commit();
      return response.json({
        message: "Fleet agency approved.",
        shop: await getShop(id),
        credentials: { identifier: shop.email },
      });
    } catch (error) {
      await connection.rollback();
      if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ message: "An account with this email or mobile number already exists." });
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/:id/reject", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute("SELECT id, approval_status FROM car_shops WHERE id = ? AND archived_at IS NULL FOR UPDATE", [id]);
      if (!rows[0]) {
        await connection.rollback();
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      if (rows[0].approval_status !== "pending") {
        await connection.rollback();
        return response.status(409).json({ message: "Only pending agencies can be rejected." });
      }
      await connection.execute("UPDATE car_shops SET approval_status = 'rejected', status = 'rejected', pending_password_hash = NULL WHERE id = ?", [id]);
      await recordActivity(connection, id, request, "shop.rejected");
      await connection.commit();
      return response.json({ message: "Fleet agency rejected." });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.delete("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute("SELECT id, owner_user_id FROM car_shops WHERE id = ? AND archived_at IS NULL FOR UPDATE", [id]);
      if (!rows[0]) {
        await connection.rollback();
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      await connection.execute("UPDATE car_shops SET archived_at = CURRENT_TIMESTAMP, status = 'inactive', pending_password_hash = NULL WHERE id = ?", [id]);
      if (rows[0].owner_user_id) {
        await connection.execute("UPDATE users SET status = 'inactive' WHERE id = ?", [rows[0].owner_user_id]);
      }
      await recordActivity(connection, id, request, "shop.archived");
      await connection.commit();
      return response.json({ message: "Fleet agency archived. Its history has been retained." });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  router.post("/:id/subscription", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Invalid agency ID." });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [shops] = await connection.execute("SELECT id FROM car_shops WHERE id = ? AND archived_at IS NULL FOR UPDATE", [id]);
      if (!shops[0]) {
        await connection.rollback();
        return response.status(404).json({ message: "Fleet agency not found." });
      }
      const subscriptionId = await createSubscription(
        connection, id, request.body?.planId, request.body?.duration, request.body?.startDate, request,
      );
      await recordActivity(connection, id, request, "subscription.created", { subscriptionId });
      await connection.commit();
      return response.status(201).json({ message: "Subscription created and awaits payment verification." });
    } catch (error) {
      await connection.rollback();
      return next(error);
    } finally {
      connection.release();
    }
  });

  async function verifyPayment(shopId, paymentId, body, request) {
    const method = body.paymentMethod;
    const transactionId = typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const remarks = typeof body.verificationRemarks === "string" ? body.verificationRemarks.trim() : "";
    if (!["cash", "upi"].includes(method)) {
      const error = new Error("Choose cash or UPI as the verified payment method.");
      error.status = 400;
      throw error;
    }
    if (transactionId.length > 191 || remarks.length > 1000) {
      const error = new Error("Transaction reference or remarks exceed the allowed length.");
      error.status = 400;
      throw error;
    }
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [payments] = await connection.execute(
        `SELECT pay.id, pay.subscription_id, pay.payment_status, s.subscription_status,
                s.end_date, s.is_lifetime, gs.approval_status, gs.current_subscription_id
         FROM car_shop_payments pay
         JOIN car_shop_subscriptions s ON s.id = pay.subscription_id
         JOIN car_shops gs ON gs.id = pay.shop_id
         WHERE pay.id = ? AND pay.shop_id = ? AND gs.archived_at IS NULL FOR UPDATE`,
        [paymentId, shopId],
      );
      const payment = payments[0];
      if (!payment) {
        await connection.rollback();
        const error = new Error("Subscription payment not found.");
        error.status = 404;
        throw error;
      }
      if (Number(payment.subscription_id) !== Number(payment.current_subscription_id)) {
        await connection.rollback();
        const error = new Error("Only the current subscription payment can be confirmed.");
        error.status = 409;
        throw error;
      }
      if (!["pending", "unpaid"].includes(payment.payment_status)) {
        await connection.rollback();
        const error = new Error("This payment has already been processed.");
        error.status = 409;
        throw error;
      }
      if (Number(payment.is_lifetime) !== 1 && payment.end_date
        && String(payment.end_date).slice(0, 10) < new Date().toISOString().slice(0, 10)) {
        await connection.rollback();
        const error = new Error("This subscription period has expired. Create a new subscription before confirming payment.");
        error.status = 409;
        throw error;
      }
      await connection.execute(
        `UPDATE car_shop_payments
         SET payment_status = 'paid', transaction_id = ?, payment_method = ?, verification_remarks = ?,
             verified_by_user_id = ?, payment_date = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [transactionId || null, method, remarks || null, request.auth.user_id || String(request.auth.id || ""), paymentId],
      );
      await connection.execute(
        "UPDATE car_shop_subscriptions SET payment_status = 'paid', subscription_status = 'active' WHERE id = ?",
        [payment.subscription_id],
      );
      if (payment.approval_status === "approved") {
        await connection.execute("UPDATE car_shops SET status = 'active', updated_by_user_id = ? WHERE id = ?",
          [request.auth.user_id || String(request.auth.id || ""), shopId]);
      }
      await recordActivity(connection, shopId, request, "payment.verified", { paymentId, method });
      await connection.commit();
      return getFullShop(shopId);
    } catch (error) {
      try { await connection.rollback(); } catch {}
      throw error;
    } finally {
      connection.release();
    }
  }

  router.put("/:id/payment/verify", async (request, response, next) => {
    const shopId = Number(request.params.id);
    if (!Number.isSafeInteger(shopId) || shopId < 1) return response.status(400).json({ message: "Invalid agency ID." });
    try {
      const shop = await getShop(shopId);
      if (!shop) return response.status(404).json({ message: "Fleet agency not found." });
      const payment = (await getFullShop(shopId)).payments
        .find((item) => Number(item.subscription_id) === Number(shop.current_subscription_id));
      if (!payment) return response.status(404).json({ message: "Current subscription payment not found." });
      const updatedShop = await verifyPayment(shopId, payment.id, request.body || {}, request);
      return response.json({ message: "Subscription payment confirmed.", shop: updatedShop });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/:id/payments/:paymentId/confirm", async (request, response, next) => {
    const shopId = Number(request.params.id);
    const paymentId = Number(request.params.paymentId);
    if (!Number.isSafeInteger(shopId) || shopId < 1 || !Number.isSafeInteger(paymentId) || paymentId < 1) {
      return response.status(400).json({ message: "Invalid agency or payment ID." });
    }
    try {
      const shop = await verifyPayment(shopId, paymentId, request.body || {}, request);
      return response.json({ message: "Subscription payment confirmed.", shop });
    } catch (error) {
      return next(error);
    }
  });

  router.use((error, request, response, next) => {
    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" || error.code === "LIMIT_FILE_COUNT" ? 413 : 400;
      return response.status(status).json({ message: error.message });
    }
    return next(error);
  });

  return router;
}

module.exports = createShopRouter;
