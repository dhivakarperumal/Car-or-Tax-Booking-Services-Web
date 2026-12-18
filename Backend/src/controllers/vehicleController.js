const { generateUserVehicleCode } = require("../modules/recordCodes");

const publishedRequiredFields = [
  ["name", "Vehicle name"],
  ["brand", "Brand"],
  ["model", "Model"],
  ["registration_number", "Registration number"],
  ["manufacturing_year", "Manufacturing year"],
  ["category", "Vehicle category"],
  ["fuel_type", "Fuel type"],
  ["transmission", "Transmission"],
  ["seating_capacity", "Seating capacity"],
  ["color", "Color"],
  ["price_per_day", "Price per day"],
];

function normalizeVehicle(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Vehicle details must be an object." };
  }

  const vehicle = { ...value };
  vehicle.registration_number = typeof vehicle.registration_number === "string"
    ? vehicle.registration_number.trim().toUpperCase()
    : "";
  vehicle.vin = typeof vehicle.vin === "string" ? vehicle.vin.trim().toUpperCase() : "";

  if (vehicle.vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vehicle.vin)) {
    return { error: "VIN must contain 17 letters or numbers and cannot include I, O, or Q." };
  }
  if (vehicle.registration_number && !/^[A-Z0-9 -]{4,16}$/.test(vehicle.registration_number)) {
    return { error: "Enter a valid registration number." };
  }

  if (vehicle.publish_status === "Published") {
    const missing = publishedRequiredFields.find(([field]) => {
      const current = vehicle[field];
      return current === undefined || current === null || String(current).trim() === "";
    });
    if (missing) return { error: `${missing[1]} is required to publish a vehicle.` };
  }

  const numericFields = [
    "manufacturing_year", "seating_capacity", "number_of_doors", "engine_capacity", "mileage",
    "maximum_speed", "boot_space", "price_per_hour", "price_per_day", "price_per_week",
    "price_per_month", "security_deposit", "extra_km_charge", "included_daily_km",
    "late_return_charge", "discount_percentage", "tax_percentage", "minimum_booking_duration",
    "maximum_booking_duration", "display_order",
  ];
  for (const field of numericFields) {
    if (vehicle[field] === undefined || vehicle[field] === null || vehicle[field] === "") continue;
    const number = Number(vehicle[field]);
    if (!Number.isFinite(number) || number < 0) {
      return { error: `${field.replace(/_/g, " ")} must be a non-negative number.` };
    }
    if (["seating_capacity", "number_of_doors"].includes(field) && number > 0 && !Number.isInteger(number)) {
      return { error: `${field.replace(/_/g, " ")} must be a whole number.` };
    }
    if (["discount_percentage", "tax_percentage"].includes(field) && number > 100) {
      return { error: `${field.replace(/_/g, " ")} cannot exceed 100%.` };
    }
  }
  if (vehicle.manufacturing_year) {
    const year = Number(vehicle.manufacturing_year);
    if (!Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 1) {
      return { error: "Enter a valid manufacturing year." };
    }
  }
  if (vehicle.publish_status === "Published" && Number(vehicle.price_per_day) <= 0) {
    return { error: "Price per day must be greater than zero to publish a vehicle." };
  }
  if (vehicle.available_from && vehicle.available_until && vehicle.available_until < vehicle.available_from) {
    return { error: "Available until date must be after the available from date." };
  }

  return { vehicle };
}

function mapVehicle(row) {
  const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
  return {
    ...data,
    id: row.id,
    user_id: row.user_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    created_by: row.created_by,
    updated_by: row.updated_by,
  };
}

