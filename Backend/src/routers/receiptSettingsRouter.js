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

function createReceiptSettingsRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    try {
      const [rows] = await pool.query("SELECT settings FROM receipt_settings WHERE id = 1");
      if (!rows[0]) {
        return response.json(DEFAULT_RECEIPT_SETTINGS);
      }
      const raw = typeof rows[0].settings === "string"
        ? JSON.parse(rows[0].settings)
        : rows[0].settings;
      return response.json({ ...DEFAULT_RECEIPT_SETTINGS, ...(raw || {}) });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/", requireAdminAuth, async (request, response, next) => {
    const normalized = normalizeReceiptSettings(request.body);
    try {
      await pool.execute(
        `INSERT INTO receipt_settings (id, settings) VALUES (1, ?)
         ON DUPLICATE KEY UPDATE settings = ?`,
        [JSON.stringify(normalized), JSON.stringify(normalized)],
      );
      return response.json(normalized);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createReceiptSettingsRouter;
