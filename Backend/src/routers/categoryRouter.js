const express = require("express");
const jwt = require("jsonwebtoken");
const { generateUserCategoryCode, previewUserCategoryCode } = require("../modules/recordCodes");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in before managing categories." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }
}

function requireAdmin(request, response, next) {
  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required to manage categories." });
  }
  return next();
}

function normalizeCategory(value, catId, userId, requireId = true) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Category details must be an object." };
  }

  const id = typeof catId === "string" ? catId.trim() : "";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const description = typeof value.description === "string" ? value.description.trim() : "";
  const status = value.status === undefined ? "Active" : value.status;
  const subcategory = value.subcategory === undefined ? [] : value.subcategory;
  const images = value.images === undefined ? [] : value.images;

  if (requireId && !/^[A-Za-z0-9_-]{1,32}$/.test(id)) return { error: "Enter a valid category ID." };
  if (!name || name.length > 191) return { error: "Category name is required and must be 191 characters or fewer." };
  if (description.length > 5000) return { error: "Category description must be 5000 characters or fewer." };
  if (status !== "Active" && status !== "Inactive") return { error: "Category status must be Active or Inactive." };
  if (!Array.isArray(subcategory) || subcategory.length > 100
    || subcategory.some((item) => typeof item !== "string" || item.trim().length > 100)) {
    return { error: "Subcategories must be an array of up to 100 names, each 100 characters or fewer." };
  }
  if (!Array.isArray(images) || images.length > 50
    || images.some((image) => typeof image !== "string" || image.length > 2048)) {
    return { error: "Category images must be an array of up to 50 valid image URLs." };
  }

  return {
    category: {
      catId: id || null,
      name,
      description,
      subcategory: [...new Set(subcategory.map((item) => item.trim()).filter(Boolean))],
      images,
      status,
      user_id: userId || null,
    },
  };
}

function mapCategory(row) {
  const parseArray = (value) => {
    if (Array.isArray(value)) return value;
    if (typeof value !== "string") return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return {
    ...row,
    subcategory: parseArray(row.subcategory),
    images: parseArray(row.images),
    totalProducts: Number(row.totalProducts) || 0,
  };
}

function createCategoryRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    try {
      const [rows] = await pool.query(`
        SELECT categories.id, categories.catId, categories.name, categories.description,
          categories.subcategory, categories.images, categories.status, categories.user_id,
          categories.created_at, categories.updated_at, categories.created_by, categories.updated_by,
          (SELECT COUNT(*) FROM vehicles
           WHERE JSON_UNQUOTE(JSON_EXTRACT(vehicles.data, '$.category')) = categories.name) AS totalProducts
        FROM categories
        ORDER BY categories.created_at DESC
      `);
      return response.json(rows.map(mapCategory));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/next-code", requireAuthentication, requireAdmin, async (request, response, next) => {
    const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });

    try {
      return response.json({ catId: await previewUserCategoryCode(pool, userId) });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAuthentication, requireAdmin, async (request, response, next) => {
    const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { category, error } = normalizeCategory(request.body, "", userId, false);
    if (error) return response.status(400).json({ message: error });

    try {
      category.catId = await generateUserCategoryCode(pool, userId);
      const [result] = await pool.execute(
        `INSERT INTO categories
          (catId, name, description, subcategory, images, status, user_id, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          category.catId,
          category.name,
          category.description,
          JSON.stringify(category.subcategory),
          JSON.stringify(category.images),
          category.status,
          category.user_id,
          userId,
          userId,
        ],
      );
      const [rows] = await pool.execute(
        "SELECT created_at, updated_at FROM categories WHERE id = ?",
        [result.insertId],
      );
      return response.status(201).json({
        id: result.insertId,
        ...category,
        created_at: rows[0].created_at,
        updated_at: rows[0].updated_at,
        created_by: userId,
        updated_by: userId,
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "A category with this ID already exists." });
      }
      return next(error);
    }
  });

  router.put("/:catId", requireAuthentication, requireAdmin, async (request, response, next) => {
    const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { category, error } = normalizeCategory(request.body, request.params.catId, userId);
    if (error) return response.status(400).json({ message: error });

    try {
      const [result] = await pool.execute(
        `UPDATE categories
         SET name = ?, description = ?, subcategory = ?, images = ?, status = ?, user_id = ?,
             updated_by = ?, updated_at = CURRENT_TIMESTAMP
         WHERE catId = ?`,
        [
          category.name,
          category.description,
          JSON.stringify(category.subcategory),
          JSON.stringify(category.images),
          category.status,
          category.user_id,
          userId,
          category.catId,
        ],
      );
      if (result.affectedRows === 0) {
        const [existing] = await pool.execute("SELECT id FROM categories WHERE catId = ?", [category.catId]);
        if (!existing[0]) return response.status(404).json({ message: "Category not found." });
      }
      const [rows] = await pool.execute(
        "SELECT id, created_at, updated_at, created_by, updated_by FROM categories WHERE catId = ?",
        [category.catId],
      );
      return response.json({ ...rows[0], ...category });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:catId", requireAuthentication, requireAdmin, async (request, response, next) => {
    try {
      const [result] = await pool.execute("DELETE FROM categories WHERE catId = ?", [request.params.catId]);
      if (result.affectedRows === 0) return response.status(404).json({ message: "Category not found." });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createCategoryRouter;
