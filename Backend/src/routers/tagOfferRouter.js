const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage tag offers." });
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

function cleanText(value, maxLength = 200) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function normalizeDate(value) {
  const raw = cleanText(value, 20);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

function mapTagOfferRow(row) {
  return {
    ...row,
    discount_percentage: Number(row.discount_percentage || 0),
    show_in_header: Boolean(row.show_in_header),
    start_date: row.start_date ? new Date(row.start_date).toISOString().slice(0, 10) : "",
    end_date: row.end_date ? new Date(row.end_date).toISOString().slice(0, 10) : "",
  };
}

function createTagOfferRouter(pool) {
  const router = express.Router();

  router.get("/header", async (request, response, next) => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [rows] = await pool.query(
        `SELECT * FROM tag_offers
         WHERE status = 'Active' AND show_in_header = 1
           AND (start_date IS NULL OR start_date <= ?)
           AND (end_date IS NULL OR end_date >= ?)
         ORDER BY id DESC`,
        [today, today],
      );
      return response.json(rows.map(mapTagOfferRow));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", requireAdminAuth, async (request, response, next) => {
    try {
      const [rows] = await pool.query("SELECT * FROM tag_offers ORDER BY id DESC");
      return response.json(rows.map(mapTagOfferRow));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdminAuth, async (request, response, next) => {
    const title = cleanText(request.body?.title, 140);
    const badgeText = cleanText(request.body?.badge_text, 60);
    const discountPercentage = Number(request.body?.discount_percentage || 0);
    const couponCode = cleanText(request.body?.coupon_code, 40).toUpperCase().replace(/\s+/g, "");
    const targetCategory = cleanText(request.body?.target_category, 80) || "All Vehicles";
    const showInHeader = request.body?.show_in_header !== false;
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";
    const startDate = normalizeDate(request.body?.start_date);
    const endDate = normalizeDate(request.body?.end_date);

    if (!title) {
      return response.status(400).json({ message: "Offer title is required." });
    }
    if (!Number.isFinite(discountPercentage) || discountPercentage < 0 || discountPercentage > 100) {
      return response.status(400).json({ message: "Discount percentage must be between 0 and 100." });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO tag_offers
          (title, badge_text, discount_percentage, coupon_code, target_category, show_in_header, status, start_date, end_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          title,
          badgeText || null,
          discountPercentage,
          couponCode || null,
          targetCategory,
          showInHeader ? 1 : 0,
          status,
          startDate,
          endDate,
        ],
      );

      const [rows] = await pool.execute("SELECT * FROM tag_offers WHERE id = ?", [result.insertId]);
      return response.status(201).json(mapTagOfferRow(rows[0]));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid tag offer ID." });
    }

    const title = cleanText(request.body?.title, 140);
    const badgeText = cleanText(request.body?.badge_text, 60);
    const discountPercentage = Number(request.body?.discount_percentage || 0);
    const couponCode = cleanText(request.body?.coupon_code, 40).toUpperCase().replace(/\s+/g, "");
    const targetCategory = cleanText(request.body?.target_category, 80) || "All Vehicles";
    const showInHeader = request.body?.show_in_header !== false;
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";
    const startDate = normalizeDate(request.body?.start_date);
    const endDate = normalizeDate(request.body?.end_date);

    if (!title) {
      return response.status(400).json({ message: "Offer title is required." });
    }
    if (!Number.isFinite(discountPercentage) || discountPercentage < 0 || discountPercentage > 100) {
      return response.status(400).json({ message: "Discount percentage must be between 0 and 100." });
    }

    try {
      const [existing] = await pool.execute("SELECT id FROM tag_offers WHERE id = ?", [id]);
      if (!existing[0]) {
        return response.status(404).json({ message: "Tag offer not found." });
      }

      await pool.execute(
        `UPDATE tag_offers
         SET title = ?, badge_text = ?, discount_percentage = ?, coupon_code = ?, target_category = ?,
             show_in_header = ?, status = ?, start_date = ?, end_date = ?
         WHERE id = ?`,
        [
          title,
          badgeText || null,
          discountPercentage,
          couponCode || null,
          targetCategory,
          showInHeader ? 1 : 0,
          status,
          startDate,
          endDate,
          id,
        ],
      );

      const [rows] = await pool.execute("SELECT * FROM tag_offers WHERE id = ?", [id]);
      return response.json(mapTagOfferRow(rows[0]));
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid tag offer ID." });
    }

    try {
      const [result] = await pool.execute("DELETE FROM tag_offers WHERE id = ?", [id]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Tag offer not found." });
      }
      return response.json({ message: "Tag offer deleted." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createTagOfferRouter;
