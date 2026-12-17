const express = require("express");
const jwt = require("jsonwebtoken");
const { normalizeCodeSettings } = require("../modules/codeSettings");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage code settings." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }

  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function parseSettings(value) {
  const settings = typeof value === "string" ? JSON.parse(value) : value;
  const result = normalizeCodeSettings(settings);
  if (result.error) throw new Error(`Stored code settings are invalid: ${result.error}`);
  return result.settings;
}

function createCodeSettingsRouter(pool) {
  const router = express.Router();
  router.use(requireAdminAuth);

  router.get("/", async (request, response, next) => {
    try {
      const [rows] = await pool.query("SELECT settings FROM code_settings WHERE id = 1");
      if (!rows[0]) throw new Error("Code settings have not been initialized.");
      return response.json(parseSettings(rows[0].settings));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/", async (request, response, next) => {
    const result = normalizeCodeSettings(request.body);
    if (result.error) return response.status(400).json({ message: result.error });

    try {
      await pool.execute(
        `INSERT INTO code_settings (id, settings) VALUES (1, ?)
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

module.exports = createCodeSettingsRouter;
