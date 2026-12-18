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

function firstLetter(value) {
  const match = String(value || "").trim().toUpperCase().match(/[A-Z0-9]/);
  return match ? match[0] : "";
}

async function getIdentityPrefix(pool, userId) {
  const [userRows] = await pool.execute(
    "SELECT username FROM users WHERE user_id = ? LIMIT 1",
    [userId],
  );
  const identity = { username: userRows[0]?.username || "" };
  try {
    const [agencyRows] = await pool.execute(
      `SELECT gs.shop_name
       FROM car_shops gs
       JOIN users u ON u.id = gs.owner_user_id
       WHERE u.user_id = ? AND gs.archived_at IS NULL
       ORDER BY gs.id ASC
       LIMIT 1`,
      [userId],
    );
    identity.shop_name = agencyRows[0]?.shop_name || "";
  } catch (error) {
    if (!["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"].includes(error.code)) throw error;
  }
  const usernameLetter = firstLetter(identity.username);
  const shopLetter = firstLetter(identity.shop_name);
  return `${usernameLetter}${shopLetter}` || "A";
}

async function ensureUserCodeSettingsTable(pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS code_settings_user (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      settings JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY code_settings_user_id_unique (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

function applyIdentityPrefix(settings, identityPrefix) {
  return { ...settings, shopPrefix: identityPrefix };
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
        let userRows = [];
        try {
          [userRows] = await pool.execute(
            "SELECT settings FROM code_settings_user WHERE user_id = ? LIMIT 1",
            [userId],
          );
        } catch (error) {
          if (error.code !== "ER_NO_SUCH_TABLE") throw error;
          await ensureUserCodeSettingsTable(pool);
        }
        const identityPrefix = await getIdentityPrefix(pool, userId);
        if (userRows[0]) {
          return response.json(applyIdentityPrefix(
            parseSettings(userRows[0].settings, scope.normalize),
            identityPrefix,
          ));
        }
        const [rows] = await pool.execute("SELECT settings FROM code_settings WHERE id = ?", [scope.id]);
        if (!rows[0]) throw new Error("Code settings have not been initialized.");
        return response.json(applyIdentityPrefix(parseSettings(rows[0].settings, scope.normalize), identityPrefix));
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
        const identityPrefix = await getIdentityPrefix(pool, userId);
        const payload = applyIdentityPrefix(result.settings, identityPrefix);
        try {
          await pool.execute(
            `INSERT INTO code_settings_user (user_id, settings) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE settings = VALUES(settings), updated_at = CURRENT_TIMESTAMP`,
            [userId, JSON.stringify(payload)],
          );
        } catch (error) {
          if (error.code !== "ER_NO_SUCH_TABLE") throw error;
          await ensureUserCodeSettingsTable(pool);
          await pool.execute(
            `INSERT INTO code_settings_user (user_id, settings) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE settings = VALUES(settings), updated_at = CURRENT_TIMESTAMP`,
            [userId, JSON.stringify(payload)],
          );
        }
        return response.json(payload);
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
