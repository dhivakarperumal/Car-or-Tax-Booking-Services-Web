const mysql = require("mysql2/promise");
const { randomUUID } = require("node:crypto");
const { getDatabaseConfig } = require("../config/db");
const { initializeExpenseTables } = require("./expenseDb");

function createPool() {
  return mysql.createPool(getDatabaseConfig());
}

async function initializeVehiclesTable(pool) {
  const connection = await pool.getConnection();
  const lockName = "drivenow_vehicles_schema_migration";
  let lockAcquired = false;

  try {
    const [lockRows] = await connection.query("SELECT GET_LOCK(?, 60) AS acquired", [lockName]);
    if (Number(lockRows[0]?.acquired) !== 1) {
      throw new Error("Could not acquire the vehicle schema migration lock.");
    }
    lockAcquired = true;

    await connection.query(`
      CREATE TABLE IF NOT EXISTS vehicles (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE DEFAULT (UUID()),
        registration_number VARCHAR(32) NULL,
        data JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY vehicles_registration_number_unique (registration_number)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const [vehicleColumns] = await connection.execute(
      `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, EXTRA
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`,
    );
    const existingVehicleColumns = new Map(vehicleColumns.map((column) => [column.COLUMN_NAME, column]));

    if (!existingVehicleColumns.has("user_id")) {
      await connection.query("ALTER TABLE vehicles ADD COLUMN user_id CHAR(36) NULL AFTER id");
    }

    const [foreignKeys] = await connection.execute(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'
         AND COLUMN_NAME = 'user_id' AND REFERENCED_TABLE_NAME IS NOT NULL`,
    );
    for (const foreignKey of foreignKeys) {
      await connection.query(`ALTER TABLE vehicles DROP FOREIGN KEY ${connection.escapeId(foreignKey.CONSTRAINT_NAME)}`);
    }

    const [vehicleIndexes] = await connection.execute(
      `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`,
    );
    const userIndexes = [...new Set(
      vehicleIndexes
        .filter((index) => index.COLUMN_NAME === "user_id" && index.NON_UNIQUE === 1)
        .map((index) => index.INDEX_NAME),
    )];
    for (const indexName of userIndexes) {
      await connection.query(`ALTER TABLE vehicles DROP INDEX ${connection.escapeId(indexName)}`);
    }

    const [vehicleOwners] = await connection.query("SELECT id, user_id FROM vehicles");
    const ownerIds = vehicleOwners.map((vehicle) => vehicle.user_id);
    const ownerIdsAreValid = ownerIds.every(
      (userId) => typeof userId === "string"
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId),
    );
    const ownerIdsAreUnique = new Set(ownerIds).size === ownerIds.length;
    if (!ownerIdsAreValid || !ownerIdsAreUnique) {
      for (const vehicle of vehicleOwners) {
        await connection.execute(
          "UPDATE vehicles SET user_id = ? WHERE id = ?",
          [randomUUID(), vehicle.id],
        );
      }
    }
    const hasUniqueUserId = vehicleIndexes.some(
      (index) => index.COLUMN_NAME === "user_id"
        && index.SEQ_IN_INDEX === 1
        && index.NON_UNIQUE === 0,
    );
    const userIdColumn = existingVehicleColumns.get("user_id");
    if (!userIdColumn || userIdColumn.COLUMN_TYPE.toLowerCase() !== "char(36)"
      || userIdColumn.IS_NULLABLE === "YES"
      || !String(userIdColumn.COLUMN_DEFAULT || "").toLowerCase().includes("uuid()")
      || !hasUniqueUserId) {
      await connection.query("ALTER TABLE vehicles MODIFY COLUMN user_id CHAR(36) NOT NULL DEFAULT (UUID())");
    }

    const [updatedVehicleIndexes] = await connection.execute(
      `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`,
    );
    const userIdIsUnique = updatedVehicleIndexes.some(
      (index) => index.COLUMN_NAME === "user_id"
        && index.SEQ_IN_INDEX === 1
        && index.NON_UNIQUE === 0,
    );
    if (!userIdIsUnique) {
      await connection.query("ALTER TABLE vehicles ADD UNIQUE KEY vehicles_user_id_unique (user_id)");
    }

    const idColumn = existingVehicleColumns.get("id");
    if (idColumn?.COLUMN_TYPE.startsWith("char(")) {
      if (!existingVehicleColumns.has("numeric_id")) {
        await connection.query("ALTER TABLE vehicles ADD COLUMN numeric_id INT NULL");
      }

      const [legacyVehicles] = await connection.query(
        `SELECT id, JSON_UNQUOTE(JSON_EXTRACT(data, '$.display_order')) AS display_order
         FROM vehicles ORDER BY created_at, id`,
      );
      const requestedIds = legacyVehicles.map((vehicle) => Number(vehicle.display_order));
      const preserveDisplayOrderIds = requestedIds.every(
        (id) => Number.isSafeInteger(id) && id > 0,
      ) && new Set(requestedIds).size === requestedIds.length;

      for (const [index, vehicle] of legacyVehicles.entries()) {
        const numericId = preserveDisplayOrderIds ? requestedIds[index] : index + 1;
        await connection.execute(
          "UPDATE vehicles SET numeric_id = ? WHERE id = ?",
          [numericId, vehicle.id],
        );
      }

      const [numericIndexes] = await connection.execute(
        `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`,
      );
      const numericIdHasUniqueIndex = numericIndexes.some(
        (index) => index.COLUMN_NAME === "numeric_id" && index.NON_UNIQUE === 0,
      );
      if (!numericIdHasUniqueIndex) {
        await connection.query("ALTER TABLE vehicles ADD UNIQUE KEY vehicles_numeric_id_unique (numeric_id)");
      }
      await connection.query("ALTER TABLE vehicles MODIFY COLUMN numeric_id INT NOT NULL");
      await connection.query(`
        ALTER TABLE vehicles
        DROP PRIMARY KEY,
        DROP COLUMN id,
        CHANGE COLUMN numeric_id id INT NOT NULL AUTO_INCREMENT,
        ADD PRIMARY KEY (id)
      `);
      await connection.query("ALTER TABLE vehicles DROP INDEX vehicles_numeric_id_unique");
    } else if (idColumn?.COLUMN_TYPE.startsWith("bigint") && idColumn.EXTRA.includes("auto_increment")) {
      await connection.query("ALTER TABLE vehicles MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT");
    } else if (!idColumn?.COLUMN_TYPE.startsWith("int") || !idColumn.EXTRA.includes("auto_increment")) {
      throw new Error("The vehicles.id column must be an auto-increment integer.");
    }
  } finally {
    try {
      if (lockAcquired) await connection.query("SELECT RELEASE_LOCK(?)", [lockName]);
    } finally {
      connection.release();
    }
  }
}

