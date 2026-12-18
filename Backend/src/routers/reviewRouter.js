const express = require("express");
const jwt = require("jsonwebtoken");
const { generateRecordCode } = require("../modules/recordCodes");

const REVIEW_STATUSES = new Set(["Pending", "Published", "Flagged"]);
const PUBLIC_LIMIT = 6;

async function insertReviewWithCode(pool, query, values) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const ReviewId = await generateRecordCode(connection, "review");
    const [result] = await connection.execute(query, [ReviewId, ...values]);
    await connection.commit();
    return { id: result.insertId, ReviewId };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Failed to roll back review creation:", rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}

function requireAuthentication(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage your reviews." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (!request.auth?.user_id) {
      return response.status(401).json({ message: "Your session is invalid. Sign in again." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }
}

function requireAdmin(request, response, next) {
  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required to manage reviews." });
  }
  return next();
}

function getPagination(query, defaultLimit = 12, maximumLimit = 50) {
  const requestedPage = Number(query.page || 1);
  const requestedLimit = Number(query.limit || defaultLimit);
  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1
    || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    return null;
  }
  const limit = Math.min(requestedLimit, maximumLimit);
  return { page: requestedPage, limit, offset: (requestedPage - 1) * limit };
}

function normalizeReview(body) {
  const rating = Number(body?.rating);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Choose a rating from 1 to 5 stars." };
  }
  if (title.length < 3 || title.length > 120) {
    return { error: "Review title must be between 3 and 120 characters." };
  }
  if (content.length < 20 || content.length > 2000) {
    return { error: "Review must be between 20 and 2000 characters." };
  }
  return { rating, title, content };
}

const vehicleNameSql = "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.vehicle.name')), 'Booked vehicle')";
const locationSql = `TRIM(CONCAT_WS(', ',
  NULLIF(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.city')), ''),
  NULLIF(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.state')), '')
))`;

