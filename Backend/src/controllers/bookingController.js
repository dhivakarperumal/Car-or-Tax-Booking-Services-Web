const { createHash, randomBytes, randomUUID, timingSafeEqual } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const accessoryPrices = {
  "child-seat": 250,
  gps: 150,
  wifi: 200,
};
const driverRatePerDay = 800;
const additionalDriverRatePerDay = 400;
const insuranceRatePerDay = 299;
const taxRate = 0.18;

function isValidDate(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function cleanText(value, maxLength = 500) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function parseBoolean(value) {
  return value === true || value === "true";
}

function getAccessories(value) {
  if (Array.isArray(value)) return [...new Set(value)];
  if (value === undefined || value === null || value === "") return [];
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? [...new Set(parsed)] : null;
  } catch {
    return null;
  }
}

function getImageExtension(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

function calculatePricing(vehicle, booking, rentalDays) {
  const vehicleData = typeof vehicle.data === "string" ? JSON.parse(vehicle.data) : vehicle.data;
  const dailyRate = Number(vehicleData.price_per_day);
  if (!Number.isFinite(dailyRate) || dailyRate <= 0) {
    const error = new Error("This vehicle does not have a valid rental price.");
    error.status = 409;
    throw error;
  }

  const base = dailyRate * rentalDays;
  const driver = booking.driveMode === "with_driver" ? driverRatePerDay * rentalDays : 0;
  const additionalDriver = booking.additionalDriver ? additionalDriverRatePerDay * rentalDays : 0;
  const insurance = booking.insurance ? insuranceRatePerDay * rentalDays : 0;
  const extrasPerDay = booking.accessories.reduce((total, accessory) => total + accessoryPrices[accessory], 0);
  const service = extrasPerDay * rentalDays;
  const discount = Math.round(base * Math.min(Number(vehicleData.discount_percentage) || 0, 100) / 100);
  const gst = Math.round((base + driver + additionalDriver + insurance + service - discount) * taxRate);
  const deposit = Number(vehicleData.security_deposit) || 0;

  return {
    dailyRate,
    rentalDays,
    base,
    driver,
    additionalDriver,
    insurance,
    service,
    discount,
    gst,
    deposit,
    total: base + driver + additionalDriver + insurance + service - discount + gst + deposit,
  };
}

function getBookingDetails(body) {
  const booking = {
    vehicleId: Number(body?.vehicleId),
    pickupAt: body?.pickupAt,
    returnAt: body?.returnAt,
    pickupLocation: cleanText(body?.pickupLocation, 250),
    dropLocation: cleanText(body?.dropLocation, 250),
    tripType: body?.tripType,
    fullName: cleanText(body?.fullName, 150),
    phone: cleanText(body?.phone, 32),
    email: cleanText(body?.email, 191).toLowerCase(),
    licenseNumber: cleanText(body?.licenseNumber, 64),
    address: cleanText(body?.address, 500),
    city: cleanText(body?.city, 100),
    state: cleanText(body?.state, 100),
    pinCode: cleanText(body?.pinCode, 6),
    driveMode: body?.driveMode,
    additionalDriver: parseBoolean(body?.additionalDriver),
    insurance: parseBoolean(body?.insurance),
    accessories: getAccessories(body?.accessories),
    specialRequirements: cleanText(body?.specialRequirements, 1000),
    notes: cleanText(body?.notes, 1000),
    paymentMethod: body?.paymentMethod,
  };

  if (!Number.isInteger(booking.vehicleId) || booking.vehicleId < 1) {
    return { error: "Select a valid vehicle." };
  }
  if (!isValidDate(booking.pickupAt) || !isValidDate(booking.returnAt)) {
    return { error: "Choose valid pickup and return dates." };
  }
  const pickupTime = Date.parse(booking.pickupAt);
  const returnTime = Date.parse(booking.returnAt);
  if (pickupTime <= Date.now()) return { error: "Pickup must be in the future." };
  if (returnTime <= pickupTime) return { error: "Return must be after pickup." };
  if (!booking.pickupLocation || !booking.dropLocation) return { error: "Pickup and drop locations are required." };
  if (!booking.fullName || !/^[0-9+()\-\s]{8,18}$/.test(booking.phone)) return { error: "Enter a valid name and mobile number." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email)) return { error: "Enter a valid email address." };
  if (!booking.licenseNumber || !booking.address || !booking.city || !booking.state || !/^\d{6}$/.test(booking.pinCode)) {
    return { error: "Complete your driving licence and address details." };
  }
  if (!["self_drive", "with_driver"].includes(booking.driveMode)) return { error: "Choose a valid driving option." };
  if (!["round_trip", "one_way"].includes(booking.tripType)) return { error: "Choose a valid trip type." };
  if (!Array.isArray(booking.accessories)) return { error: "Select valid extra accessories." };
  if (booking.accessories.some((accessory) => !Object.prototype.hasOwnProperty.call(accessoryPrices, accessory))) {
    return { error: "One or more selected accessories are not available." };
  }
  if (booking.paymentMethod !== "pay_at_pickup") {
    return { error: "Online payment is not configured. Choose pay at pickup." };
  }

  const rentalDays = Math.max(1, Math.ceil((returnTime - pickupTime) / 86400000));
  return { booking, rentalDays };
}

