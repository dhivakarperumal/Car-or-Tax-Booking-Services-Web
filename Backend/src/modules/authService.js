const bcrypt = require("bcryptjs");
const { randomBytes, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { generateRecordCode } = require("./recordCodes");

const USER_COLUMNS = "id, user_id, customer_code, username, email, phone, profile_image, role, status, created_at, updated_at";
const AUTH_USER_COLUMNS = `${USER_COLUMNS}, password_hash`;

function normalizeRole(role) {
  const normalized = String(role || "").trim().toLowerCase();
  if (normalized === "superadmin" || normalized === "super_admin" || normalized === "super-admin") {
    return "superadmin";
  }
  return normalized === "admin" ? "admin" : "customer";
}

function normalizeStatus(status) {
  return String(status || "").trim().toLowerCase() === "inactive" ? "inactive" : "active";
}

function toPublicUser(user) {
  return {
    id: user.id,
    user_id: user.user_id,
    customer_code: user.customer_code || null,
    username: user.username,
    name: user.username,
    email: user.email,
    phone: user.phone,
    profile_image: user.profile_image || null,
    role: normalizeRole(user.role),
    status: normalizeStatus(user.status),
    booking_count: Number(user.booking_count || 0),
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

function createAuthService(pool) {
  if (!process.env.JWT_SECRET) {
    throw new Error("Missing required environment variable: JWT_SECRET");
  }

  const googleClient = process.env.GOOGLE_CLIENT_ID
    ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID)
    : null;

  function createToken(user) {
    return jwt.sign(
      { id: user.id, user_id: user.user_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "12h" },
    );
  }

  return {
    async listUsers() {
      const [users] = await pool.execute(
        `SELECT ${USER_COLUMNS} FROM users ORDER BY created_at DESC, id DESC`,
      );
      const [bookingRows] = await pool.execute(
        `SELECT customer_user_id, COUNT(*) AS booking_count
         FROM bookings
         WHERE customer_user_id IS NOT NULL
         GROUP BY customer_user_id`,
      );
      const bookingCounts = new Map(
        bookingRows.map((row) => [row.customer_user_id, Number(row.booking_count || 0)]),
      );
      return users.map((user) =>
        toPublicUser({
          ...user,
          booking_count: bookingCounts.get(user.user_id) || 0,
        }),
      );
    },

    async getUserById(userId) {
      const [users] = await pool.execute(
        `SELECT ${USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`,
        [userId],
      );
      return users[0] ? toPublicUser(users[0]) : null;
    },

    async updateProfile(userId, { username, phone }) {
      const [result] = await pool.execute(
        "UPDATE users SET username = ?, phone = ? WHERE id = ?",
        [username, phone || null, userId],
      );
      if (result.affectedRows === 0) {
        return null;
      }

      return this.getUserById(userId);
    },

    async adminCreateUser({ username, email, phone, password, role = "customer", status = "active" }) {
      const passwordHash = await bcrypt.hash(password, 12);
      const userId = randomUUID();
      const safeRole = role === "admin" ? "admin" : "customer";
      const safeStatus = status === "inactive" ? "inactive" : "active";
      const customerCode = safeRole === "customer" ? await generateRecordCode(pool, "customer") : null;
      await pool.execute(
        "INSERT INTO users (user_id, customer_code, username, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [userId, customerCode, username, email.toLowerCase(), phone || null, passwordHash, safeRole, safeStatus],
      );
      const [users] = await pool.execute(
        `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ?`,
        [userId],
      );
      return toPublicUser(users[0]);
    },

    async adminUpdateUser(targetId, { username, email, phone, role, status, password }) {
      const safeRole = normalizeRole(role);
      const safeStatus = normalizeStatus(status);
      const hasPassword = typeof password === "string" && password.length > 0;

      let result;
      if (hasPassword) {
        const passwordHash = await bcrypt.hash(password, 12);
        [result] = await pool.execute(
          "UPDATE users SET username = ?, email = ?, phone = ?, role = ?, status = ?, password_hash = ? WHERE id = ?",
          [username, email.toLowerCase(), phone || null, safeRole, safeStatus, passwordHash, targetId],
        );
      } else {
        [result] = await pool.execute(
          "UPDATE users SET username = ?, email = ?, phone = ?, role = ?, status = ? WHERE id = ?",
          [username, email.toLowerCase(), phone || null, safeRole, safeStatus, targetId],
        );
      }
      if (result.affectedRows === 0) {
        return null;
      }
      return this.getUserById(targetId);
    },

    async adminDeleteUser(targetId) {
      const [result] = await pool.execute("DELETE FROM users WHERE id = ?", [targetId]);
      return result.affectedRows > 0;
    },

    async changePassword(userId, { currentPassword, newPassword }) {
      const [users] = await pool.execute(
        "SELECT id, password_hash FROM users WHERE id = ? LIMIT 1",
        [userId],
      );
      if (!users[0]) {
        return null;
      }

      const matches = await bcrypt.compare(currentPassword, users[0].password_hash);
      if (!matches) {
        return { invalidCurrent: true };
      }

      const nextHash = await bcrypt.hash(newPassword, 12);
      await pool.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        [nextHash, userId],
      );
      return { updated: true };
    },

    async register({ username, email, phone, password }) {
      const passwordHash = await bcrypt.hash(password, 12);
      const userId = randomUUID();
      const customerCode = await generateRecordCode(pool, "customer");
      await pool.execute(
        "INSERT INTO users (user_id, customer_code, username, email, phone, password_hash, status) VALUES (?, ?, ?, ?, ?, ?, 'active')",
        [userId, customerCode, username, email, phone, passwordHash],
      );
      const [users] = await pool.execute(
        `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ?`,
        [userId],
      );

      return toPublicUser(users[0]);
    },

    async login(identifier, password) {
      const [users] = await pool.execute(
        `SELECT ${AUTH_USER_COLUMNS} FROM users WHERE email = ? OR phone = ? OR username = ?`,
        [identifier.toLowerCase(), identifier, identifier],
      );
      let user = null;
      for (const candidate of users) {
        if (await bcrypt.compare(password, candidate.password_hash)) {
          user = candidate;
          break;
        }
      }

      if (!user) {
        return null;
      }

      const safeUser = toPublicUser(user);
      if (safeUser.status !== "active") {
        return { inactive: true };
      }
      return { user: safeUser, token: createToken(safeUser) };
    },

    async updateProfileImage(userId, imageUrl) {
      const [result] = await pool.execute(
        "UPDATE users SET profile_image = ? WHERE id = ?",
        [imageUrl, userId],
      );
      if (result.affectedRows === 0) {
        return null;
      }

      return this.getUserById(userId);
    },

    async googleLogin(credential) {
      if (!googleClient) {
        const error = new Error("Google sign-in is not configured on the server.");
        error.status = 503;
        throw error;
      }

      let payload;
      try {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
      } catch (cause) {
        const error = new Error("Google credential is invalid or expired.");
        error.status = 401;
        error.cause = cause;
        throw error;
      }

      if (!payload?.email || !payload.email_verified) {
        const error = new Error("Google account email is not verified.");
        error.status = 401;
        throw error;
      }

      const email = payload.email.toLowerCase();
      const [users] = await pool.execute(
        `SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
        [email],
      );
      let user = users[0];

      if (!user) {
        const username = (payload.name || email.split("@")[0]).trim().slice(0, 120);
        const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
        const userId = randomUUID();
        const customerCode = await generateRecordCode(pool, "customer");

        try {
          await pool.execute(
            "INSERT INTO users (user_id, customer_code, username, email, phone, password_hash, status) VALUES (?, ?, ?, ?, NULL, ?, 'active')",
            [userId, customerCode, username || email, email, passwordHash],
          );
          const [createdUsers] = await pool.execute(
            `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ?`,
            [userId],
          );
          user = createdUsers[0];
        } catch (error) {
          if (error.code !== "ER_DUP_ENTRY") {
            throw error;
          }

          const [existingUsers] = await pool.execute(
            `SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
            [email],
          );
          if (!existingUsers[0]) {
            throw error;
          }
          user = existingUsers[0];
        }
      }

      const safeUser = toPublicUser(user);
      if (safeUser.status !== "active") {
        const error = new Error("This account is inactive. Contact support for assistance.");
        error.status = 403;
        throw error;
      }
      return { user: safeUser, token: createToken(safeUser) };
    },
  };
}

module.exports = { createAuthService };
