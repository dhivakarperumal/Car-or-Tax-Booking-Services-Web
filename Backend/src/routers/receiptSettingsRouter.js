const express = require("express");
const jwt = require("jsonwebtoken");
const { DEFAULT_RECEIPT_SETTINGS } = require("../modules/settingsDb");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage receipt settings." });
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

function normalizeReceiptSettings(body) {
  const businessName = cleanText(body?.businessName, 140) || DEFAULT_RECEIPT_SETTINGS.businessName;
  return {
    businessName,
    tagline: cleanText(body?.tagline, 200),
    logoUrl: cleanText(body?.logoUrl, 500),
    phone: cleanText(body?.phone, 40),
    email: cleanText(body?.email, 160),
    website: cleanText(body?.website, 200),
    gstin: cleanText(body?.gstin, 40).toUpperCase(),
    address: cleanText(body?.address, 400),
    footerNote: cleanText(body?.footerNote, 400),
    showGstBreakdown: body?.showGstBreakdown !== false,
    showDepositLine: body?.showDepositLine !== false,
  };
}

function getUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

async function getLoginIdentity(pool, userId) {
  const [rows] = await pool.query(
    `SELECT u.username, u.phone,
            gs.shop_name, gs.mobile
     FROM users u
     LEFT JOIN car_shops gs ON gs.owner_user_id = u.id AND gs.archived_at IS NULL
     WHERE u.user_id = ?
     ORDER BY gs.id ASC
     LIMIT 1`,
    [userId],
  );
  const identity = rows[0] || {};
  return {
    businessName: cleanText(identity.shop_name, 140) || cleanText(identity.username, 140) || DEFAULT_RECEIPT_SETTINGS.businessName,
    phone: cleanText(identity.mobile, 40) || cleanText(identity.phone, 40),
  };
}

function applyLoginIdentity(settings, identity) {
  return {
    ...settings,
    businessName: identity.businessName,
    phone: identity.phone,
  };
}

function createReceiptSettingsRouter(pool) {
  const router = express.Router();

  router.get("/", requireAdminAuth, async (request, response, next) => {
    const userId = getUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    try {
      const [rows] = await pool.query(
        "SELECT settings FROM receipt_settings WHERE user_id = ? LIMIT 1",
        [userId],
      );
      if (!rows[0]) {
        return response.json(DEFAULT_RECEIPT_SETTINGS);
      }
      const raw = typeof rows[0].settings === "string"
        ? JSON.parse(rows[0].settings)
        : rows[0].settings;
      const identity = await getLoginIdentity(pool, userId);
      return response.json(applyLoginIdentity(
        { ...DEFAULT_RECEIPT_SETTINGS, ...(raw || {}) },
        identity,
      ));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/", requireAdminAuth, async (request, response, next) => {
    const userId = getUserId(request);
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const identity = await getLoginIdentity(pool, userId);
    const normalized = applyLoginIdentity(normalizeReceiptSettings(request.body), identity);
    try {
      await pool.execute(
        `INSERT INTO receipt_settings (user_id, settings) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE settings = VALUES(settings)`,
        [userId, JSON.stringify(normalized)],
      );
      return response.json(normalized);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createReceiptSettingsRouter;