async function initializeCategoriesTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      catId VARCHAR(32) NOT NULL,
      name VARCHAR(191) NOT NULL,
      description TEXT NULL,
      subcategory JSON NOT NULL,
      images JSON NOT NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'Active',
      user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY categories_cat_id_unique (catId),
      KEY categories_name_index (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function initializeBannersTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS banners (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(191) NOT NULL,
      subtitle VARCHAR(255) NOT NULL DEFAULT '',
      description TEXT NULL,
      image_url VARCHAR(2048) NOT NULL,
      mobile_image VARCHAR(2048) NULL,
      link_url VARCHAR(2048) NULL,
      type VARCHAR(16) NOT NULL DEFAULT 'hero',
      status VARCHAR(16) NOT NULL DEFAULT 'Active',
      display_order INT NOT NULL DEFAULT 0,
      user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY banners_status_order_index (status, display_order, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'banners'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["subtitle", "ALTER TABLE banners ADD COLUMN subtitle VARCHAR(255) NOT NULL DEFAULT '' AFTER title"],
    ["mobile_image", "ALTER TABLE banners ADD COLUMN mobile_image VARCHAR(2048) NULL AFTER image_url"],
    ["type", "ALTER TABLE banners ADD COLUMN type VARCHAR(16) NOT NULL DEFAULT 'hero' AFTER link_url"],
    ["user_id", "ALTER TABLE banners ADD COLUMN user_id VARCHAR(255) NULL AFTER display_order"],
  ];
  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) await pool.query(statement);
  }
}

