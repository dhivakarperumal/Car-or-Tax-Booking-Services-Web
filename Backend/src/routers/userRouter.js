const express = require("express");
const jwt = require("jsonwebtoken");

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in and provide a Bearer token to access users." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired. Sign in again." });
  }
}

function requireAdmin(request, response, next) {
  if (request.auth?.role !== "admin") {
    return response.status(403).json({ message: "Administrator access is required to list users." });
  }
  return next();
}

function createUserRouter(authService) {
  const router = express.Router();

  router.get("/me", requireAuthentication, async (request, response, next) => {
    try {
      const user = await authService.getUserById(request.auth.id);
      if (!user) {
        return response.status(404).json({ message: "Account not found." });
      }
      return response.json(user);
    } catch (error) {
      return next(error);
    }
  });

  router.put("/me", requireAuthentication, async (request, response, next) => {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ message: "Profile details must be an object." });
    }

    const rawName = typeof body.username === "string"
      ? body.username.trim()
      : (typeof body.name === "string" ? body.name.trim() : "");
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";

    if (!rawName || rawName.length < 2 || rawName.length > 120) {
      return response.status(400).json({ message: "Enter a name between 2 and 120 characters." });
    }
    if (rawPhone && (!/^[+\d\s()-]{6,24}$/.test(rawPhone) || rawPhone.replace(/\D/g, "").length < 7)) {
      return response.status(400).json({ message: "Enter a valid phone number." });
    }

    try {
      const user = await authService.updateProfile(request.auth.id, {
        username: rawName,
        phone: rawPhone || null,
      });
      if (!user) {
        return response.status(404).json({ message: "Account not found." });
      }
      return response.json(user);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "This phone number is already used by another account." });
      }
      return next(error);
    }
  });

  router.put("/me/password", requireAuthentication, async (request, response, next) => {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response.status(400).json({ message: "Password details must be an object." });
    }

    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword) {
      return response.status(400).json({ message: "Enter your current password." });
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      return response.status(400).json({ message: "New password must be between 8 and 72 characters." });
    }
    if (currentPassword === newPassword) {
      return response.status(400).json({ message: "Choose a new password that differs from your current password." });
    }

    try {
      const result = await authService.changePassword(request.auth.id, {
        currentPassword,
        newPassword,
      });
      if (!result) {
        return response.status(404).json({ message: "Account not found." });
      }
      if (result.invalidCurrent) {
        return response.status(400).json({ message: "Current password is incorrect." });
      }
      return response.json({ message: "Password updated successfully." });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", requireAuthentication, requireAdmin, async (request, response, next) => {
    try {
      return response.json(await authService.listUsers());
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createUserRouter;
