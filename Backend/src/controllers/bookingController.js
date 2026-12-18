const { createHash, randomBytes, randomUUID, timingSafeEqual } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { generateRecordCode } = require("../modules/recordCodes");
const { DEFAULT_GST_SETTINGS } = require("../modules/settingsDb");

const accessoryPrices = {
  "child-seat": 250,
  gps: 150,
  wifi: 200,
};
const driverRatePerDay = 800;
const additionalDriverRatePerDay = 400;
const insuranceRatePerDay = 299;
const taxRate = 0.18;

const ADMIN_BOOKING_STATUSES = new Set([
  "Order Placed",
  "New Order",
  "Confirmed",
  "Driver Assigned",
  "Trip in Progress",
  "Delivery",
  "Shipped",
  "Completed",
  "Delivered",
  "Cancelled",
]);

const ADMIN_PAYMENT_STATUSES = new Set([
  "Paid",
  "Pending",
  "Overdue",
  "Refunded",
]);

const ADMIN_PAYMENT_METHODS = new Set([
  "Pay at Pickup",
  "Cash",
  "UPI",
  "Card",
  "Online",
  "Bank Transfer",
]);

function normalizeAdminPaymentStatus(status) {
  const value = cleanText(status, 40).toLowerCase();
  if (value === "paid") return "Paid";
  if (value === "overdue") return "Overdue";
  if (value === "refunded") return "Refunded";
  return "Pending";
}

function normalizeAdminPaymentMethod(method) {
  const raw = cleanText(method, 40);
  if (!raw || raw.toLowerCase() === "pay_at_pickup") return "Pay at Pickup";
  for (const allowed of ADMIN_PAYMENT_METHODS) {
    if (allowed.toLowerCase() === raw.toLowerCase()) return allowed;
  }
  return raw;
}

function normalizeAdminStatusFilter(status) {
  const value = cleanText(status, 40).toLowerCase();
  if (!value || value === "all") return "all";
  if (value === "new" || value === "new order" || value === "order placed") return "new";
  if (value === "confirmed") return "confirmed";
  if (
    value === "delivery"
    || value === "shipped"
    || value === "driver assigned"
    || value === "trip in progress"
  ) {
    return "delivery";
  }
  if (value === "completed" || value === "delivered") return "completed";
  if (value === "cancelled") return "cancelled";
  return value;
}

function getImageUrl(image) {
  if (typeof image === "string") return image.trim();
  return image && typeof image.url === "string" ? image.url.trim() : "";
}

function getFirstVehicleImage(images) {
  if (!Array.isArray(images)) return "";
  const mainImage = images.find((image) => image && typeof image === "object" && image.isMain);
  return getImageUrl(mainImage) || images.map(getImageUrl).find(Boolean) || "";
}

function getVehiclePreviewImage(vehicleData) {
  if (!vehicleData || typeof vehicleData !== "object") return "";
  const directImage = getImageUrl(vehicleData.image);
  if (directImage) return directImage;

  const image = getFirstVehicleImage(vehicleData.images);
  if (image) return image;

  if (Array.isArray(vehicleData.variants)) {
    for (const variant of vehicleData.variants) {
      const variantImage = getImageUrl(variant?.image) || getFirstVehicleImage(variant?.images);
      if (variantImage) return variantImage;
    }
  }
  return "";
}

