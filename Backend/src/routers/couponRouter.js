const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage coupons." });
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

function cleanText(value, maxLength = 250) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function normalizeDate(value) {
  const raw = cleanText(value, 20);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

function parseCategories(value) {
  if (Array.isArray(value)) {
    const cleaned = value.map((v) => cleanText(String(v), 80)).filter(Boolean);
    return cleaned.length > 0 ? cleaned : ["All Vehicles"];
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      const parts = value.split(",").map((v) => v.trim()).filter(Boolean);
      if (parts.length > 0) return parts;
    }
  }
  return ["All Vehicles"];
}

function mapCouponRow(row) {
  return {
    ...row,
    discount_value: Number(row.discount_value || 0),
    min_booking_amount: Number(row.min_booking_amount || 0),
    max_discount_amount: row.max_discount_amount !== null && row.max_discount_amount !== undefined
      ? Number(row.max_discount_amount)
      : null,
    usage_limit: row.usage_limit !== null && row.usage_limit !== undefined ? Number(row.usage_limit) : null,
    used_count: Number(row.used_count || 0),
    valid_from: row.valid_from ? new Date(row.valid_from).toISOString().slice(0, 10) : "",
    valid_until: row.valid_until ? new Date(row.valid_until).toISOString().slice(0, 10) : "",
    applicable_categories: parseCategories(row.applicable_categories),
  };
}

function getUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

function getOwnerScope(request) {
  const ownerScoped = request.auth?.role === "admin";
  const userId = ownerScoped ? getUserId(request) : null;
  return {
    ownerScoped,
    userId,
    required: ownerScoped && !userId,
    clause: ownerScoped ? " AND created_by = ?" : "",
  };
}

