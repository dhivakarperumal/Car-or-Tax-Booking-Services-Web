const express = require("express");
const jwt = require("jsonwebtoken");
const { DEFAULT_GST_SETTINGS } = require("../modules/settingsDb");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage GST settings." });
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

function cleanText(value, maxLength = 100) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function normalizeGstSettings(body) {
  const gstEnabled = body?.gstEnabled !== false;
  const rawPct = Number(body?.gstPercentage ?? DEFAULT_GST_SETTINGS.gstPercentage);
  if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 50) {
    return { error: "GST percentage must be between 0% and 50%." };
  }

  const taxMode = body?.taxMode === "Inclusive" ? "Inclusive" : "Exclusive";
  return {
    settings: {
      gstEnabled,
      gstPercentage: gstEnabled ? Number(rawPct.toFixed(2)) : 0,
      taxMode,
      splitCgstSgst: body?.splitCgstSgst !== false,
      gstin: cleanText(body?.gstin, 40).toUpperCase(),
      sacCode: cleanText(body?.sacCode, 20) || DEFAULT_GST_SETTINGS.sacCode,
      applyOnDriver: body?.applyOnDriver !== false,
      applyOnAccessories: body?.applyOnAccessories !== false,
    },
  };
}

function createGstSettingsRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    try {
      const [rows] = await pool.query("SELECT settings FROM gst_settings WHERE id = 1");
      if (!rows[0]) {
        return response.json(DEFAULT_GST_SETTINGS);
      }
      const raw = typeof rows[0].settings === "string"
        ? JSON.parse(rows[0].settings)
        : rows[0].settings;
      return response.json({ ...DEFAULT_GST_SETTINGS, ...(raw || {}) });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/", requireAdminAuth, async (request, response, next) => {
    const result = normalizeGstSettings(request.body);
    if (result.error) {
      return response.status(400).json({ message: result.error });
    }

    try {
      await pool.execute(
        `INSERT INTO gst_settings (id, settings) VALUES (1, ?)
         ON DUPLICATE KEY UPDATE settings = ?`,
        [JSON.stringify(result.settings), JSON.stringify(result.settings)],
      );
      return response.json(result.settings);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createGstSettingsRouter;