function mapBookingRowToAdminOrder(row) {
  const data = typeof row.data === "string" ? JSON.parse(row.data) : (row.data || {});
  let vehicleData = {};
  if (row.vehicle_data) {
    vehicleData = typeof row.vehicle_data === "string" ? JSON.parse(row.vehicle_data) : row.vehicle_data;
  }

  const {
    documents: _documents,
    ...publicData
  } = data;

  const pricing = publicData.pricing || {};
  const vehicle = publicData.vehicle || {};
  const vehicleName = vehicle.name
    || [vehicle.brand || vehicleData.brand, vehicle.model || vehicleData.model].filter(Boolean).join(" ")
    || "Booked Vehicle";
  const vehicleImage = getImageUrl(vehicle.image) || getVehiclePreviewImage(vehicleData);
  const mappedStatus = row.status === "cancelled"
    ? "Cancelled"
    : (publicData.adminStatus || "Order Placed");
  const totalAmount = Number(pricing.total || 0);
  const rentalDays = Number(pricing.rentalDays || 1);
  const paymentMethod = normalizeAdminPaymentMethod(publicData.paymentMethod);
  const paymentStatus = normalizeAdminPaymentStatus(publicData.paymentStatus);

  return {
    id: row.id,
    booking_id: row.booking_id,
    order_id: row.booking_id,
    booking_code: publicData.bookingCode || "",
    vehicle_id: row.vehicle_id,
    car_id: row.vehicle_id,
    user_id: row.customer_user_id || "",
    customer_user_id: row.customer_user_id || null,
    customer_name: publicData.fullName || "Guest Customer",
    customer_email: publicData.email || "",
    customer_phone: publicData.phone || "",
    license_number: publicData.licenseNumber || "",
    aadhar_number: publicData.aadharNumber || "",
    street_address: publicData.address || "",
    city: publicData.city || "",
    state: publicData.state || "",
    zip_code: publicData.pinCode || "",
    country: "India",
    pickup_location: publicData.pickupLocation || "",
    drop_location: publicData.dropLocation || "",
    pickup_at: row.pickup_at,
    return_at: row.return_at,
    trip_type: publicData.tripType || "round_trip",
    travel_distance: publicData.travelDistance ?? null,
    passengers: publicData.passengers ?? null,
    luggage: publicData.luggage ?? null,
    drive_mode: publicData.driveMode || "self_drive",
    additional_driver: Boolean(publicData.additionalDriver),
    insurance: Boolean(publicData.insurance),
    accessories: Array.isArray(publicData.accessories) ? publicData.accessories : [],
    special_requirements: publicData.specialRequirements || "",
    notes: publicData.notes || "",
    vehicle: {
      ...vehicle,
      id: vehicle.id || row.vehicle_id,
      name: vehicleName,
      image: vehicleImage,
      registration_number: vehicleData.registration_number || "",
      fuel_type: vehicleData.fuel_type || "",
      transmission: vehicleData.transmission || "",
      seating_capacity: vehicleData.seating_capacity || null,
    },
    pricing,
    subtotal: Number(pricing.base || totalAmount),
    total_amount: totalAmount,
    rental_days: rentalDays,
    payment_method: paymentMethod,
    payment_status: paymentStatus,
    payment_reference: publicData.paymentReference || "",
    payment_notes: publicData.paymentNotes || "",
    paid_at: publicData.paidAt || null,
    status: mappedStatus,
    driver_id: publicData.driverId || null,
    driver_name: publicData.driverName || "",
    driver_phone: publicData.driverPhone || "",
    vehicle_number: publicData.vehicleNumber || vehicleData.registration_number || "",
    courier_name: publicData.driverName || "",
    tracking_number: publicData.vehicleNumber || "",
    shipped_at: publicData.dispatchedAt || null,
    dispatched_at: publicData.dispatchedAt || null,
    cancellation_reason: publicData.cancellationReason || "",
    cancelled_at: publicData.cancelledAt || null,
    created_at: row.created_at,
    updated_at: row.updated_at || publicData.updatedAt || row.created_at,
    created_by: row.created_by || null,
    updated_by: row.updated_by || null,
    vehicle_created_by: row.vehicle_created_by || null,
    items: [
      {
        product_name: vehicleName,
        quantity: rentalDays,
        price: rentalDays > 0 ? Math.round(totalAmount / rentalDays) : totalAmount,
        total: totalAmount,
        image: vehicleImage,
        drive_mode: publicData.driveMode === "with_driver" ? "With Driver" : "Self Drive",
        trip_type: publicData.tripType === "one_way" ? "One Way" : "Round Trip",
      },
    ],
  };
}

function getAuditUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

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

