const express = require("express");
const jwt = require("jsonwebtoken");

const ALLOWED_ICONS = new Set([
  "Tag",
  "Sparkles",
  "ShoppingBag",
  "Gift",
  "Zap",
  "Percent",
  "Heart",
  "Star",
  "ShoppingCart",
]);

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage offers." });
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

function cleanText(value, maxLength = 5000) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function mapOfferRow(row) {
  return {
    ...row,
    offer_percentage: Number(row.offer_percentage || 0),
    show_in_header: Boolean(row.show_in_header),
  };
}

function createOffersRouter(pool) {
  const router = express.Router();

  router.get("/header", async (request, response, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT * FROM offers
         WHERE status = 'active' AND show_in_header = 1
         ORDER BY id DESC`,
      );
      return response.json({ offers: rows.map(mapOfferRow) });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/admin", requireAdminAuth, async (request, response, next) => {
    try {
      const [rows] = await pool.query("SELECT * FROM offers ORDER BY id DESC");
      return response.json({ offers: rows.map(mapOfferRow) });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdminAuth, async (request, response, next) => {
    const title = cleanText(request.body?.title, 160);
    const offerPercentage = Number(request.body?.offer_percentage);
    const description = cleanText(request.body?.description, 5000);
    const icon = ALLOWED_ICONS.has(request.body?.icon) ? request.body.icon : "Tag";
    const status = request.body?.status === "inactive" ? "inactive" : "active";
    const showInHeader = Boolean(request.body?.show_in_header);

    if (!title) {
      return response.status(400).json({ message: "Offer title is required." });
    }
    if (!Number.isFinite(offerPercentage) || offerPercentage < 0 || offerPercentage > 100) {
      return response.status(400).json({ message: "Offer percentage must be between 0 and 100." });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO offers (title, offer_percentage, description, icon, status, show_in_header)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [title, offerPercentage, description || null, icon, status, showInHeader ? 1 : 0],
      );

      const [rows] = await pool.execute("SELECT * FROM offers WHERE id = ?", [result.insertId]);
      return response.status(201).json({ offer: mapOfferRow(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid offer ID." });
    }

    const title = cleanText(request.body?.title, 160);
    const offerPercentage = Number(request.body?.offer_percentage);
    const description = cleanText(request.body?.description, 5000);
    const icon = ALLOWED_ICONS.has(request.body?.icon) ? request.body.icon : "Tag";
    const status = request.body?.status === "inactive" ? "inactive" : "active";
    const showInHeader = Boolean(request.body?.show_in_header);

    if (!title) {
      return response.status(400).json({ message: "Offer title is required." });
    }
    if (!Number.isFinite(offerPercentage) || offerPercentage < 0 || offerPercentage > 100) {
      return response.status(400).json({ message: "Offer percentage must be between 0 and 100." });
    }

    try {
      const [existing] = await pool.execute("SELECT id FROM offers WHERE id = ?", [id]);
      if (!existing[0]) {
        return response.status(404).json({ message: "Offer not found." });
      }

      await pool.execute(
        `UPDATE offers
         SET title = ?, offer_percentage = ?, description = ?, icon = ?, status = ?, show_in_header = ?
         WHERE id = ?`,
        [title, offerPercentage, description || null, icon, status, showInHeader ? 1 : 0, id],
      );

      const [rows] = await pool.execute("SELECT * FROM offers WHERE id = ?", [id]);
      return response.json({ offer: mapOfferRow(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id/header", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid offer ID." });
    }

    const showInHeader = Boolean(request.body?.show_in_header);

    try {
      const [existing] = await pool.execute("SELECT id FROM offers WHERE id = ?", [id]);
      if (!existing[0]) {
        return response.status(404).json({ message: "Offer not found." });
      }

      await pool.execute("UPDATE offers SET show_in_header = ? WHERE id = ?", [
        showInHeader ? 1 : 0,
        id,
      ]);

      const [rows] = await pool.execute("SELECT * FROM offers WHERE id = ?", [id]);
      return response.json({ offer: mapOfferRow(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdminAuth, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return response.status(400).json({ message: "Invalid offer ID." });
    }

    try {
      const [result] = await pool.execute("DELETE FROM offers WHERE id = ?", [id]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Offer not found." });
      }
      return response.json({ message: "Offer deleted." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createOffersRouter;
