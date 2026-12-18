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
  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required to list users." });
  }
  return next();
}

function validateAdminUserPayload(body, { requirePassword }) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "User details must be an object." };
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const rawRole = body.role === undefined ? "customer" : String(body.role).trim().toLowerCase();
  const rawStatus = body.status === undefined ? "active" : String(body.status).trim().toLowerCase();

  if (username.length < 2 || username.length > 120) {
    return { error: "Enter a name between 2 and 120 characters." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
    return { error: "Enter a valid email address." };
  }
  if (phone && (!/^[+\d\s()-]{6,24}$/.test(phone) || phone.replace(/\D/g, "").length < 7)) {
    return { error: "Enter a valid phone number." };
  }
  if (requirePassword) {
    if (password.length < 8 || password.length > 72) {
      return { error: "Password must be between 8 and 72 characters." };
    }
  } else if (password && (password.length < 8 || password.length > 72)) {
    return { error: "New password must be between 8 and 72 characters." };
  }

  if (!["customer", "user", "admin"].includes(rawRole)) {
    return { error: "Select a valid user role." };
  }
  if (!["active", "inactive"].includes(rawStatus)) {
    return { error: "Select a valid account status." };
  }

  return {
    data: {
      username,
      email,
      phone: phone || null,
      password: password || undefined,
      role: rawRole === "admin" ? "admin" : "customer",
      status: rawStatus === "inactive" ? "inactive" : "active",
    },
  };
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
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    const rawAddress = typeof body.address === "string" ? body.address.trim() : undefined;

    if (!rawName || rawName.length < 2 || rawName.length > 120) {
      return response.status(400).json({ message: "Enter a name between 2 and 120 characters." });
    }
    if (body.email !== undefined && (rawEmail === undefined || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 191)) {
      return response.status(400).json({ message: "Enter a valid email address." });
    }
    if (rawPhone && (!/^[+\d\s()-]{6,24}$/.test(rawPhone) || rawPhone.replace(/\D/g, "").length < 7)) {
      return response.status(400).json({ message: "Enter a valid phone number." });
    }
    if (body.address !== undefined && (rawAddress === undefined || rawAddress.length > 1000)) {
      return response.status(400).json({ message: "Address cannot exceed 1000 characters." });
    }

    try {
      const user = await authService.updateProfile(request.auth.id, {
        username: rawName,
        email: rawEmail,
        phone: rawPhone || null,
        address: rawAddress,
      });
      if (!user) {
        return response.status(404).json({ message: "Account not found." });
      }
      return response.json(user);
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "This email or phone number is already used by another account." });
      }
      return next(error);
    }
  });

  router.put("/me/notifications", requireAuthentication, async (request, response, next) => {
    const body = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)
      || ["email", "orders"].some((key) => typeof body[key] !== "boolean")) {
      return response.status(400).json({ message: "Notification preferences must include email and orders boolean values." });
    }
    try {
      const user = await authService.updateNotificationPreferences(request.auth.id, {
        email: body.email,
        orders: body.orders,
      });
      if (!user) return response.status(404).json({ message: "Account not found." });
      return response.json({ user });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/me/photo", requireAuthentication, async (request, response, next) => {
    try {
      const user = await authService.updateProfileImage(request.auth.id, null);
      if (!user) return response.status(404).json({ message: "Account not found." });
      return response.json({ message: "Profile photo removed.", user });
    } catch (error) {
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

  router.get("/mine", requireAuthentication, requireAdmin, async (request, response, next) => {
    const userId = request.auth?.user_id;
    if (typeof userId !== "string" || !userId.trim()) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      return response.json(
        await authService.listUsers({
          bookingVehicleOwnerId: userId.trim(),
          customersOnly: true,
        }),
      );
    } catch (error) {
      return next(error);
    }
  });

  router.get("/:id", requireAuthentication, requireAdmin, async (request, response, next) => {
    const targetId = Number(request.params.id);
    if (!Number.isInteger(targetId) || targetId < 1) {
      return response.status(400).json({ message: "Invalid user ID." });
    }
    try {
      const user = await authService.getUserById(targetId);
      if (!user) {
        return response.status(404).json({ message: "User not found." });
      }
      return response.json({ user });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAuthentication, requireAdmin, async (request, response, next) => {
    const { data, error } = validateAdminUserPayload(request.body, { requirePassword: true });
    if (error) {
      return response.status(400).json({ message: error });
    }

    try {
      const created = await authService.adminCreateUser(data);
      return response.status(201).json(created);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "Email or phone is already registered." });
      }
      return next(err);
    }
  });

  router.put("/:id", requireAuthentication, requireAdmin, async (request, response, next) => {
    const targetId = Number(request.params.id);
    if (!Number.isInteger(targetId) || targetId < 1) {
      return response.status(400).json({ message: "Invalid user ID." });
    }

    const { data, error } = validateAdminUserPayload(request.body, { requirePassword: false });
    if (error) {
      return response.status(400).json({ message: error });
    }
    if (targetId === Number(request.auth.id) && data.status === "inactive") {
      return response.status(400).json({ message: "You cannot deactivate your own active admin account." });
    }
    if (targetId === Number(request.auth.id) && data.role !== "admin") {
      return response.status(400).json({ message: "You cannot remove administrator access from your own signed-in account." });
    }

    try {
      const updated = await authService.adminUpdateUser(targetId, data);
      if (!updated) {
        return response.status(404).json({ message: "User not found." });
      }
      return response.json(updated);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "Email or phone is already used by another account." });
      }
      return next(err);
    }
  });

  router.post("/me/deactivate", requireAuthentication, async (request, response, next) => {
    const currentPassword = typeof request.body?.currentPassword === "string"
      ? request.body.currentPassword
      : "";
    if (!currentPassword) {
      return response.status(400).json({ message: "Enter your current password." });
    }
    try {
      const passwordResult = await authService.changePassword(request.auth.id, {
        currentPassword,
        newPassword: currentPassword,
      });
      if (!passwordResult) {
        return response.status(404).json({ message: "Account not found." });
      }
      if (passwordResult.invalidCurrent) {
        return response.status(400).json({ message: "Current password is incorrect." });
      }
      const currentUser = await authService.getUserById(request.auth.id);
      await authService.adminUpdateUser(request.auth.id, {
        username: currentUser.username,
        email: currentUser.email,
        phone: currentUser.phone,
        role: currentUser.role,
        status: "inactive",
      });
      return response.json({ message: "Account deactivated." });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAuthentication, requireAdmin, async (request, response, next) => {
    const targetId = Number(request.params.id);
    if (!Number.isInteger(targetId) || targetId < 1) {
      return response.status(400).json({ message: "Invalid user ID." });
    }
    if (targetId === Number(request.auth.id)) {
      return response.status(400).json({ message: "You cannot delete your own signed-in admin account." });
    }

    try {
      const deleted = await authService.adminDeleteUser(targetId);
      if (!deleted) {
        return response.status(404).json({ message: "User not found." });
      }
      return response.json({ message: "User deleted successfully." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createUserRouter;
