const express = require("express");
const jwt = require("jsonwebtoken");
const { generateRecordCode } = require("../modules/recordCodes");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in before managing banners." });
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
    return response.status(403).json({ message: "Administrator access is required to manage banners." });
  }
  return next();
}

function formatBannerId(id) {
  return `BAR${String(id).padStart(3, "0")}`;
}

function normalizeBanner(value, userId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Banner details must be an object." };
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  const subtitle = typeof value.subtitle === "string" ? value.subtitle.trim() : "";
  const description = typeof value.description === "string" ? value.description.trim() : "";
  const imageUrl = typeof value.image === "string" ? value.image.trim() : "";
  const mobileImageUrl = typeof value.mobile_image === "string" ? value.mobile_image.trim() : "";
  let linkUrl = typeof value.link === "string" ? value.link.trim() : "";
  const type = value.type === undefined ? "hero" : value.type;
  const active = value.active === undefined ? true : value.active;

  if (!title || title.length > 191) return { error: "Banner title is required and must be 191 characters or fewer." };
  if (subtitle.length > 255) return { error: "Banner subtitle must be 255 characters or fewer." };
  if (description.length > 5000) return { error: "Banner description must be 5000 characters or fewer." };
  if (!imageUrl.startsWith("/uploads/") || imageUrl.startsWith("//") || imageUrl.length > 2048) {
    return { error: "Upload a banner image before saving." };
  }
  if (mobileImageUrl && (!mobileImageUrl.startsWith("/uploads/") || mobileImageUrl.startsWith("//") || mobileImageUrl.length > 2048)) {
    return { error: "Upload a valid mobile banner image." };
  }
  if (linkUrl.startsWith("//") || linkUrl.includes("\\") || /[\u0000-\u001f]/.test(linkUrl)) {
    return { error: "Enter a valid banner link." };
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(linkUrl) && !/^https?:\/\//i.test(linkUrl)) {
    return { error: "Banner links must use HTTP(S) or a site path." };
  }
  if (linkUrl && !/^https?:\/\//i.test(linkUrl)) {
    const looksLikeDomain = /^(?:localhost|(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#][^\s]*)?$/i.test(linkUrl);
    linkUrl = looksLikeDomain ? `https://${linkUrl}` : `/${linkUrl}`;
  }
  if (/^https?:\/\//i.test(linkUrl)) {
    try {
      const parsedLink = new URL(linkUrl);
      if (!parsedLink.hostname || !["http:", "https:"].includes(parsedLink.protocol)) {
        return { error: "Enter a valid HTTP(S) banner link." };
      }
    } catch {
      return { error: "Enter a valid HTTP(S) banner link." };
    }
  }
  if (linkUrl.length > 2048) return { error: "Banner links must be 2048 characters or fewer." };
  if (type !== "hero" && type !== "offer") return { error: "Banner type must be hero or offer." };
  if (typeof active !== "boolean") return { error: "Banner visibility must be active or draft." };

  return {
    banner: {
      title,
      subtitle,
      description,
      image: imageUrl,
      mobile_image: mobileImageUrl || null,
      link: linkUrl,
      type,
      active,
      user_id: userId || null,
    },
  };
}

function mapBanner(row) {
  return {
    id: row.id,
    BannerId: row.BannerId || formatBannerId(row.id),
    title: row.title,
    subtitle: row.subtitle || "",
    description: row.description || "",
    image: row.image_url,
    mobile_image: row.mobile_image || "",
    link: row.link_url || "",
    type: row.type || "hero",
    active: row.status === "Active",
    user_id: row.user_id || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapAdminBanner(row) {
  return {
    ...mapBanner(row),
    created_by: row.created_by || null,
    updated_by: row.updated_by || null,
  };
}

function getAuditUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

function createBannerRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    try {
      const requestedType = typeof request.query.type === "string" ? request.query.type.trim() : "";
      if (requestedType && requestedType !== "hero" && requestedType !== "offer") {
        return response.status(400).json({ message: "Banner type must be hero or offer." });
      }

      const params = [];
      let whereClause = "WHERE status = 'Active'";
      if (requestedType) {
        whereClause += " AND type = ?";
        params.push(requestedType);
      }

      const [rows] = await pool.query(
        `SELECT id, BannerId, title, subtitle, description, image_url, mobile_image, link_url, type, status, user_id, created_at, updated_at
         FROM banners
         ${whereClause}
         ORDER BY display_order, id DESC`,
        params,
      );
      return response.json(rows.map(mapBanner));
    } catch (error) {
      return next(error);
    }
  });

  router.use(requireAuthentication, requireAdmin);

  const listBanners = async (request, response, next) => {
    const ownerScoped = request.auth?.role === "admin";
    const userId = ownerScoped ? getAuditUserId(request) : null;
    if (ownerScoped && !userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [rows] = await pool.query(
        `SELECT id, BannerId, title, subtitle, description, image_url, mobile_image, link_url,
                type, status, user_id, created_at, updated_at, created_by, updated_by
         FROM banners
         ${ownerScoped ? "WHERE created_by = ?" : ""}
         ORDER BY display_order, id DESC`,
        ownerScoped ? [userId] : [],
      );
      return response.json(rows.map(mapAdminBanner));
    } catch (error) {
      return next(error);
    }
  };
  router.get("/manage", listBanners);

  router.post("/", async (request, response, next) => {
    const userId = getAuditUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { banner, error } = normalizeBanner(request.body, userId);
    if (error) return response.status(400).json({ message: error });

    try {
      const BannerId = await generateRecordCode(pool, "banner");
      const [result] = await pool.execute(
        `INSERT INTO banners
         (BannerId, title, subtitle, description, image_url, mobile_image, link_url, type, status, display_order, user_id, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          BannerId,
          banner.title,
          banner.subtitle,
          banner.description,
          banner.image,
          banner.mobile_image,
          banner.link || null,
          banner.type,
          banner.active ? "Active" : "Inactive",
          banner.user_id,
          userId,
          userId,
        ],
      );
      const [[createdBanner]] = await pool.execute(
        `SELECT id, BannerId, title, subtitle, description, image_url, mobile_image, link_url,
                type, status, user_id, created_at, updated_at, created_by, updated_by
         FROM banners WHERE id = ?`,
        [result.insertId],
      );
      return response.status(201).json(mapAdminBanner(createdBanner));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid banner ID." });
    const userId = getAuditUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const { banner, error } = normalizeBanner(request.body, userId);
    if (error) return response.status(400).json({ message: error });
    const ownerScoped = request.auth?.role === "admin";
    const ownerClause = ownerScoped ? " AND created_by = ?" : "";

    try {
      await pool.execute(
        `UPDATE banners
         SET title = ?, subtitle = ?, description = ?, image_url = ?, mobile_image = ?,
             link_url = ?, type = ?, status = ?, user_id = ?, updated_by = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?${ownerClause}`,
        [
          banner.title,
          banner.subtitle,
          banner.description,
          banner.image,
          banner.mobile_image,
          banner.link || null,
          banner.type,
          banner.active ? "Active" : "Inactive",
          banner.user_id,
          userId,
          id,
          ...(ownerScoped ? [userId] : []),
        ],
      );
      const [[existing]] = await pool.execute(
        `SELECT id, BannerId, title, subtitle, description, image_url, mobile_image, link_url,
                type, status, user_id, created_at, updated_at, created_by, updated_by
         FROM banners WHERE id = ?${ownerClause}`,
        [id, ...(ownerScoped ? [userId] : [])],
      );
      if (!existing) return response.status(404).json({ message: "Banner not found." });
      return response.json(mapAdminBanner(existing));
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid banner ID." });
    const ownerScoped = request.auth?.role === "admin";
    const userId = ownerScoped ? getAuditUserId(request) : null;
    if (ownerScoped && !userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [result] = await pool.execute(
        `DELETE FROM banners WHERE id = ?${ownerScoped ? " AND created_by = ?" : ""}`,
        [id, ...(ownerScoped ? [userId] : [])],
      );
      if (result.affectedRows === 0) return response.status(404).json({ message: "Banner not found." });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createBannerRouter;