async function loadGstSettings(connection, ownerUserId) {
  if (!ownerUserId) return DEFAULT_GST_SETTINGS;
  const [rows] = await connection.query(
    "SELECT settings FROM gst_settings WHERE user_id = ? LIMIT 1",
    [ownerUserId],
  );
  if (!rows[0]?.settings) return DEFAULT_GST_SETTINGS;
  const parsed = typeof rows[0].settings === "string"
    ? JSON.parse(rows[0].settings)
    : rows[0].settings;
  return { ...DEFAULT_GST_SETTINGS, ...(parsed || {}) };
}

function calculatePricing(vehicle, booking, rentalDays, gstSettings = DEFAULT_GST_SETTINGS) {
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

  const gstEnabled = gstSettings?.gstEnabled !== false;
  const gstPercentage = gstEnabled ? Math.max(0, Number(gstSettings?.gstPercentage ?? 18)) : 0;
  const effectiveRate = gstPercentage / 100;
  const taxMode = gstSettings?.taxMode === "Inclusive" ? "Inclusive" : "Exclusive";
  const taxableAmount = Math.max(
    0,
    base -
      discount +
      insurance +
      (gstSettings?.applyOnDriver !== false ? driver + additionalDriver : 0) +
      (gstSettings?.applyOnAccessories !== false ? service : 0),
  );

  const gst = effectiveRate > 0
    ? (taxMode === "Inclusive"
      ? Math.round(taxableAmount - taxableAmount / (1 + effectiveRate))
      : Math.round(taxableAmount * effectiveRate))
    : 0;
  const cgst = gstSettings?.splitCgstSgst !== false ? Math.round(gst / 2) : 0;
  const sgst = gstSettings?.splitCgstSgst !== false ? gst - cgst : 0;
  const deposit = Number(vehicleData.security_deposit) || 0;
  const subtotal = base + driver + additionalDriver + insurance + service - discount;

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
    gstRate: gstPercentage,
    cgst,
    sgst,
    taxMode,
    splitCgstSgst: Boolean(gstSettings?.splitCgstSgst !== false),
    sacCode: gstSettings?.sacCode || DEFAULT_GST_SETTINGS.sacCode,
    deposit,
    total: subtotal + (taxMode === "Inclusive" ? 0 : gst) + deposit,
  };
}

