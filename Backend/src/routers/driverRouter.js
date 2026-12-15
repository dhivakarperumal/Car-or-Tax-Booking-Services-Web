const express = require("express");
const jwt = require("jsonwebtoken");

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage drivers." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired. Sign in again." });
  }

  if (request.auth?.role !== "admin") {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function parseJsonArray(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return value.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  return fallback;
}

function mapDriverRow(row) {
  return {
    id: row.id,
    driverCode: row.driver_code,
    name: row.name,
    designation: row.designation,
    experienceYears: Number(row.experience_years) || 1,
    rating: Number(row.rating) || 4.8,
    reviewsCount: Number(row.reviews_count) || 0,
    completedTrips: Number(row.completed_trips) || 0,
    languages: parseJsonArray(row.languages, ["English"]),
    vehicleExpertise: parseJsonArray(row.vehicle_expertise, ["Sedans", "SUVs"]),
    licenseNumber: row.license_number || "",
    licenseVerified: Boolean(row.license_verified),
    licenseBadge: row.license_badge || "Verified Commercial Licence",
    availability: row.availability || "Available",
    city: row.city || "Chennai & South India",
    phone: row.phone || "",
    portrait: row.portrait || "",
    bio: row.bio || "",
    status: row.status || "Active",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createDriverRouter(pool) {
  const router = express.Router();

  router.get("/public", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        "SELECT * FROM drivers WHERE status = 'Active' ORDER BY id ASC",
      );
      return response.json(rows.map(mapDriverRow));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", requireAdminAuth, async (request, response, next) => {
    try {
      const [rows] = await pool.execute("SELECT * FROM drivers ORDER BY id DESC");
      return response.json(rows.map(mapDriverRow));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdminAuth, async (request, response, next) => {
    const body = request.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return response.status(400).json({ message: "Driver full name is required." });
    }

    const designation = typeof body.designation === "string" && body.designation.trim()
      ? body.designation.trim()
      : "Professional Chauffeur";
    const experienceYears = Math.max(1, Number(body.experienceYears) || 1);
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 4.8));
    const completedTrips = Math.max(0, Number(body.completedTrips) || 0);
    const reviewsCount = Math.max(0, Number(body.reviewsCount) || 0);
    const languages = parseJsonArray(body.languages, ["English", "Tamil"]);
    const vehicleExpertise = parseJsonArray(body.vehicleExpertise, ["Sedans", "SUVs"]);
    const licenseNumber = typeof body.licenseNumber === "string" ? body.licenseNumber.trim() : "";
    const licenseVerified = body.licenseVerified !== false;
    const availability = ["Available", "On Trip", "Off Duty"].includes(body.availability)
      ? body.availability
      : "Available";
    const city = typeof body.city === "string" && body.city.trim()
      ? body.city.trim()
      : "Chennai & South India";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const portrait = typeof body.portrait === "string" ? body.portrait.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    const status = body.status === "Inactive" ? "Inactive" : "Active";

    let driverCode = typeof body.driverCode === "string" ? body.driverCode.trim().toUpperCase() : "";
    if (!driverCode) {
      const [[maxRow]] = await pool.execute("SELECT COALESCE(MAX(id), 0) AS maxId FROM drivers");
      driverCode = `DRV-${101 + Number(maxRow?.maxId || 0)}`;
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO drivers (
          driver_code, name, designation, experience_years, rating, reviews_count,
          completed_trips, languages, vehicle_expertise, license_number, license_verified,
          availability, city, phone, portrait, bio, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          driverCode,
          name,
          designation,
          experienceYears,
          rating,
          reviewsCount,
          completedTrips,
          JSON.stringify(languages),
          JSON.stringify(vehicleExpertise),
          licenseNumber || null,
          licenseVerified ? 1 : 0,
          availability,
          city,
          phone || null,
          portrait || null,
          bio || null,
          status,
        ],
      );

      const [[created]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [result.insertId]);
      return response.status(201).json(mapDriverRow(created));
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "A driver with this Driver ID already exists." });
      }
      return next(error);
    }
  });

  router.put("/:id", requireAdminAuth, async (request, response, next) => {
    const driverId = Number(request.params.id);
    if (!Number.isInteger(driverId) || driverId < 1) {
      return response.status(400).json({ message: "Invalid driver ID." });
    }

    const body = request.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return response.status(400).json({ message: "Driver full name is required." });
    }

    try {
      const [[existing]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [driverId]);
      if (!existing) {
        return response.status(404).json({ message: "Driver not found." });
      }

      const designation = typeof body.designation === "string" && body.designation.trim()
        ? body.designation.trim()
        : existing.designation;
      const experienceYears = Math.max(1, Number(body.experienceYears) || existing.experience_years);
      const rating = Math.min(5, Math.max(1, Number(body.rating) || Number(existing.rating)));
      const completedTrips = Math.max(0, Number(body.completedTrips ?? existing.completed_trips));
      const reviewsCount = Math.max(0, Number(body.reviewsCount ?? existing.reviews_count));
      const languages = parseJsonArray(body.languages, parseJsonArray(existing.languages));
      const vehicleExpertise = parseJsonArray(body.vehicleExpertise, parseJsonArray(existing.vehicle_expertise));
      const licenseNumber = typeof body.licenseNumber === "string"
        ? body.licenseNumber.trim()
        : (existing.license_number || "");
      const licenseVerified = body.licenseVerified !== undefined
        ? Boolean(body.licenseVerified)
        : Boolean(existing.license_verified);
      const availability = ["Available", "On Trip", "Off Duty"].includes(body.availability)
        ? body.availability
        : existing.availability;
      const city = typeof body.city === "string" && body.city.trim() ? body.city.trim() : existing.city;
      const phone = typeof body.phone === "string" ? body.phone.trim() : (existing.phone || "");
      const portrait = typeof body.portrait === "string" ? body.portrait.trim() : (existing.portrait || "");
      const bio = typeof body.bio === "string" ? body.bio.trim() : (existing.bio || "");
      const status = body.status === "Inactive" ? "Inactive" : "Active";

      await pool.execute(
        `UPDATE drivers SET
          name = ?, designation = ?, experience_years = ?, rating = ?, reviews_count = ?,
          completed_trips = ?, languages = ?, vehicle_expertise = ?, license_number = ?,
          license_verified = ?, availability = ?, city = ?, phone = ?, portrait = ?,
          bio = ?, status = ?
         WHERE id = ?`,
        [
          name,
          designation,
          experienceYears,
          rating,
          reviewsCount,
          completedTrips,
          JSON.stringify(languages),
          JSON.stringify(vehicleExpertise),
          licenseNumber || null,
          licenseVerified ? 1 : 0,
          availability,
          city,
          phone || null,
          portrait || null,
          bio || null,
          status,
          driverId,
        ],
      );

      const [[updated]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [driverId]);
      return response.json(mapDriverRow(updated));
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdminAuth, async (request, response, next) => {
    const driverId = Number(request.params.id);
    if (!Number.isInteger(driverId) || driverId < 1) {
      return response.status(400).json({ message: "Invalid driver ID." });
    }

    try {
      const [result] = await pool.execute("DELETE FROM drivers WHERE id = ?", [driverId]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Driver not found." });
      }
      return response.json({ message: "Driver deleted." });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createDriverRouter;
