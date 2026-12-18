const express = require("express");
const jwt = require("jsonwebtoken");
const { generateRecordCode, previewRecordCode } = require("../modules/recordCodes");

const VALID_AVAILABILITY = new Set(["Available", "On Trip", "Off Duty", "Busy", "On Leave"]);
const VALID_VERIFICATION = new Set(["Pending", "Verified", "Rejected"]);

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

  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function parseJsonValue(value, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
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

function cleanText(value, maxLength = 255) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function mapDriverRow(row, includeSensitive = false) {
  const profileData = parseJsonValue(row.profile_data, {}) || {};

  const base = {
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
    verificationStatus: row.verification_status || (row.license_verified ? "Verified" : "Pending"),
    city: row.city || "Chennai & South India",
    phone: includeSensitive ? (row.phone || "") : undefined,
    portrait: row.portrait || "",
    bio: row.bio || "",
    status: row.status || "Active",
    created_by: includeSensitive ? (row.created_by || null) : undefined,
    updated_by: includeSensitive ? (row.updated_by || null) : undefined,
    assignedVehicleName: profileData?.employment?.assignedVehicleName || "",
    driverCategory: profileData?.employment?.driverCategory || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (includeSensitive) {
    base.profileData = profileData;
  }

  return base;
}

async function generateNextDriverCode(pool) {
  return previewRecordCode(pool, "driver");
}

function validateDriverPayload(body) {
  const isDraft = Boolean(body?.isDraft);
  const personal = body?.personal || {};
  const contact = body?.contact || {};
  const license = body?.license || {};
  const bank = body?.bank || {};

  const name = cleanText(body?.name ?? personal.fullName, 120);
  if (!name) return { error: "Full name is required." };

  const email = cleanText(body?.email ?? contact.email, 191);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address." };
  }

  const phone = cleanText(body?.phone ?? contact.mobileNumber, 32);
  if (phone && !/^[0-9+()\-\s]{8,18}$/.test(phone)) {
    return { error: "Enter a valid mobile number." };
  }

  if (!isDraft) {
    if (!phone) return { error: "Mobile number is required." };
    if (!email) return { error: "Email address is required." };

    const licenseNumber = cleanText(body?.licenseNumber ?? license.licenseNumber, 64);
    if (!licenseNumber) return { error: "Driving licence number is required." };

    const expiryDate = cleanText(license.expiryDate, 32);
    if (expiryDate) {
      const expiryTimestamp = Date.parse(expiryDate);
      if (!Number.isFinite(expiryTimestamp) || expiryTimestamp <= Date.now()) {
        return { error: "Driving licence expiry date must be in the future." };
      }
    }

    const accountNumber = cleanText(bank.accountNumber, 64);
    const confirmAccountNumber = cleanText(bank.confirmAccountNumber, 64);
    if (accountNumber && accountNumber !== confirmAccountNumber) {
      return { error: "Bank account number and confirm account number do not match." };
    }
  }

  return { error: null };
}

function extractDriverColumns(body) {
  const personal = body?.personal || {};
  const contact = body?.contact || {};
  const license = body?.license || {};
  const address = body?.address || {};
  const employment = body?.employment || {};
  const availabilitySection = body?.availabilitySection || {};
  const isDraft = Boolean(body?.isDraft);

  const name = cleanText(body?.name ?? personal.fullName, 120);
  const driverCategory = cleanText(employment.driverCategory, 40);
  const designation = cleanText(body?.designation, 120)
    || (driverCategory ? `${driverCategory} Chauffeur` : "Professional Chauffeur");
  const experienceYears = Math.max(
    1,
    Number(body?.experienceYears ?? license.drivingExperience) || 1,
  );
  const rating = Math.min(5, Math.max(1, Number(body?.rating ?? availabilitySection.driverRating) || 4.8));
  const completedTrips = Math.max(0, Number(body?.completedTrips) || 0);
  const reviewsCount = Math.max(0, Number(body?.reviewsCount) || 0);
  const languages = parseJsonArray(body?.languages ?? availabilitySection.languages, ["English", "Tamil"]);
  const vehicleExpertise = parseJsonArray(
    body?.vehicleExpertise ?? (employment.assignedVehicleName ? [employment.assignedVehicleName] : null),
    ["Sedans", "SUVs"],
  );
  const licenseNumber = cleanText(body?.licenseNumber ?? license.licenseNumber, 64);
  const verificationStatus = VALID_VERIFICATION.has(body?.verificationStatus ?? availabilitySection.verificationStatus)
    ? (body?.verificationStatus ?? availabilitySection.verificationStatus)
    : (isDraft ? "Pending" : "Verified");
  const licenseVerified = verificationStatus === "Verified" || Boolean(body?.licenseVerified);
  const availability = VALID_AVAILABILITY.has(body?.availability ?? availabilitySection.availability)
    ? (body?.availability ?? availabilitySection.availability)
    : "Available";
  const city = cleanText(body?.city ?? address.city, 120) || "Chennai & South India";
  const phone = cleanText(body?.phone ?? contact.mobileNumber, 32);
  const portrait = cleanText(body?.portrait ?? personal.profilePhoto, 2048);
  const bio = cleanText(body?.bio ?? availabilitySection.additionalNotes, 2000);
  const status = isDraft
    ? "Inactive"
    : ((body?.status ?? availabilitySection.driverStatus) === "Inactive" ? "Inactive" : "Active");

  const profileData = {
    isDraft,
    personal: {
      profilePhoto: portrait,
      fullName: name,
      dateOfBirth: cleanText(personal.dateOfBirth, 32),
      gender: cleanText(personal.gender, 32),
      bloodGroup: cleanText(personal.bloodGroup, 16),
      maritalStatus: cleanText(personal.maritalStatus, 32),
      nationality: cleanText(personal.nationality, 64) || "Indian",
    },
    contact: {
      mobileNumber: phone,
      alternateMobileNumber: cleanText(contact.alternateMobileNumber, 32),
      email: cleanText(body?.email ?? contact.email, 191),
      emergencyContactName: cleanText(contact.emergencyContactName, 120),
      emergencyContactNumber: cleanText(contact.emergencyContactNumber, 32),
      relationship: cleanText(contact.relationship, 64),
    },
    license: {
      licenseNumber,
      licenseType: cleanText(license.licenseType, 32) || "LMV",
      issuingAuthority: cleanText(license.issuingAuthority, 120),
      issueDate: cleanText(license.issueDate, 32),
      expiryDate: cleanText(license.expiryDate, 32),
      drivingExperience: experienceYears,
      licenseFrontUrl: cleanText(license.licenseFrontUrl, 2048),
      licenseBackUrl: cleanText(license.licenseBackUrl, 2048),
    },
    address: {
      addressLine1: cleanText(address.addressLine1, 255),
      addressLine2: cleanText(address.addressLine2, 255),
      country: cleanText(address.country, 80) || "India",
      state: cleanText(address.state, 80),
      city,
      district: cleanText(address.district, 80),
      pincode: cleanText(address.pincode, 16),
    },
    employment: {
      employeeId: cleanText(employment.employeeId, 64),
      joiningDate: cleanText(employment.joiningDate, 32),
      employmentType: cleanText(employment.employmentType, 32) || "Full Time",
      driverCategory: driverCategory || "Standard",
      assignedVehicleId: employment.assignedVehicleId ? Number(employment.assignedVehicleId) : null,
      assignedVehicleName: cleanText(employment.assignedVehicleName, 191),
      assignedBranch: cleanText(employment.assignedBranch, 120),
      shiftType: cleanText(employment.shiftType, 64),
      workingHours: cleanText(employment.workingHours, 64),
      salaryType: cleanText(employment.salaryType, 32) || "Monthly",
      salaryAmount: cleanText(employment.salaryAmount, 32),
    },
    documents: {
      aadhaarNumber: cleanText(body?.documents?.aadhaarNumber, 32),
      aadhaarFrontUrl: cleanText(body?.documents?.aadhaarFrontUrl, 2048),
      aadhaarBackUrl: cleanText(body?.documents?.aadhaarBackUrl, 2048),
      panNumber: cleanText(body?.documents?.panNumber, 32).toUpperCase(),
      panCardUrl: cleanText(body?.documents?.panCardUrl, 2048),
      policeVerificationUrl: cleanText(body?.documents?.policeVerificationUrl, 2048),
      addressProofUrl: cleanText(body?.documents?.addressProofUrl, 2048),
      medicalFitnessUrl: cleanText(body?.documents?.medicalFitnessUrl, 2048),
    },
    bank: {
      accountHolderName: cleanText(body?.bank?.accountHolderName, 120),
      bankName: cleanText(body?.bank?.bankName, 120),
      accountNumber: cleanText(body?.bank?.accountNumber, 64),
      ifscCode: cleanText(body?.bank?.ifscCode, 24).toUpperCase(),
      branchName: cleanText(body?.bank?.branchName, 120),
      upiId: cleanText(body?.bank?.upiId, 120),
    },
    availabilitySection: {
      driverStatus: status,
      availability,
      verificationStatus,
      driverRating: rating,
      languages,
      additionalNotes: bio,
    },
  };

  return {
    name,
    designation,
    experienceYears,
    rating,
    reviewsCount,
    completedTrips,
    languages,
    vehicleExpertise,
    licenseNumber,
    licenseVerified,
    availability,
    verificationStatus,
    city,
    phone,
    portrait,
    bio,
    status,
    profileData,
  };
}

function createDriverRouter(pool) {
  const router = express.Router();

  router.get("/public", async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT * FROM drivers
         WHERE status = 'Active' AND verification_status != 'Rejected'
         ORDER BY id ASC`,
      );
      return response.json(rows.map((row) => mapDriverRow(row, false)));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/next-code", requireAdminAuth, async (request, response, next) => {
    try {
      const driverCode = await generateNextDriverCode(pool);
      return response.json({ driverCode });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/", requireAdminAuth, async (request, response, next) => {
    try {
      const mineOnly = request.query.mine === "true";
      if (mineOnly && request.auth?.user_id == null) {
        return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      }

      const [rows] = mineOnly
        ? await pool.execute(
            "SELECT * FROM drivers WHERE created_by = ? ORDER BY id DESC",
            [request.auth.user_id],
          )
        : await pool.execute("SELECT * FROM drivers ORDER BY id DESC");
      return response.json(rows.map((row) => mapDriverRow(row, true)));
    } catch (error) {
      return next(error);
    }
  });

  router.get("/:id", requireAdminAuth, async (request, response, next) => {
    const driverId = Number(request.params.id);
    if (!Number.isInteger(driverId) || driverId < 1) {
      return response.status(400).json({ message: "Invalid driver ID." });
    }

    try {
      const [[row]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [driverId]);
      if (!row) {
        return response.status(404).json({ message: "Driver not found." });
      }
      return response.json(mapDriverRow(row, true));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdminAuth, async (request, response, next) => {
    const validation = validateDriverPayload(request.body);
    if (validation.error) {
      return response.status(400).json({ message: validation.error });
    }

    const fields = extractDriverColumns(request.body);

    try {
      const driverCode = await generateRecordCode(pool, "driver");
      fields.profileData.employment.employeeId = `EMP-${driverCode}`;
      const [result] = await pool.execute(
        `INSERT INTO drivers (
          driver_code, name, designation, experience_years, rating, reviews_count,
          completed_trips, languages, vehicle_expertise, license_number, license_verified,
          availability, verification_status, city, phone, portrait, bio, profile_data, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          driverCode,
          fields.name,
          fields.designation,
          fields.experienceYears,
          fields.rating,
          fields.reviewsCount,
          fields.completedTrips,
          JSON.stringify(fields.languages),
          JSON.stringify(fields.vehicleExpertise),
          fields.licenseNumber || null,
          fields.licenseVerified ? 1 : 0,
          fields.availability,
          fields.verificationStatus,
          fields.city,
          fields.phone || null,
          fields.portrait || null,
          fields.bio || null,
          JSON.stringify(fields.profileData),
          fields.status,
          request.auth?.user_id || null,
        ],
      );

      const [[created]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [result.insertId]);
      return response.status(201).json(mapDriverRow(created, true));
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

    const validation = validateDriverPayload(request.body);
    if (validation.error) {
      return response.status(400).json({ message: validation.error });
    }

    try {
      const [[existing]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [driverId]);
      if (!existing) {
        return response.status(404).json({ message: "Driver not found." });
      }

      const fields = extractDriverColumns(request.body);

      await pool.execute(
        `UPDATE drivers SET
          name = ?, designation = ?, experience_years = ?, rating = ?, reviews_count = ?,
          completed_trips = ?, languages = ?, vehicle_expertise = ?, license_number = ?,
          license_verified = ?, availability = ?, verification_status = ?, city = ?,
          phone = ?, portrait = ?, bio = ?, profile_data = ?, status = ?
         WHERE id = ?`,
        [
          fields.name,
          fields.designation,
          fields.experienceYears,
          fields.rating,
          fields.reviewsCount,
          fields.completedTrips,
          JSON.stringify(fields.languages),
          JSON.stringify(fields.vehicleExpertise),
          fields.licenseNumber || null,
          fields.licenseVerified ? 1 : 0,
          fields.availability,
          fields.verificationStatus,
          fields.city,
          fields.phone || null,
          fields.portrait || null,
          fields.bio || null,
          JSON.stringify(fields.profileData),
          fields.status,
          driverId,
        ],
      );

      const [[updated]] = await pool.execute("SELECT * FROM drivers WHERE id = ?", [driverId]);
      return response.json(mapDriverRow(updated, true));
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