async function initializeVideosTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS videos (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(191) NOT NULL,
      video_id VARCHAR(2048) NOT NULL,
      thumbnail VARCHAR(2048) NULL,
      type VARCHAR(16) NOT NULL DEFAULT 'youtube',
      active TINYINT(1) NOT NULL DEFAULT 1,
      user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY videos_active_created_index (active, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function initializeBookingsTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      booking_id VARCHAR(48) NOT NULL UNIQUE,
      vehicle_id INT NOT NULL,
      customer_user_id VARCHAR(255) NULL,
      access_token_hash CHAR(64) NULL,
      pickup_at DATETIME NOT NULL,
      return_at DATETIME NOT NULL,
      status ENUM('confirmed', 'cancelled') NOT NULL DEFAULT 'confirmed',
      data JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY bookings_vehicle_dates_index (vehicle_id, pickup_at, return_at, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings'`,
  );
  if (!columns.some((column) => column.COLUMN_NAME === "access_token_hash")) {
    await pool.query("ALTER TABLE bookings ADD COLUMN access_token_hash CHAR(64) NULL AFTER vehicle_id");
  }
  if (!columns.some((column) => column.COLUMN_NAME === "customer_user_id")) {
    await pool.query("ALTER TABLE bookings ADD COLUMN customer_user_id VARCHAR(255) NULL AFTER vehicle_id");
  }
  const [bookingIndexes] = await pool.execute(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings'
       AND INDEX_NAME = 'bookings_customer_completed_index'`,
  );
  if (!bookingIndexes.length) {
    await pool.query(
      "CREATE INDEX bookings_customer_completed_index ON bookings (customer_user_id, status, return_at)",
    );
  }
}

async function initializeReviewsTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      booking_id VARCHAR(48) NULL,
      user_id VARCHAR(255) NULL,
      customer_name VARCHAR(120) NULL,
      customer_email VARCHAR(191) NULL,
      customer_location VARCHAR(120) NULL,
      vehicle_name VARCHAR(191) NULL,
      rating TINYINT UNSIGNED NOT NULL,
      title VARCHAR(120) NOT NULL,
      content TEXT NOT NULL,
      status ENUM('Pending', 'Published', 'Flagged') NOT NULL DEFAULT 'Pending',
      admin_reply TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY reviews_booking_id_unique (booking_id),
      KEY reviews_status_created_index (status, created_at, id),
      KEY reviews_user_created_index (user_id, created_at, id),
      CONSTRAINT reviews_booking_id_foreign
        FOREIGN KEY (booking_id) REFERENCES bookings (booking_id) ON DELETE CASCADE,
      CONSTRAINT reviews_user_id_foreign
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
      CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME, IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reviews'`,
  );
  const existing = new Map(columns.map((c) => [c.COLUMN_NAME, c]));

  if (existing.get("booking_id")?.IS_NULLABLE === "NO") {
    await pool.query("ALTER TABLE reviews MODIFY COLUMN booking_id VARCHAR(48) NULL");
  }
  if (existing.get("user_id")?.IS_NULLABLE === "NO") {
    await pool.query("ALTER TABLE reviews MODIFY COLUMN user_id VARCHAR(255) NULL");
  }
  const extraColumns = [
    ["customer_name", "ALTER TABLE reviews ADD COLUMN customer_name VARCHAR(120) NULL AFTER user_id"],
    ["customer_email", "ALTER TABLE reviews ADD COLUMN customer_email VARCHAR(191) NULL AFTER customer_name"],
    ["customer_location", "ALTER TABLE reviews ADD COLUMN customer_location VARCHAR(120) NULL AFTER customer_email"],
    ["vehicle_name", "ALTER TABLE reviews ADD COLUMN vehicle_name VARCHAR(191) NULL AFTER customer_location"],
  ];
  for (const [col, sql] of extraColumns) {
    if (!existing.has(col)) await pool.query(sql);
  }
}

async function initializeContactMessagesTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(32) NULL,
      topic VARCHAR(64) NOT NULL DEFAULT 'General Inquiry',
      booking_id VARCHAR(64) NULL,
      subject VARCHAR(191) NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY contact_messages_created_index (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function initializeDatabase(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL UNIQUE,
      username VARCHAR(120) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(32) NULL,
      profile_image VARCHAR(255) NULL,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'customer',
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY users_email_unique (email),
      UNIQUE KEY users_phone_unique (phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["status", "ALTER TABLE users ADD COLUMN status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'"],
    ["created_at", "ALTER TABLE users ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE users ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["profile_image", "ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) NULL"],
  ];

  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }

  const [phoneColumns] = await pool.execute(
    `SELECT IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'phone'`,
  );
  if (phoneColumns[0]?.IS_NULLABLE === "NO") {
    await pool.query("ALTER TABLE users MODIFY COLUMN phone VARCHAR(32) NULL");
  }

  if (!existingColumns.has("id")) {
    await pool.query(`
      ALTER TABLE users
      DROP PRIMARY KEY,
      ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST
    `);
  }

  const [userIdColumns] = await pool.execute(
    `SELECT COLUMN_TYPE, EXTRA
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'user_id'`,
  );
  const userIdColumn = userIdColumns[0];

  if (userIdColumn.COLUMN_TYPE.toLowerCase() !== "varchar(255)" || userIdColumn.EXTRA.includes("auto_increment")) {
    await pool.query("ALTER TABLE users MODIFY COLUMN user_id VARCHAR(255) NOT NULL");
  }

  await pool.query(`
    UPDATE users
    SET user_id = UUID()
    WHERE user_id NOT REGEXP '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  `);

  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
  );
  const userIdHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME === "user_id" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );

  if (!userIdHasUniqueIndex) {
    await pool.query("ALTER TABLE users ADD UNIQUE KEY users_user_id_unique (user_id)");
  }

  await initializeVehiclesTable(pool);
  await initializeCategoriesTable(pool);
  await initializeBannersTable(pool);
  await initializeVideosTable(pool);
  await initializeBookingsTable(pool);
  await initializeReviewsTable(pool);
  await initializeContactMessagesTable(pool);
  await initializeDriversTable(pool);
  await initializeStoreTables(pool);
  await initializeExpenseTables(pool);
}