function getAdminOwnerId(request) {
  if (request.auth?.role !== "admin") return null;
  const userId = request.auth.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

function getReviewOwnerScope(request) {
  const ownerUserId = getAdminOwnerId(request);
  return {
    ownerUserId,
    required: request.auth?.role === "admin" && !ownerUserId,
    clause: ownerUserId ? "(r.created_by = ? OR v.created_by = ?)" : "",
    values: ownerUserId ? [ownerUserId, ownerUserId] : [],
  };
}

function createReviewRouter(pool) {
  const router = express.Router();

  router.get("/", async (request, response, next) => {
    const pagination = getPagination(request.query, PUBLIC_LIMIT);
    if (!pagination) return response.status(400).json({ message: "Page and limit must be positive integers." });

    try {
      const [[summary]] = await pool.execute(
        `SELECT COUNT(*) AS total_reviews, COALESCE(AVG(rating), 0) AS average_rating,
          SUM(rating = 5) AS five_star, SUM(rating = 4) AS four_star,
          SUM(rating = 3) AS three_star, SUM(rating = 2) AS two_star,
          SUM(rating = 1) AS one_star
         FROM reviews WHERE status = 'Published'`,
      );
      const [[count]] = await pool.execute(
        "SELECT COUNT(*) AS total FROM reviews WHERE status = 'Published'",
      );
      const [reviews] = await pool.execute(
        `SELECT r.id, r.ReviewId, r.rating, r.title, r.content, r.created_at,
          COALESCE(u.username, r.customer_name, 'DriveNow Rider') AS user_name,
          u.profile_image,
          COALESCE(NULLIF(${locationSql}, ''), r.customer_location, '') AS user_location,
          COALESCE(NULLIF(r.vehicle_name, ''), NULLIF(${vehicleNameSql}, 'Booked vehicle'), 'DriveNow Vehicle') AS vehicle_name,
          CASE WHEN b.booking_id IS NOT NULL THEN TRUE ELSE FALSE END AS verified_booking
         FROM reviews r
         LEFT JOIN users u ON u.user_id = r.user_id
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         WHERE r.status = 'Published'
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT ? OFFSET ?`,
        [pagination.limit, pagination.offset],
      );
      const total = Number(count.total);
      return response.json({
        reviews,
        stats: {
          total_reviews: total,
          average_rating: Number(Number(summary.average_rating).toFixed(1)),
          breakdown: {
            5: Number(summary.five_star) || 0,
            4: Number(summary.four_star) || 0,
            3: Number(summary.three_star) || 0,
            2: Number(summary.two_star) || 0,
            1: Number(summary.one_star) || 0,
          },
        },
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages: Math.ceil(total / pagination.limit),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/mine", requireAuthentication, async (request, response, next) => {
    try {
      const [reviews] = await pool.execute(
        `SELECT r.id, r.ReviewId, r.booking_id, r.rating, r.title, r.content, r.status, r.created_at,
          ${vehicleNameSql} AS vehicle_name
         FROM reviews r JOIN bookings b ON b.booking_id = r.booking_id
         WHERE r.user_id = ? ORDER BY r.created_at DESC, r.id DESC`,
        [request.auth.user_id],
      );
      return response.json(reviews);
    } catch (error) {
      return next(error);
    }
  });

  router.get("/eligible-bookings", requireAuthentication, async (request, response, next) => {
    try {
      const [bookings] = await pool.execute(
        `SELECT b.booking_id, ${vehicleNameSql} AS vehicle_name, b.return_at,
          r.id AS review_id, r.status AS review_status
         FROM bookings b
         LEFT JOIN reviews r ON r.booking_id = b.booking_id
         WHERE b.customer_user_id = ? AND b.status = 'confirmed'
           AND b.return_at <= UTC_TIMESTAMP()
         ORDER BY b.return_at DESC`,
        [request.auth.user_id],
      );
      return response.json(bookings);
    } catch (error) {
      return next(error);
    }
  });

  router.get("/admin/all", requireAuthentication, requireAdmin, async (request, response, next) => {
    const pagination = getPagination(request.query, 12);
    if (!pagination) return response.status(400).json({ message: "Page and limit must be positive integers." });
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    const status = request.query.status;
    const rating = request.query.rating === undefined ? null : Number(request.query.rating);
    if (status && !REVIEW_STATUSES.has(status)) {
      return response.status(400).json({ message: "Choose a valid review status." });
    }
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      return response.status(400).json({ message: "Choose a rating from 1 to 5 stars." });
    }
    const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 100) : "";
    const conditions = [];
    const values = [];
    if (ownerScope.clause) {
      conditions.push(ownerScope.clause);
      values.push(...ownerScope.values);
    }
    if (status) { conditions.push("r.status = ?"); values.push(status); }
    if (rating !== null) { conditions.push("r.rating = ?"); values.push(rating); }
    if (search) {
      conditions.push(`(
        r.ReviewId LIKE ?
        OR COALESCE(r.booking_id, '') LIKE ?
        OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.bookingCode')), '') LIKE ?
        OR COALESCE(u.username, r.customer_name, '') LIKE ?
        OR COALESCE(u.email, r.customer_email, '') LIKE ?
        OR r.title LIKE ?
        OR r.content LIKE ?
        OR COALESCE(NULLIF(r.vehicle_name, ''), ${vehicleNameSql}) LIKE ?
      )`);
      const term = `%${search}%`;
      values.push(term, term, term, term, term, term, term, term);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    try {
      const [reviews] = await pool.execute(
        `SELECT r.id, r.ReviewId, r.booking_id,
          COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.bookingCode')), ''), r.booking_id) AS booking_code,
          r.rating, r.title, r.content, r.content AS comment,
          r.status, r.admin_reply, r.created_at, r.updated_at,
          r.user_id,
          COALESCE(u.username, r.customer_name, 'DriveNow Rider') AS user_name,
          COALESCE(u.email, r.customer_email, '') AS user_email,
          u.profile_image,
          COALESCE(NULLIF(r.vehicle_name, ''), NULLIF(${vehicleNameSql}, 'Booked vehicle'), 'DriveNow Vehicle') AS product_name,
          COALESCE(NULLIF(r.vehicle_name, ''), NULLIF(${vehicleNameSql}, 'Booked vehicle'), 'DriveNow Vehicle') AS vehicle_name,
          COALESCE(NULLIF(${locationSql}, ''), r.customer_location, '') AS user_location,
          CASE WHEN b.booking_id IS NOT NULL THEN TRUE ELSE FALSE END AS verified_booking
         FROM reviews r
         LEFT JOIN users u ON u.user_id = r.user_id
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         ${where}
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT ? OFFSET ?`,
        [...values, pagination.limit, pagination.offset],
      );
      const [[count]] = await pool.execute(
        `SELECT COUNT(*) AS total FROM reviews r
         LEFT JOIN users u ON u.user_id = r.user_id
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id ${where}`,
        values,
      );
      const [[summary]] = await pool.execute(
        `SELECT COUNT(*) AS total_reviews, COALESCE(AVG(r.rating), 0) AS average_rating,
          SUM(r.status = 'Pending') AS pending_count,
          SUM(r.status = 'Published') AS published_count,
          SUM(r.status = 'Flagged') AS flagged_count
         FROM reviews r
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         ${ownerScope.clause ? `WHERE ${ownerScope.clause}` : ""}`,
        ownerScope.values,
      );
      const total = Number(count.total);
      return response.json({
        reviews,
        stats: {
          total_reviews: Number(summary.total_reviews) || 0,
          average_rating: Number(Number(summary.average_rating || 0).toFixed(1)),
          pending_count: Number(summary.pending_count) || 0,
          published_count: Number(summary.published_count) || 0,
          flagged_count: Number(summary.flagged_count) || 0,
        },
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages: Math.ceil(total / pagination.limit),
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/admin/eligible-bookings", requireAuthentication, requireAdmin, async (request, response, next) => {
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [bookings] = await pool.execute(
        `SELECT b.booking_id,
          COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.bookingCode')), ''), b.booking_id) AS booking_code,
          COALESCE(u.username, JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.fullName')), 'Guest Rider') AS customer_name,
          COALESCE(u.email, JSON_UNQUOTE(JSON_EXTRACT(b.data, '$.email')), '') AS customer_email,
          b.return_at, ${vehicleNameSql} AS vehicle_name
         FROM bookings b
         LEFT JOIN users u ON u.user_id = b.customer_user_id
         LEFT JOIN reviews r ON r.booking_id = b.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         WHERE b.status = 'confirmed' AND r.id IS NULL
         ${ownerScope.ownerUserId ? "AND v.created_by = ?" : ""}
         ORDER BY b.created_at DESC`,
        ownerScope.ownerUserId ? [ownerScope.ownerUserId] : [],
      );
      return response.json(bookings);
    } catch (error) {
      return next(error);
    }
  });

  router.post("/admin", requireAuthentication, requireAdmin, async (request, response, next) => {
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    const bookingId = typeof request.body?.booking_id === "string" ? request.body.booking_id.trim() : "";
    const review = normalizeReview(request.body);
    if (review.error) return response.status(400).json({ message: review.error });

    const requestedStatus = REVIEW_STATUSES.has(request.body?.status) ? request.body.status : "Published";

    try {
      if (bookingId) {
        const [bookings] = await pool.execute(
          `SELECT b.booking_id, b.customer_user_id, b.data
           FROM bookings b
           LEFT JOIN reviews r ON r.booking_id = b.booking_id
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE b.booking_id = ? AND b.status = 'confirmed' AND r.id IS NULL
             ${ownerScope.ownerUserId ? "AND v.created_by = ?" : ""}`,
          [
            bookingId,
            ...(ownerScope.ownerUserId ? [ownerScope.ownerUserId] : []),
          ],
        );
        if (!bookings[0]) {
          return response.status(404).json({ message: "Booking not found or already reviewed." });
        }

        const bookingData = typeof bookings[0].data === "string"
          ? JSON.parse(bookings[0].data)
          : (bookings[0].data || {});

        const created = await insertReviewWithCode(pool,
          `INSERT INTO reviews (
            ReviewId, booking_id, user_id, customer_name, customer_email, customer_location,
            vehicle_name, rating, title, content, status, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            bookingId,
            bookings[0].customer_user_id || null,
            bookingData.fullName || null,
            bookingData.email || null,
            [bookingData.city, bookingData.state].filter(Boolean).join(", ") || null,
            bookingData.vehicle?.name || null,
            review.rating,
            review.title,
            review.content,
            requestedStatus,
            request.auth.user_id,
          ],
        );
        return response.status(201).json({ message: "Review added successfully.", ...created });
      }

      const customerName = typeof request.body?.customer_name === "string"
        ? request.body.customer_name.trim().slice(0, 120)
        : "";
      const customerEmail = typeof request.body?.customer_email === "string"
        ? request.body.customer_email.trim().slice(0, 191)
        : "";
      const customerLocation = typeof request.body?.customer_location === "string"
        ? request.body.customer_location.trim().slice(0, 120)
        : "";
      const vehicleName = typeof request.body?.vehicle_name === "string"
        ? request.body.vehicle_name.trim().slice(0, 191)
        : "";

      if (customerName.length < 2) {
        return response.status(400).json({ message: "Customer name must be at least 2 characters." });
      }
      if (!vehicleName) {
        return response.status(400).json({ message: "Select or enter the vehicle name." });
      }

      const created = await insertReviewWithCode(pool,
        `INSERT INTO reviews (
          ReviewId, booking_id, user_id, customer_name, customer_email, customer_location,
          vehicle_name, rating, title, content, status, created_by
        ) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          customerName,
          customerEmail || null,
          customerLocation || null,
          vehicleName,
          review.rating,
          review.title,
          review.content,
          requestedStatus,
          request.auth.user_id,
        ],
      );
      return response.status(201).json({ message: "Customer review added successfully.", ...created });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "This booking already has a review." });
      }
      return next(error);
    }
  });

  router.post("/", requireAuthentication, async (request, response, next) => {
    const bookingId = typeof request.body?.booking_id === "string" ? request.body.booking_id.trim() : "";
    const review = normalizeReview(request.body);
    if (!bookingId) return response.status(400).json({ message: "Choose a completed booking to review." });
    if (review.error) return response.status(400).json({ message: review.error });

    try {
      const [bookings] = await pool.execute(
        `SELECT booking_id FROM bookings
         WHERE booking_id = ? AND customer_user_id = ? AND status = 'confirmed'
           AND return_at <= UTC_TIMESTAMP()`,
        [bookingId, request.auth.user_id],
      );
      if (!bookings[0]) {
        return response.status(403).json({ message: "Only your completed bookings can be reviewed." });
      }
      const created = await insertReviewWithCode(pool,
        `INSERT INTO reviews (ReviewId, booking_id, user_id, rating, title, content)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [bookingId, request.auth.user_id, review.rating, review.title, review.content],
      );
      return response.status(201).json({ message: "Review submitted for moderation.", ...created });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "You have already reviewed this booking. Edit your existing review instead." });
      }
      return next(error);
    }
  });

  router.put("/:id", requireAuthentication, async (request, response, next) => {
    const id = Number(request.params.id);
    const review = normalizeReview(request.body);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid review ID." });
    if (review.error) return response.status(400).json({ message: review.error });

    try {
      const [result] = await pool.execute(
        `UPDATE reviews r JOIN bookings b ON b.booking_id = r.booking_id
         SET r.rating = ?, r.title = ?, r.content = ?, r.status = 'Pending', r.admin_reply = NULL
         WHERE r.id = ? AND r.user_id = ? AND b.status = 'confirmed'
           AND b.return_at <= UTC_TIMESTAMP()`,
        [review.rating, review.title, review.content, id, request.auth.user_id],
      );
      if (!result.affectedRows) return response.status(404).json({ message: "Review not found or no longer editable." });
      return response.json({ message: "Review updated and submitted for moderation." });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/admin/:id/status", requireAuthentication, requireAdmin, async (request, response, next) => {
    const id = Number(request.params.id);
    const { status } = request.body || {};
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid review ID." });
    if (!REVIEW_STATUSES.has(status)) return response.status(400).json({ message: "Choose a valid review status." });
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    try {
      const [result] = await pool.execute(
        `UPDATE reviews r
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         SET r.status = ?
         WHERE r.id = ? ${ownerScope.clause ? `AND (${ownerScope.clause})` : ""}`,
        [status, id, ...ownerScope.values],
      );
      if (!result.affectedRows) return response.status(404).json({ message: "Review not found." });
      return response.json({ message: "Review status updated." });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/admin/:id/reply", requireAuthentication, requireAdmin, async (request, response, next) => {
    const id = Number(request.params.id);
    const reply = typeof request.body?.admin_reply === "string" ? request.body.admin_reply.trim() : "";
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid review ID." });
    if (!reply || reply.length > 1000) return response.status(400).json({ message: "Reply must be between 1 and 1000 characters." });
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    try {
      const [result] = await pool.execute(
        `UPDATE reviews r
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         SET r.admin_reply = ?
         WHERE r.id = ? ${ownerScope.clause ? `AND (${ownerScope.clause})` : ""}`,
        [reply, id, ...ownerScope.values],
      );
      if (!result.affectedRows) return response.status(404).json({ message: "Review not found." });
      return response.json({ message: "Reply saved." });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/admin/:id", requireAuthentication, requireAdmin, async (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return response.status(400).json({ message: "Enter a valid review ID." });
    const ownerScope = getReviewOwnerScope(request);
    if (ownerScope.required) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    try {
      const [result] = await pool.execute(
        `DELETE r FROM reviews r
         LEFT JOIN bookings b ON b.booking_id = r.booking_id
         LEFT JOIN vehicles v ON v.id = b.vehicle_id
         WHERE r.id = ? ${ownerScope.clause ? `AND (${ownerScope.clause})` : ""}`,
        [id, ...ownerScope.values],
      );
      if (!result.affectedRows) return response.status(404).json({ message: "Review not found." });
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createReviewRouter;