function getBookingDetails(body) {
  const rawDistance = body?.travelDistance;
  const rawPassengers = body?.passengers;
  const rawLuggage = body?.luggage;

  const hasDistance = rawDistance !== undefined && rawDistance !== null && String(rawDistance).trim() !== "";
  const travelDistance = hasDistance ? Number(rawDistance) : null;
  if (hasDistance && (!Number.isFinite(travelDistance) || travelDistance <= 0 || travelDistance > 100000)) {
    return { error: "Enter a valid travel distance in km." };
  }

  const hasPassengers = rawPassengers !== undefined && rawPassengers !== null && String(rawPassengers).trim() !== "";
  const passengers = hasPassengers ? Number(rawPassengers) : 1;
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 100) {
    return { error: "Enter a valid number of passengers." };
  }

  const hasLuggage = rawLuggage !== undefined && rawLuggage !== null && String(rawLuggage).trim() !== "";
  const luggage = hasLuggage ? Number(rawLuggage) : 0;
  if (!Number.isInteger(luggage) || luggage < 0 || luggage > 100) {
    return { error: "Enter a valid luggage count (0 or more)." };
  }

  const booking = {
    vehicleId: Number(body?.vehicleId),
    pickupAt: body?.pickupAt,
    returnAt: body?.returnAt,
    pickupLocation: cleanText(body?.pickupLocation, 250),
    dropLocation: cleanText(body?.dropLocation, 250),
    tripType: body?.tripType,
    travelDistance: travelDistance !== null ? Math.round(travelDistance * 100) / 100 : null,
    passengers,
    luggage,
    fullName: cleanText(body?.fullName, 150),
    phone: cleanText(body?.phone, 32),
    email: cleanText(body?.email, 191).toLowerCase(),
    licenseNumber: cleanText(body?.licenseNumber, 64),
    aadharNumber: cleanText(body?.aadharNumber, 20).replace(/\s+/g, ""),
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
  if (!["self_drive", "with_driver"].includes(booking.driveMode)) return { error: "Choose a valid driving option." };
  if (booking.driveMode === "self_drive") {
    if (!booking.licenseNumber) {
      return { error: "Enter your driving licence number for self-drive bookings." };
    }
    if (!/^\d{12}$/.test(booking.aadharNumber)) {
      return { error: "Enter a valid 12-digit Aadhaar number for self-drive bookings." };
    }
  } else {
    booking.licenseNumber = "";
    booking.aadharNumber = "";
  }
  if (!booking.address || !booking.city || !booking.state || !/^\d{6}$/.test(booking.pinCode)) {
    return { error: "Complete your address and enter a valid 6-digit PIN code." };
  }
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

async function syncDriverAvailability(pool, { driverId, driverName, availability }) {
  try {
    if (Number.isInteger(driverId) && driverId > 0) {
      await pool.execute("UPDATE drivers SET availability = ? WHERE id = ?", [
        availability,
        driverId,
      ]);
      return;
    }
    if (driverName) {
      await pool.execute("UPDATE drivers SET availability = ? WHERE LOWER(name) = LOWER(?)", [
        availability,
        driverName,
      ]);
    }
  } catch (error) {
    console.warn("Could not sync driver availability:", error.message);
  }
}

function createBookingController(pool) {
  return {
    async listAdmin(request, response, next) {
      const filterGroup = normalizeAdminStatusFilter(request.query.status);
      const mineOnly = request.query.mine === "true";
      const vehicleMineOnly =
        request.query.vehicleMine === "true" || request.auth?.role === "admin";
      const rawCarId = request.query.carId;
      const rawCustomerUserId = request.query.userId;
      let carId = null;
      let customerUserId = null;

      if (rawCarId !== undefined) {
        const normalizedCarId = typeof rawCarId === "string" ? rawCarId.trim() : "";
        const parsedCarId = Number(normalizedCarId);
        if (!/^\d+$/.test(normalizedCarId) || !Number.isSafeInteger(parsedCarId) || parsedCarId < 1) {
          return response.status(400).json({ message: "Provide a valid car ID." });
        }
        carId = parsedCarId;
      }

      if (rawCustomerUserId !== undefined) {
        const normalizedUserId = typeof rawCustomerUserId === "string" ? rawCustomerUserId.trim() : "";
        if (
          !normalizedUserId ||
          normalizedUserId.length > 255 ||
          /[\u0000-\u001f\u007f]/.test(normalizedUserId)
        ) {
          return response.status(400).json({ message: "Provide a valid customer user ID." });
        }
        customerUserId = normalizedUserId;
      }

      const needsUserScope = mineOnly || vehicleMineOnly;
      const actorUserId = needsUserScope ? getAuditUserId(request) : null;
      if (needsUserScope && !actorUserId) {
        return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      }

      try {
        const ownerConditions = [];
        const ownerParameters = [];
        if (mineOnly) {
          ownerConditions.push("b.created_by = ?");
          ownerParameters.push(actorUserId);
        }
        if (vehicleMineOnly) {
          ownerConditions.push("v.created_by = ?");
          ownerParameters.push(actorUserId);
        }
        if (carId !== null) {
          ownerConditions.push("b.vehicle_id = ?");
          ownerParameters.push(carId);
        }
        if (customerUserId !== null) {
          ownerConditions.push("b.customer_user_id = ?");
          ownerParameters.push(customerUserId);
        }
        const [rows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           ${ownerConditions.length ? `WHERE ${ownerConditions.join(" AND ")}` : ""}
           ORDER BY b.created_at DESC, b.id DESC`,
          ownerParameters,
        );

        const mapped = rows.map(mapBookingRowToAdminOrder);
        if (filterGroup === "all") {
          return response.json(mapped);
        }

        const filtered = mapped.filter((item) => normalizeAdminStatusFilter(item.status) === filterGroup);
        return response.json(filtered);
      } catch (error) {
        return next(error);
      }
    },

    async getAdmin(request, response, next) {
      const rawId = cleanText(request.params.id, 64);
      if (!rawId) {
        return response.status(400).json({ message: "Provide a valid booking ID." });
      }
      const ownerUserId = request.auth?.role === "admin" ? getAuditUserId(request) : null;
      if (request.auth?.role === "admin" && !ownerUserId) {
        return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      }

      try {
        const isNumeric = /^\d+$/.test(rawId);
        const [rows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE ${isNumeric ? "b.id = ?" : "b.booking_id = ?"}
           ${ownerUserId ? "AND v.created_by = ?" : ""}
           LIMIT 1`,
          [isNumeric ? Number(rawId) : rawId, ...(ownerUserId ? [ownerUserId] : [])],
        );

        if (!rows[0]) {
          return response.status(404).json({ message: "Booking not found." });
        }

        return response.json(mapBookingRowToAdminOrder(rows[0]));
      } catch (error) {
        return next(error);
      }
    },

    async updateAdminStatus(request, response, next) {
      const actorUserId = getAuditUserId(request);
      if (!actorUserId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      const rawId = cleanText(request.params.id, 64);
      const nextStatus = cleanText(request.body?.status, 40);

      if (!rawId || !ADMIN_BOOKING_STATUSES.has(nextStatus)) {
        return response.status(400).json({ message: "Choose a valid booking status." });
      }

      const driverId = request.body?.driver_id ? Number(request.body.driver_id) : null;
      const driverName = cleanText(request.body?.driver_name ?? request.body?.courier_name, 120);
      const driverPhone = cleanText(request.body?.driver_phone, 32);
      const vehicleNumber = cleanText(request.body?.vehicle_number ?? request.body?.tracking_number, 64);
      const cancellationReason = cleanText(request.body?.cancellation_reason, 500);

      if (
        (nextStatus === "Driver Assigned" || nextStatus === "Shipped" || nextStatus === "Delivery")
        && (!driverName || !vehicleNumber)
      ) {
        return response.status(400).json({ message: "Driver name and vehicle number are required for dispatch." });
      }
      if (nextStatus === "Cancelled" && !cancellationReason) {
        return response.status(400).json({ message: "Provide a cancellation reason." });
      }

      try {
        const isNumeric = /^\d+$/.test(rawId);
        const ownerScoped = request.auth?.role === "admin";
        const [rows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE ${isNumeric ? "b.id = ?" : "b.booking_id = ?"}
           ${ownerScoped ? "AND v.created_by = ?" : ""}
           LIMIT 1`,
          [isNumeric ? Number(rawId) : rawId, ...(ownerScoped ? [actorUserId] : [])],
        );

        if (!rows[0]) {
          return response.status(404).json({ message: "Booking not found." });
        }

        const existingData = typeof rows[0].data === "string"
          ? JSON.parse(rows[0].data)
          : (rows[0].data || {});

        const nowIso = new Date().toISOString();
        const updatedData = {
          ...existingData,
          adminStatus: nextStatus,
          updatedAt: nowIso,
        };

        if (Number.isInteger(driverId) && driverId > 0) updatedData.driverId = driverId;
        if (driverName) updatedData.driverName = driverName;
        if (driverPhone) updatedData.driverPhone = driverPhone;
        if (vehicleNumber) updatedData.vehicleNumber = vehicleNumber;
        const isDispatchStatus =
          nextStatus === "Driver Assigned"
          || nextStatus === "Trip in Progress"
          || nextStatus === "Delivery"
          || nextStatus === "Shipped";
        const isReleaseStatus =
          nextStatus === "Completed"
          || nextStatus === "Delivered"
          || nextStatus === "Cancelled";

        if (isDispatchStatus) {
          updatedData.dispatchedAt = existingData.dispatchedAt || nowIso;
        }
        if (nextStatus === "Cancelled") {
          updatedData.cancellationReason = cancellationReason;
          updatedData.cancelledAt = nowIso;
        } else if (existingData.adminStatus === "Cancelled") {
          delete updatedData.cancellationReason;
          delete updatedData.cancelledAt;
        }

        const sqlStatus = nextStatus === "Cancelled" ? "cancelled" : "confirmed";
        await pool.execute(
          `UPDATE bookings
           SET status = ?, data = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [sqlStatus, JSON.stringify(updatedData), actorUserId, rows[0].id],
        );

        if (isDispatchStatus) {
          const prevDriverId = existingData.driverId ? Number(existingData.driverId) : null;
          const prevDriverName = cleanText(existingData.driverName, 120);
          const changedDriver =
            (prevDriverId && driverId && prevDriverId !== driverId) ||
            (prevDriverName && driverName && prevDriverName.toLowerCase() !== driverName.toLowerCase());
          if (changedDriver) {
            await syncDriverAvailability(pool, {
              driverId: prevDriverId,
              driverName: prevDriverName,
              availability: "Available",
            });
          }
          await syncDriverAvailability(pool, {
            driverId,
            driverName,
            availability: "On Trip",
          });
        } else if (isReleaseStatus) {
          await syncDriverAvailability(pool, {
            driverId: existingData.driverId ? Number(existingData.driverId) : driverId,
            driverName: existingData.driverName || driverName,
            availability: "Available",
          });
        }

        const [updatedRows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE b.id = ?
           LIMIT 1`,
          [rows[0].id],
        );

        return response.json(mapBookingRowToAdminOrder(updatedRows[0]));
      } catch (error) {
        return next(error);
      }
    },

    async updateAdminPayment(request, response, next) {
      const actorUserId = getAuditUserId(request);
      if (!actorUserId) return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      const rawId = cleanText(request.params.id, 64);
      const rawPaymentStatus = cleanText(request.body?.payment_status ?? request.body?.status, 40);
      const nextPaymentStatus = normalizeAdminPaymentStatus(rawPaymentStatus);

      if (!rawId || !rawPaymentStatus || !ADMIN_PAYMENT_STATUSES.has(nextPaymentStatus)) {
        return response.status(400).json({ message: "Choose a valid payment status." });
      }

      const rawMethod = cleanText(request.body?.payment_method, 40);
      const nextPaymentMethod = rawMethod ? normalizeAdminPaymentMethod(rawMethod) : "";
      if (nextPaymentMethod && !ADMIN_PAYMENT_METHODS.has(nextPaymentMethod)) {
        return response.status(400).json({ message: "Choose a valid payment method." });
      }

      const paymentReference = cleanText(request.body?.payment_reference, 120);
      const paymentNotes = cleanText(request.body?.payment_notes, 500);

      try {
        const isNumeric = /^\d+$/.test(rawId);
        const ownerScoped = request.auth?.role === "admin";
        const [rows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE ${isNumeric ? "b.id = ?" : "b.booking_id = ?"}
           ${ownerScoped ? "AND v.created_by = ?" : ""}
           LIMIT 1`,
          [isNumeric ? Number(rawId) : rawId, ...(ownerScoped ? [actorUserId] : [])],
        );

        if (!rows[0]) {
          return response.status(404).json({ message: "Booking not found." });
        }

        const existingData = typeof rows[0].data === "string"
          ? JSON.parse(rows[0].data)
          : (rows[0].data || {});

        const nowIso = new Date().toISOString();
        const updatedData = {
          ...existingData,
          paymentStatus: nextPaymentStatus,
          paymentMethod: nextPaymentMethod || existingData.paymentMethod || "Pay at Pickup",
          paymentReference,
          paymentNotes,
          updatedAt: nowIso,
        };

        if (nextPaymentStatus === "Paid") {
          updatedData.paidAt = existingData.paidAt || nowIso;
        } else if (nextPaymentStatus === "Pending") {
          delete updatedData.paidAt;
        }

        await pool.execute(
          `UPDATE bookings
           SET data = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [JSON.stringify(updatedData), actorUserId, rows[0].id],
        );

        const [updatedRows] = await pool.execute(
          `SELECT b.*, v.data AS vehicle_data, v.created_by AS vehicle_created_by
           FROM bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           WHERE b.id = ?
           LIMIT 1`,
          [rows[0].id],
        );

        return response.json(mapBookingRowToAdminOrder(updatedRows[0]));
      } catch (error) {
        return next(error);
      }
    },

    async listMine(request, response, next) {
      if (!request.auth?.user_id) {
        return response.status(401).json({ message: "Sign in to view your bookings." });
      }

      try {
        const [rows] = await pool.execute(
          `SELECT id, booking_id, vehicle_id, customer_user_id, status, data, created_at
           FROM bookings
           WHERE customer_user_id = ?
           ORDER BY created_at DESC, id DESC`,
          [request.auth.user_id],
        );

        const bookings = rows.map((row) => {
          const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
          const {
            documents: _documents,
            ...publicBooking
          } = data || {};
          return {
            ...publicBooking,
            id: row.id,
            bookingId: row.booking_id,
            car_id: row.vehicle_id,
            user_id: row.customer_user_id,
            created_at: row.created_at,
            status: row.status || "confirmed",
            bookingStatus: row.status === "cancelled"
              ? "Cancelled"
              : (publicBooking.adminStatus || "Order Placed"),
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
          "SELECT status, data, access_token_hash FROM bookings WHERE booking_id = ?",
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
        return response.json({
          bookingId,
          ...publicBooking,
          status: rows[0].status || "confirmed",
          bookingStatus: rows[0].status === "cancelled"
            ? "Cancelled"
            : (publicBooking.adminStatus || "Order Placed"),
        });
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
      const actorUserId = getAuditUserId(request);
      if (request.auth && !actorUserId) {
        return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      }
      const { booking, rentalDays, error: validationError } = getBookingDetails(request.body);
      if (validationError) return response.status(400).json({ message: validationError });
      const files = request.files || {};
      const isSelfDrive = booking.driveMode === "self_drive";
      if (isSelfDrive) {
        if (!files.licenseFront?.[0] || !files.licenseBack?.[0]) {
          return response.status(400).json({ message: "Upload both the front and back of your driving licence." });
        }
        if (!files.aadharFront?.[0] || !files.aadharBack?.[0]) {
          return response.status(400).json({ message: "Upload both the front and back of your Aadhaar card." });
        }
      }
      const documentFiles = {
        ...(isSelfDrive ? {
          licenseFront: files.licenseFront[0],
          licenseBack: files.licenseBack[0],
          aadharFront: files.aadharFront[0],
          aadharBack: files.aadharBack[0],
        } : {}),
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
          "SELECT id, data, created_by, user_id FROM vehicles WHERE id = ? FOR UPDATE",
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
        const bookingCode = await generateRecordCode(connection, "booking");
        const accessToken = randomBytes(32).toString("hex");
        const gstSettings = await loadGstSettings(connection, vehicle.created_by || vehicle.user_id);
        const pricing = calculatePricing(vehicle, booking, rentalDays, gstSettings);
        const privateDirectory = path.resolve(__dirname, "..", "..", "uploads", "bookings", bookingId);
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
          bookingCode,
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
          `INSERT INTO bookings
            (booking_id, vehicle_id, customer_user_id, access_token_hash, pickup_at, return_at,
             status, data, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?)`,
          [
            bookingId,
            booking.vehicleId,
            request.auth?.role === "customer" ? actorUserId : null,
            hashAccessToken(accessToken),
            toMysqlDateTime(booking.pickupAt),
            toMysqlDateTime(booking.returnAt),
            JSON.stringify(savedBooking),
            actorUserId,
            actorUserId,
          ],
        );
        await connection.commit();
        return response.status(201).json({
          bookingId,
          bookingCode,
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