function getAuditUserId(request) {
  const userId = request.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

function missingAuditUserIdResponse(response) {
  return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
}

function mapPublicVehicle(vehicle) {
  const images = Array.isArray(vehicle.images)
    ? vehicle.images
      .filter((image) => typeof image === "string" || (image && typeof image.url === "string"))
      .map((image) => (
        typeof image === "string"
          ? image
          : { url: image.url, view: image.view, isMain: Boolean(image.isMain) }
      ))
    : [];

  return {
    id: vehicle.id,
    vehicle_code: vehicle.vehicle_code || "",
    name: vehicle.name,
    brand: vehicle.brand,
    model: vehicle.model,
    variant: vehicle.variant,
    category: vehicle.category,
    vehicle_type: vehicle.vehicle_type,
    fuel_type: vehicle.fuel_type,
    transmission: vehicle.transmission,
    seating_capacity: vehicle.seating_capacity,
    number_of_doors: vehicle.number_of_doors,
    engine_capacity: vehicle.engine_capacity,
    mileage: vehicle.mileage,
    maximum_speed: vehicle.maximum_speed,
    boot_space: vehicle.boot_space,
    drive_type: vehicle.drive_type,
    air_conditioning: vehicle.air_conditioning,
    color: vehicle.color,
    manufacturing_year: vehicle.manufacturing_year,
    price_per_hour: vehicle.price_per_hour,
    price_per_day: vehicle.price_per_day,
    price_per_week: vehicle.price_per_week,
    price_per_month: vehicle.price_per_month,
    security_deposit: vehicle.security_deposit,
    included_daily_km: vehicle.included_daily_km,
    extra_km_charge: vehicle.extra_km_charge,
    late_return_charge: vehicle.late_return_charge,
    tax_percentage: vehicle.tax_percentage,
    vehicle_location: vehicle.vehicle_location,
    pickup_location: vehicle.pickup_location,
    dropoff_location: vehicle.dropoff_location,
    operating_hours: vehicle.operating_hours,
    delivery_available: vehicle.delivery_available,
    minimum_booking_duration: vehicle.minimum_booking_duration,
    maximum_booking_duration: vehicle.maximum_booking_duration,
    insurance_status: vehicle.insurance_status,
    maintenance_status: vehicle.maintenance_status,
    rental_terms: vehicle.rental_terms || "",
    cancellation_policy: vehicle.cancellation_policy || "",
    additional_instructions: vehicle.additional_instructions || "",
    status: vehicle.status,
    featured: vehicle.featured === true || vehicle.featured === "Yes",
    popular: vehicle.popular === true || vehicle.popular === "Yes",
    booking_count: Number(vehicle.booking_count) || 0,
    rating: Number.isFinite(Number(vehicle.rating)) && vehicle.rating !== "" ? Number(vehicle.rating) : null,
    short_description: vehicle.short_description || "",
    description: vehicle.description || vehicle.short_description || "",
    features: Array.isArray(vehicle.features)
      ? vehicle.features.filter((feature) => typeof feature === "string")
      : [],
    available_from: vehicle.available_from,
    available_until: vehicle.available_until,
    discount_percentage: vehicle.discount_percentage,
    images,
  };
}

function createVehicleController(pool) {
  return {
    async publicList(request, response, next) {
      try {
        const [rows] = await pool.query(
          `SELECT vehicles.id, vehicles.data, vehicles.created_at,
             (SELECT COUNT(*) FROM bookings
              WHERE bookings.vehicle_id = vehicles.id AND bookings.status = 'confirmed') AS booking_count
           FROM vehicles ORDER BY vehicles.created_at DESC`,
        );
        const vehicles = rows
          .map((row) => ({ ...mapVehicle(row), booking_count: row.booking_count }))
          .filter((vehicle) => vehicle.publish_status === "Published" && vehicle.status === "Available")
          .map(mapPublicVehicle);
        return response.json(vehicles);
      } catch (error) {
        return next(error);
      }
    },

    async publicGet(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return response.status(400).json({ message: "Enter a valid vehicle ID." });
      }

      try {
        const [rows] = await pool.execute(
          "SELECT id, data FROM vehicles WHERE id = ?",
          [id],
        );
        if (!rows[0]) return response.status(404).json({ message: "Vehicle not found." });

        const vehicle = mapVehicle(rows[0]);
        if (vehicle.publish_status !== "Published" || vehicle.status !== "Available") {
          return response.status(404).json({ message: "This vehicle is not currently available." });
        }
        return response.json(mapPublicVehicle(vehicle));
      } catch (error) {
        return next(error);
      }
    },

    async list(request, response, next) {
      try {
        const [rows] = await pool.query(
          "SELECT id, user_id, data, created_at, updated_at, created_by, updated_by FROM vehicles ORDER BY created_at DESC",
        );
        return response.json(rows.map(mapVehicle));
      } catch (error) {
        return next(error);
      }
    },

    async get(request, response, next) {
      try {
        const [rows] = await pool.execute(
          "SELECT id, user_id, data, created_at, updated_at, created_by, updated_by FROM vehicles WHERE id = ?",
          [request.params.id],
        );
        if (!rows[0]) return response.status(404).json({ message: "Vehicle not found." });
        return response.json(mapVehicle(rows[0]));
      } catch (error) {
        return next(error);
      }
    },

    async create(request, response, next) {
      const { vehicle, error } = normalizeVehicle(request.body);
      if (error) return response.status(400).json({ message: error });
      const actorUserId = getAuditUserId(request);
      if (!actorUserId) return missingAuditUserIdResponse(response);

      try {
        vehicle.vehicle_code = await generateUserVehicleCode(pool, actorUserId);
        const [result] = await pool.execute(
          "INSERT INTO vehicles (registration_number, data, created_by, updated_by) VALUES (?, ?, ?, ?)",
          [vehicle.registration_number || null, JSON.stringify(vehicle), actorUserId, actorUserId],
        );
        const [rows] = await pool.execute(
          "SELECT id, user_id, data, created_at, updated_at, created_by, updated_by FROM vehicles WHERE id = ?",
          [result.insertId],
        );
        return response.status(201).json(mapVehicle(rows[0]));
      } catch (requestError) {
        if (requestError.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "A vehicle with this registration number already exists." });
        }
        return next(requestError);
      }
    },

    async createMany(request, response, next) {
      const actorUserId = getAuditUserId(request);
      if (!actorUserId) return missingAuditUserIdResponse(response);
      const vehicles = request.body?.vehicles;
      if (!Array.isArray(vehicles) || vehicles.length === 0 || vehicles.length > 100) {
        return response.status(400).json({ message: "Provide between 1 and 100 vehicles to import." });
      }

      const normalizedVehicles = [];
      for (const [index, value] of vehicles.entries()) {
        const { vehicle, error } = normalizeVehicle(value);
        if (error) {
          return response.status(400).json({
            message: `Vehicle ${index + 1}: ${error}`,
            index,
          });
        }
        normalizedVehicles.push(vehicle);
      }

      let connection;
      try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        for (const vehicle of normalizedVehicles) {
          vehicle.vehicle_code = await generateUserVehicleCode(connection, actorUserId);
          await connection.execute(
            "INSERT INTO vehicles (registration_number, data, created_by, updated_by) VALUES (?, ?, ?, ?)",
            [vehicle.registration_number || null, JSON.stringify(vehicle), actorUserId, actorUserId],
          );
        }
        await connection.commit();
        return response.status(201).json({ created: normalizedVehicles.length });
      } catch (error) {
        if (connection) {
          try {
            await connection.rollback();
          } catch (rollbackError) {
            return next(rollbackError);
          }
        }
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "One or more registration numbers already exist. No vehicles were imported." });
        }
        return next(error);
      } finally {
        if (connection) connection.release();
      }
    },

    async update(request, response, next) {
      const { vehicle, error } = normalizeVehicle(request.body);
      if (error) return response.status(400).json({ message: error });
      const actorUserId = getAuditUserId(request);
      if (!actorUserId) return missingAuditUserIdResponse(response);

      try {
        const [existingRows] = await pool.execute(
          "SELECT data FROM vehicles WHERE id = ?",
          [request.params.id],
        );
        if (!existingRows[0]) return response.status(404).json({ message: "Vehicle not found." });
        const existingData = typeof existingRows[0].data === "string"
          ? JSON.parse(existingRows[0].data)
          : existingRows[0].data;
        vehicle.vehicle_code = existingData.vehicle_code || undefined;
        const [result] = await pool.execute(
          `UPDATE vehicles
           SET registration_number = ?, data = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [vehicle.registration_number || null, JSON.stringify(vehicle), actorUserId, request.params.id],
        );
        const [rows] = await pool.execute(
          "SELECT id, user_id, data, created_at, updated_at, created_by, updated_by FROM vehicles WHERE id = ?",
          [request.params.id],
        );
        return response.json(mapVehicle(rows[0]));
      } catch (requestError) {
        if (requestError.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "A vehicle with this registration number already exists." });
        }
        return next(requestError);
      }
    },

    async remove(request, response, next) {
      try {
        const [result] = await pool.execute("DELETE FROM vehicles WHERE id = ?", [request.params.id]);
        if (result.affectedRows === 0) return response.status(404).json({ message: "Vehicle not found." });
        return response.status(204).end();
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = createVehicleController;
