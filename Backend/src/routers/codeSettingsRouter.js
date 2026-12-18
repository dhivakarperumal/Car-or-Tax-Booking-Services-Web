const express = require("express");
const jwt = require("jsonwebtoken");
const {
  normalizeCodeSettings,
  normalizeSuperAdminCodeSettings,
} = require("../modules/codeSettings");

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

function getSettingsScope(request, response) {
  const scope = request.query.scope || "admin";
  if (!["admin", "superadmin"].includes(scope)) {
    response.status(400).json({ message: "Choose a valid code settings scope." });
    return null;
  }
  if (scope === "superadmin" && request.auth?.role !== "superadmin") {
    response.status(403).json({ message: "Super admin access is required for these code settings." });
    return null;
  }
  return {
    id: scope === "superadmin" ? 2 : 1,
    normalize: scope === "superadmin" ? normalizeSuperAdminCodeSettings : normalizeCodeSettings,
  };
}

function parseSettings(value, normalize) {
  const settings = typeof value === "string" ? JSON.parse(value) : value;
  const result = normalize(settings);
  if (result.error) throw new Error(`Stored code settings are invalid: ${result.error}`);
  return result.settings;
}

function createCodeSettingsRouter(pool) {
  const router = express.Router();
  router.use(requireAdminAuth);

  router.get("/", async (request, response, next) => {
    const scope = getSettingsScope(request, response);
    if (!scope) return;
    try {
      if (scope.id === 1) {
        const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
        if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
        const [userRows] = await pool.execute(
          "SELECT settings FROM code_settings_user WHERE user_id = ? LIMIT 1",
          [userId],
        );
        if (userRows[0]) return response.json(parseSettings(userRows[0].settings, scope.normalize));
      }
      const [rows] = await pool.execute("SELECT settings FROM code_settings WHERE id = ?", [scope.id]);
      if (!rows[0]) throw new Error("Code settings have not been initialized.");
      return response.json(parseSettings(rows[0].settings, scope.normalize));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/", async (request, response, next) => {
    const scope = getSettingsScope(request, response);
    if (!scope) return;
    const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
    if (!userId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    const result = scope.normalize(request.body);
    if (result.error) return response.status(400).json({ message: result.error });

    try {
      if (scope.id === 1) {
        await pool.execute(
          `INSERT INTO code_settings_user (user_id, settings) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE settings = VALUES(settings), updated_at = CURRENT_TIMESTAMP`,
          [userId, JSON.stringify(result.settings)],
        );
        return response.json(result.settings);
      }
      await pool.execute(
        `INSERT INTO code_settings (id, settings, created_by, updated_by) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE settings = VALUES(settings),
           updated_by = VALUES(updated_by), updated_at = CURRENT_TIMESTAMP`,
        [scope.id, JSON.stringify(result.settings), userId, userId],
      );
      return response.json(result.settings);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createCodeSettingsRouter;