function createCouponRouter(pool) {
  const router = express.Router();

  router.get("/", requireAdminAuth, async (request, response, next) => {
    const ownerScope = getOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    try {
      const [rows] = await pool.query(
        `SELECT * FROM coupons
         ${ownerScope.ownerScoped ? "WHERE created_by = ?" : ""}
         ORDER BY id DESC`,
        ownerScope.ownerScoped ? [ownerScope.userId] : [],
      );
      return response.json(rows.map(mapCouponRow));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdminAuth, async (request, response, next) => {
    const userId = getUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const code = cleanText(request.body?.code, 40).toUpperCase().replace(/\s+/g, "");
    const title = cleanText(request.body?.title, 120);
    const description = cleanText(request.body?.description, 500);
    const discountType = request.body?.discount_type === "Fixed" ? "Fixed" : "Percentage";
    const discountValue = Number(request.body?.discount_value);
    const minBookingAmount = Number(request.body?.min_booking_amount || 0);
    const maxDiscountAmount = request.body?.max_discount_amount !== "" && request.body?.max_discount_amount !== null && request.body?.max_discount_amount !== undefined
      ? Number(request.body.max_discount_amount)
      : null;
    const validFrom = normalizeDate(request.body?.valid_from);
    const validUntil = normalizeDate(request.body?.valid_until);
    const usageLimit = request.body?.usage_limit !== "" && request.body?.usage_limit !== null && request.body?.usage_limit !== undefined
      ? Number(request.body.usage_limit)
      : null;
    const applicableCategories = parseCategories(request.body?.applicable_categories);
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";

    if (!code || !/^[A-Z0-9_-]{3,40}$/.test(code)) {
      return response.status(400).json({ message: "Coupon code must be 3–40 letters, numbers, - or _." });
    }
    if (!title) {
      return response.status(400).json({ message: "Coupon title is required." });
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return response.status(400).json({ message: "Enter a discount value greater than zero." });
    }
    if (discountType === "Percentage" && discountValue > 100) {
      return response.status(400).json({ message: "Percentage discount cannot exceed 100%." });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO coupons
          (code, title, description, discount_type, discount_value, min_booking_amount, max_discount_amount, valid_from, valid_until, usage_limit, applicable_categories, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          code,
          title,
          description || null,
          discountType,
          discountValue,
          Number.isFinite(minBookingAmount) && minBookingAmount >= 0 ? minBookingAmount : 0,
          Number.isFinite(maxDiscountAmount) && maxDiscountAmount > 0 ? maxDiscountAmount : null,
          validFrom,
          validUntil,
          Number.isInteger(usageLimit) && usageLimit > 0 ? usageLimit : null,
          JSON.stringify(applicableCategories),
          status,
          userId,
        ],
      );

      const [rows] = await pool.execute("SELECT * FROM coupons WHERE id = ?", [result.insertId]);
      return response.status(201).json(mapCouponRow(rows[0]));
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: `Coupon code "${code}" already exists.` });
      }
      return next(error);
    }
  });

  router.put("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid coupon ID." });
    }
    const ownerScope = getOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    const code = cleanText(request.body?.code, 40).toUpperCase().replace(/\s+/g, "");
    const title = cleanText(request.body?.title, 120);
    const description = cleanText(request.body?.description, 500);
    const discountType = request.body?.discount_type === "Fixed" ? "Fixed" : "Percentage";
    const discountValue = Number(request.body?.discount_value);
    const minBookingAmount = Number(request.body?.min_booking_amount || 0);
    const maxDiscountAmount = request.body?.max_discount_amount !== "" && request.body?.max_discount_amount !== null && request.body?.max_discount_amount !== undefined
      ? Number(request.body.max_discount_amount)
      : null;
    const validFrom = normalizeDate(request.body?.valid_from);
    const validUntil = normalizeDate(request.body?.valid_until);
    const usageLimit = request.body?.usage_limit !== "" && request.body?.usage_limit !== null && request.body?.usage_limit !== undefined
      ? Number(request.body.usage_limit)
      : null;
    const applicableCategories = parseCategories(request.body?.applicable_categories);
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";

    if (!code || !/^[A-Z0-9_-]{3,40}$/.test(code)) {
      return response.status(400).json({ message: "Coupon code must be 3–40 letters, numbers, - or _." });
    }
    if (!title) {
      return response.status(400).json({ message: "Coupon title is required." });
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return response.status(400).json({ message: "Enter a discount value greater than zero." });
    }
    if (discountType === "Percentage" && discountValue > 100) {
      return response.status(400).json({ message: "Percentage discount cannot exceed 100%." });
    }

    try {
      const [existing] = await pool.execute(
        `SELECT id FROM coupons WHERE id = ?${ownerScope.clause}`,
        [id, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      if (!existing[0]) {
        return response.status(404).json({ message: "Coupon not found." });
      }

      await pool.execute(
        `UPDATE coupons
         SET code = ?, title = ?, description = ?, discount_type = ?, discount_value = ?,
             min_booking_amount = ?, max_discount_amount = ?, valid_from = ?, valid_until = ?,
             usage_limit = ?, applicable_categories = ?, status = ?
         WHERE id = ?${ownerScope.clause}`,
        [
          code,
          title,
          description || null,
          discountType,
          discountValue,
          Number.isFinite(minBookingAmount) && minBookingAmount >= 0 ? minBookingAmount : 0,
          Number.isFinite(maxDiscountAmount) && maxDiscountAmount > 0 ? maxDiscountAmount : null,
          validFrom,
          validUntil,
          Number.isInteger(usageLimit) && usageLimit > 0 ? usageLimit : null,
          JSON.stringify(applicableCategories),
          status,
          id,
          ...(ownerScope.ownerScoped ? [ownerScope.userId] : []),
        ],
      );

      const [rows] = await pool.execute(
        `SELECT * FROM coupons WHERE id = ?${ownerScope.clause}`,
        [id, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      return response.json(mapCouponRow(rows[0]));
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: `Coupon code "${code}" already exists.` });
      }
      return next(error);
    }
  });

  router.delete("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid coupon ID." });
    }
    const ownerScope = getOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [result] = await pool.execute(
        `DELETE FROM coupons WHERE id = ?${ownerScope.clause}`,
        [id, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Coupon not found." });
      }
      return response.json({ message: "Coupon deleted." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createCouponRouter;