function toMysqlDateTime(value) {
  return new Date(value).toISOString().slice(0, 19).replace("T", " ");
}

function hashAccessToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function checkAvailability(connection, vehicleId, pickupAt, returnAt) {
  const [rows] = await connection.execute(
    `SELECT booking_id FROM bookings
     WHERE vehicle_id = ? AND status = 'confirmed'
       AND pickup_at < ? AND return_at > ?
     LIMIT 1`,
    [vehicleId, toMysqlDateTime(returnAt), toMysqlDateTime(pickupAt)],
  );
  return rows.length === 0;
}

function createBookingController(pool) {
  return {
    async listMine(request, response, next) {
      if (!request.auth?.user_id) {
        return response.status(401).json({ message: "Sign in to view your bookings." });
      }

      try {
        const [rows] = await pool.execute(
          `SELECT booking_id, status, data
           FROM bookings
           WHERE customer_user_id = ?
           ORDER BY created_at DESC`,
          [request.auth.user_id],
        );

        const bookings = rows.map((row) => {
          const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
          const {
            documents: _documents,
            ...publicBooking
          } = data || {};
          return {
            bookingId: row.booking_id,
            ...publicBooking,
            status: row.status || "confirmed",
          };
        });

        return response.json(bookings);
      } catch (error) {
        return next(error);
      }
    },

    async get(request, response, next) {
      const { bookingId } = request.params;
      const accessToken = request.get("x-booking-access-token") || "";
      if (!/^DN-[0-9A-F-]{36}$/.test(bookingId) || !/^[a-f0-9]{64}$/i.test(accessToken)) {
        return response.status(404).json({ message: "Booking not found." });
      }

      try {
        const [rows] = await pool.execute(
          "SELECT data, access_token_hash FROM bookings WHERE booking_id = ?",
          [bookingId],
        );
        if (!rows[0]?.access_token_hash) return response.status(404).json({ message: "Booking not found." });
        const suppliedHash = Buffer.from(hashAccessToken(accessToken), "hex");
        const storedHash = Buffer.from(rows[0].access_token_hash, "hex");
        if (suppliedHash.length !== storedHash.length || !timingSafeEqual(suppliedHash, storedHash)) {
          return response.status(404).json({ message: "Booking not found." });
        }

        const data = typeof rows[0].data === "string" ? JSON.parse(rows[0].data) : rows[0].data;
        const {
          documents: _documents,
          ...publicBooking
        } = data;
        return response.json({ bookingId, ...publicBooking, status: "confirmed" });
      } catch (error) {
        return next(error);
      }
    },

    async availability(request, response, next) {
      const vehicleId = Number(request.params.vehicleId);
      const { pickupAt, returnAt } = request.query;
      if (!Number.isInteger(vehicleId) || vehicleId < 1 || !isValidDate(pickupAt) || !isValidDate(returnAt)) {
        return response.status(400).json({ message: "Provide a valid vehicle and pickup/return dates." });
      }
      if (Date.parse(pickupAt) <= Date.now() || Date.parse(returnAt) <= Date.parse(pickupAt)) {
        return response.status(400).json({ message: "Pickup must be in the future and return must be after pickup." });
      }

      let connection;
      try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehicles] = await connection.execute(
          "SELECT id, data FROM vehicles WHERE id = ? FOR UPDATE",
          [vehicleId],
        );
        if (!vehicles[0]) {
          await connection.rollback();
          return response.status(404).json({ message: "Vehicle not found." });
        }
        const isAvailable = await checkAvailability(connection, vehicleId, pickupAt, returnAt);
        await connection.commit();
        return response.json({ available: isAvailable });
      } catch (error) {
        if (connection) await connection.rollback();
        return next(error);
      } finally {
        if (connection) connection.release();
      }
    },

    async create(request, response, next) {
      const { booking, rentalDays, error: validationError } = getBookingDetails(request.body);
      if (validationError) return response.status(400).json({ message: validationError });
      const files = request.files || {};
      if (!files.licenseFront?.[0] || !files.licenseBack?.[0]) {
        return response.status(400).json({ message: "Upload both the front and back of your driving licence." });
      }
      const documentFiles = {
        licenseFront: files.licenseFront[0],
        licenseBack: files.licenseBack[0],
        ...(files.profilePhoto?.[0] ? { profilePhoto: files.profilePhoto[0] } : {}),
      };
      for (const [field, file] of Object.entries(documentFiles)) {
        if (!getImageExtension(file.buffer)) {
          return response.status(400).json({ message: `The ${field} upload is not a valid JPG, PNG, or WEBP image.` });
        }
      }

      let connection;
      const savedFiles = [];
      try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehicles] = await connection.execute(
          "SELECT id, data FROM vehicles WHERE id = ? FOR UPDATE",
          [booking.vehicleId],
        );
        const vehicle = vehicles[0];
        if (!vehicle) {
          await connection.rollback();
          return response.status(404).json({ message: "Vehicle not found." });
        }

        const vehicleData = typeof vehicle.data === "string" ? JSON.parse(vehicle.data) : vehicle.data;
        if (vehicleData.publish_status !== "Published" || vehicleData.status !== "Available") {
          await connection.rollback();
          return response.status(409).json({ message: "This vehicle is no longer available for booking." });
        }
        const available = await checkAvailability(connection, booking.vehicleId, booking.pickupAt, booking.returnAt);
        if (!available) {
          await connection.rollback();
          return response.status(409).json({ message: "This vehicle has just been booked for those dates. Please choose another time." });
        }

        const bookingId = `DN-${randomUUID().toUpperCase()}`;
        const accessToken = randomBytes(32).toString("hex");
        const pricing = calculatePricing(vehicle, booking, rentalDays);
        const privateDirectory = path.resolve(__dirname, "..", "..", "private_uploads", "bookings", bookingId);
        await fs.mkdir(privateDirectory, { recursive: true });
        const documentPaths = {};
        for (const [field, file] of Object.entries(documentFiles)) {
          const filename = `${field}.${getImageExtension(file.buffer)}`;
          const absolutePath = path.join(privateDirectory, filename);
          await fs.writeFile(absolutePath, file.buffer, { flag: "wx" });
          savedFiles.push(absolutePath);
          documentPaths[field] = path.join(bookingId, filename);
        }
        const savedBooking = {
          ...booking,
          documents: documentPaths,
          vehicle: {
            id: vehicle.id,
            name: vehicleData.name || [vehicleData.brand, vehicleData.model].filter(Boolean).join(" "),
            brand: vehicleData.brand,
            model: vehicleData.model,
          },
          pricing,
          paymentStatus: "pay_at_pickup",
        };
        await connection.execute(
          `INSERT INTO bookings (booking_id, vehicle_id, customer_user_id, access_token_hash, pickup_at, return_at, status, data)
           VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
          [
            bookingId,
            booking.vehicleId,
            request.auth?.role === "customer" ? request.auth.user_id : null,
            hashAccessToken(accessToken),
            toMysqlDateTime(booking.pickupAt),
            toMysqlDateTime(booking.returnAt),
            JSON.stringify(savedBooking),
          ],
        );
        await connection.commit();
        return response.status(201).json({
          bookingId,
          accessToken,
          rentalDays,
          pricing,
          status: "confirmed",
          paymentStatus: "pay_at_pickup",
        });
      } catch (error) {
        await Promise.all(savedFiles.map((filename) => fs.rm(filename, { force: true })));
        if (connection) {
          try {
            await connection.rollback();
          } catch (rollbackError) {
            return next(rollbackError);
          }
        }
        return next(error);
      } finally {
        if (connection) connection.release();
      }
    },
  };
}

module.exports = createBookingController;