async function initializeStoreTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cart_items (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      product_id INT NOT NULL,
      variant_color VARCHAR(120) NULL,
      variant_size VARCHAR(120) NULL,
      image VARCHAR(2048) NULL,
      email VARCHAR(191) NULL,
      price DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      quantity INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY cart_user_product_variant_unique (user_id, product_id, variant_color, variant_size),
      KEY cart_user_index (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      product_id INT NOT NULL,
      variant_color VARCHAR(120) NULL,
      variant_size VARCHAR(120) NULL,
      image VARCHAR(2048) NULL,
      email VARCHAR(191) NULL,
      price DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY wishlist_user_product_variant_unique (user_id, product_id, variant_color, variant_size),
      KEY wishlist_user_index (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function initializeDriversTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS drivers (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      driver_code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(120) NOT NULL,
      designation VARCHAR(120) NOT NULL DEFAULT 'Professional Chauffeur',
      experience_years INT NOT NULL DEFAULT 1,
      rating DECIMAL(2,1) NOT NULL DEFAULT 4.8,
      reviews_count INT NOT NULL DEFAULT 0,
      completed_trips INT NOT NULL DEFAULT 0,
      languages JSON NOT NULL,
      vehicle_expertise JSON NOT NULL,
      license_number VARCHAR(64) NULL,
      license_verified TINYINT(1) NOT NULL DEFAULT 1,
      license_badge VARCHAR(120) NOT NULL DEFAULT 'Verified Commercial Licence',
      availability ENUM('Available', 'On Trip', 'Off Duty', 'Busy', 'On Leave') NOT NULL DEFAULT 'Available',
      verification_status ENUM('Pending', 'Verified', 'Rejected') NOT NULL DEFAULT 'Verified',
      city VARCHAR(120) NOT NULL DEFAULT 'Chennai & South India',
      phone VARCHAR(32) NULL,
      portrait VARCHAR(2048) NULL,
      bio TEXT NULL,
      profile_data JSON NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'drivers'`,
  );
  const existingColumns = new Map(columns.map((column) => [column.COLUMN_NAME, column.COLUMN_TYPE]));

  if (!existingColumns.has("verification_status")) {
    await pool.query(
      "ALTER TABLE drivers ADD COLUMN verification_status ENUM('Pending', 'Verified', 'Rejected') NOT NULL DEFAULT 'Verified' AFTER availability",
    );
  }
  if (!existingColumns.has("profile_data")) {
    await pool.query("ALTER TABLE drivers ADD COLUMN profile_data JSON NULL AFTER bio");
  }
  const availabilityType = String(existingColumns.get("availability") || "").toLowerCase();
  if (!availabilityType.includes("busy") || !availabilityType.includes("on leave")) {
    await pool.query(
      "ALTER TABLE drivers MODIFY COLUMN availability ENUM('Available', 'On Trip', 'Off Duty', 'Busy', 'On Leave') NOT NULL DEFAULT 'Available'",
    );
  }
}

module.exports = { createPool, initializeDatabase };
