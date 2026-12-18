const mysql = require("mysql2/promise");
const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { getDatabaseConfig } = require("../config/db");
const { getAuditUserId } = require("./auditContext");
const { initializeExpenseTables } = require("./expenseDb");
const { initializeFundTables } = require("./fundDb");
const { initializeSettingsFeatureTables } = require("./settingsDb");
const {
  getDefaultCodeSettings,
  getDefaultSuperAdminCodeSettings,
  getMigratedCodeSettings,
  normalizeSuperAdminCodeSettings,
} = require("./codeSettings");
const { generateSuperAdminRecordCode, SUPERADMIN_SEQUENCE_TYPES } = require("./recordCodes");

const lastAuditUserByConnection = new WeakMap();

function withAuditContext(connection) {
  const rawQuery = connection.query.bind(connection);
  const rawExecute = connection.execute.bind(connection);
  const applyAuditUserId = async () => {
    const userId = getAuditUserId();
    if (lastAuditUserByConnection.has(connection) && lastAuditUserByConnection.get(connection) === userId) {
      return;
    }
    await rawQuery("SET @app_audit_user_id = ?", [userId]);
    lastAuditUserByConnection.set(connection, userId);
  };

  return new Proxy(connection, {
    get(target, property) {
      if (property === "query") {
        return async (...args) => {
          await applyAuditUserId();
          return rawQuery(...args);
        };
      }
      if (property === "execute") {
        return async (...args) => {
          await applyAuditUserId();
          return rawExecute(...args);
        };
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

function createPool() {
  const pool = mysql.createPool(getDatabaseConfig());
  const rawGetConnection = pool.getConnection.bind(pool);
  const acquireConnection = async () => withAuditContext(await rawGetConnection());

  pool.getConnection = acquireConnection;
  pool.query = async (...args) => {
    const connection = await acquireConnection();
    try {
      return await connection.query(...args);
    } finally {
      connection.release();
    }
  };
  pool.execute = async (...args) => {
    const connection = await acquireConnection();
    try {
      return await connection.execute(...args);
    } finally {
      connection.release();
    }
  };
  return pool;
}

async function initializeAuditColumns(pool) {
  const connection = await pool.getConnection();
  const lockName = "drivenow_audit_schema_migration";
  let lockAcquired = false;

  try {
    const [lockRows] = await connection.query("SELECT GET_LOCK(?, 60) AS acquired", [lockName]);
    if (Number(lockRows[0]?.acquired) !== 1) {
      throw new Error("Could not acquire the audit schema migration lock.");
    }
    lockAcquired = true;

    const [tables] = await connection.execute(
      `SELECT TABLE_NAME
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
    );
    for (const { TABLE_NAME: tableName } of tables) {
      const tableIdentifier = connection.escapeId(tableName);
      const [columns] = await connection.execute(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [tableName],
      );
      const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
      const migrations = [
        ["created_at", "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
        ["updated_at", "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
        ["created_by", "VARCHAR(255) NULL"],
        ["updated_by", "VARCHAR(255) NULL"],
      ];
      for (const [column, definition] of migrations) {
        if (!existingColumns.has(column)) {
          await connection.query(
            `ALTER TABLE ${tableIdentifier} ADD COLUMN ${connection.escapeId(column)} ${definition}`,
          );
        }
      }

      const insertTriggerName = `audit_${tableName}_before_insert`;
      const updateTriggerName = `audit_${tableName}_before_update`;
      const [triggers] = await connection.execute(
        `SELECT TRIGGER_NAME
         FROM INFORMATION_SCHEMA.TRIGGERS
         WHERE TRIGGER_SCHEMA = DATABASE() AND TRIGGER_NAME IN (?, ?)`,
        [insertTriggerName, updateTriggerName],
      );
      const existingTriggers = new Set(triggers.map((trigger) => trigger.TRIGGER_NAME));

      if (!existingTriggers.has(insertTriggerName)) {
        await connection.query(`
          CREATE TRIGGER ${connection.escapeId(insertTriggerName)}
          BEFORE INSERT ON ${tableIdentifier}
          FOR EACH ROW
          BEGIN
            IF NEW.created_at IS NULL THEN
              SET NEW.created_at = CURRENT_TIMESTAMP;
            END IF;
            IF NEW.updated_at IS NULL THEN
              SET NEW.updated_at = CURRENT_TIMESTAMP;
            END IF;
            IF @app_audit_user_id IS NOT NULL AND @app_audit_user_id <> '' THEN
              SET NEW.created_by = @app_audit_user_id;
              SET NEW.updated_by = @app_audit_user_id;
            END IF;
          END
        `);
      }

      if (!existingTriggers.has(updateTriggerName)) {
        await connection.query(`
          CREATE TRIGGER ${connection.escapeId(updateTriggerName)}
          BEFORE UPDATE ON ${tableIdentifier}
          FOR EACH ROW
          BEGIN
            SET NEW.updated_at = CURRENT_TIMESTAMP;
            IF @app_audit_user_id IS NOT NULL AND @app_audit_user_id <> '' THEN
              SET NEW.updated_by = @app_audit_user_id;
            END IF;
          END
        `);
      }
    }
  } finally {
    try {
      if (lockAcquired) await connection.query("SELECT RELEASE_LOCK(?)", [lockName]);
    } finally {
      connection.release();
    }
  }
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
        created_by VARCHAR(255) NULL,
        updated_by VARCHAR(255) NULL,
        UNIQUE KEY vehicles_registration_number_unique (registration_number)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const [vehicleColumns] = await connection.execute(
      `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, EXTRA
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`,
    );
    const existingVehicleColumns = new Map(vehicleColumns.map((column) => [column.COLUMN_NAME, column]));
    const auditMigrations = [
      ["created_at", "ALTER TABLE vehicles ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
      ["updated_at", "ALTER TABLE vehicles ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
      ["created_by", "ALTER TABLE vehicles ADD COLUMN created_by VARCHAR(255) NULL"],
      ["updated_by", "ALTER TABLE vehicles ADD COLUMN updated_by VARCHAR(255) NULL"],
    ];
    for (const [column, statement] of auditMigrations) {
      if (!existingVehicleColumns.has(column)) {
        await connection.query(statement);
      }
    }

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
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      UNIQUE KEY categories_cat_id_unique (catId),
      KEY categories_name_index (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'categories'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["created_at", "ALTER TABLE categories ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE categories ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["created_by", "ALTER TABLE categories ADD COLUMN created_by VARCHAR(255) NULL"],
    ["updated_by", "ALTER TABLE categories ADD COLUMN updated_by VARCHAR(255) NULL"],
  ];
  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }
}

async function initializeBannersTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS banners (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      BannerId VARCHAR(32) NULL UNIQUE,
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
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      KEY banners_status_order_index (status, display_order, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'banners'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["BannerId", "ALTER TABLE banners ADD COLUMN BannerId VARCHAR(32) NULL AFTER id"],
    ["subtitle", "ALTER TABLE banners ADD COLUMN subtitle VARCHAR(255) NOT NULL DEFAULT '' AFTER title"],
    ["mobile_image", "ALTER TABLE banners ADD COLUMN mobile_image VARCHAR(2048) NULL AFTER image_url"],
    ["type", "ALTER TABLE banners ADD COLUMN type VARCHAR(16) NOT NULL DEFAULT 'hero' AFTER link_url"],
    ["user_id", "ALTER TABLE banners ADD COLUMN user_id VARCHAR(255) NULL AFTER display_order"],
    ["created_at", "ALTER TABLE banners ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE banners ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["created_by", "ALTER TABLE banners ADD COLUMN created_by VARCHAR(255) NULL"],
    ["updated_by", "ALTER TABLE banners ADD COLUMN updated_by VARCHAR(255) NULL"],
  ];
  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) await pool.query(statement);
  }

  await pool.query(
    "UPDATE banners SET BannerId = CONCAT('BAR', LPAD(id, 3, '0')) WHERE BannerId IS NULL OR BannerId = ''",
  );

  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'banners'`,
  );
  const bannerIdHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME.toLowerCase() === "bannerid" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );
  if (!bannerIdHasUniqueIndex) {
    await pool.query("ALTER TABLE banners ADD UNIQUE KEY banners_banner_id_unique (BannerId)");
  }
}

async function initializeVideosTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS videos (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      VideoId VARCHAR(32) NULL UNIQUE,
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
  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'videos'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  if (!existingColumns.has("VideoId")) {
    await pool.query("ALTER TABLE videos ADD COLUMN VideoId VARCHAR(32) NULL AFTER id");
  }
  await pool.query(
    "UPDATE videos SET VideoId = CONCAT('VID', LPAD(id, 3, '0')) WHERE VideoId IS NULL OR VideoId = ''",
  );
  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'videos'`,
  );
  const videoIdHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME.toLowerCase() === "videoid" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );
  if (!videoIdHasUniqueIndex) {
    await pool.query("ALTER TABLE videos ADD UNIQUE KEY videos_video_id_unique (VideoId)");
  }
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
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL,
      KEY bookings_vehicle_dates_index (vehicle_id, pickup_at, return_at, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const auditMigrations = [
    ["created_at", "ALTER TABLE bookings ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE bookings ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["created_by", "ALTER TABLE bookings ADD COLUMN created_by VARCHAR(255) NULL"],
    ["updated_by", "ALTER TABLE bookings ADD COLUMN updated_by VARCHAR(255) NULL"],
  ];
  for (const [column, statement] of auditMigrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }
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
      ReviewId VARCHAR(32) NULL UNIQUE,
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
    ["ReviewId", "ALTER TABLE reviews ADD COLUMN ReviewId VARCHAR(32) NULL AFTER id"],
    ["customer_name", "ALTER TABLE reviews ADD COLUMN customer_name VARCHAR(120) NULL AFTER user_id"],
    ["customer_email", "ALTER TABLE reviews ADD COLUMN customer_email VARCHAR(191) NULL AFTER customer_name"],
    ["customer_location", "ALTER TABLE reviews ADD COLUMN customer_location VARCHAR(120) NULL AFTER customer_email"],
    ["vehicle_name", "ALTER TABLE reviews ADD COLUMN vehicle_name VARCHAR(191) NULL AFTER customer_location"],
  ];
  for (const [col, sql] of extraColumns) {
    if (!existing.has(col)) await pool.query(sql);
  }

  await pool.query(
    "UPDATE reviews SET ReviewId = CONCAT('REV', LPAD(id, 3, '0')) WHERE ReviewId IS NULL OR ReviewId = ''",
  );
  const [indexes] = await pool.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reviews'`,
  );
  const reviewIdHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME.toLowerCase() === "reviewid" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );
  if (!reviewIdHasUniqueIndex) {
    await pool.query("ALTER TABLE reviews ADD UNIQUE KEY reviews_review_id_unique (ReviewId)");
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

async function initializeCodeSettingsTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS code_settings_user (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      settings JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY code_settings_user_id_unique (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS code_settings (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      settings JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_by VARCHAR(255) NULL,
      updated_by VARCHAR(255) NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'code_settings'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["created_at", "ALTER TABLE code_settings ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE code_settings ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["created_by", "ALTER TABLE code_settings ADD COLUMN created_by VARCHAR(255) NULL"],
    ["updated_by", "ALTER TABLE code_settings ADD COLUMN updated_by VARCHAR(255) NULL"],
  ];
  for (const [column, statement] of migrations) {
    if (!existingColumns.has(column)) {
      await pool.query(statement);
    }
  }

  const [settingsRows] = await pool.query("SELECT settings FROM code_settings WHERE id = 1");
  let activeSettings;
  if (!settingsRows[0]) {
    activeSettings = getDefaultCodeSettings();
    await pool.execute(
      "INSERT INTO code_settings (id, settings) VALUES (1, ?)",
      [JSON.stringify(activeSettings)],
    );
  } else {
    const stored = typeof settingsRows[0].settings === "string"
      ? JSON.parse(settingsRows[0].settings)
      : settingsRows[0].settings;
    const { settings, error } = getMigratedCodeSettings(stored);
    if (error) throw new Error(`Could not migrate code settings: ${error}`);
    activeSettings = settings;
    if (JSON.stringify(settings) !== JSON.stringify(stored)) {
      await pool.execute("UPDATE code_settings SET settings = ? WHERE id = 1", [JSON.stringify(settings)]);
    }
  }

  const [superAdminSettingsRows] = await pool.query("SELECT settings FROM code_settings WHERE id = 2");
  if (!superAdminSettingsRows[0]) {
    await pool.execute(
      "INSERT INTO code_settings (id, settings) VALUES (2, ?)",
      [JSON.stringify(getDefaultSuperAdminCodeSettings())],
    );
  } else {
    const stored = typeof superAdminSettingsRows[0].settings === "string"
      ? JSON.parse(superAdminSettingsRows[0].settings)
      : superAdminSettingsRows[0].settings;
    const { settings, error } = normalizeSuperAdminCodeSettings(stored);
    if (error) throw new Error(`Could not migrate Super Admin code settings: ${error}`);
    if (JSON.stringify(settings) !== JSON.stringify(stored)) {
      await pool.execute("UPDATE code_settings SET settings = ? WHERE id = 2", [JSON.stringify(settings)]);
    }
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS code_sequences (
      code_type VARCHAR(24) NOT NULL PRIMARY KEY,
      last_value BIGINT UNSIGNED NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS generated_codes (
      code_type VARCHAR(24) NOT NULL,
      code_value VARCHAR(48) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (code_type, code_value)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const existingCodes = [
    ["category", "SELECT catId AS code_value FROM categories WHERE catId IS NOT NULL AND catId != ''"],
    ["driver", "SELECT driver_code AS code_value FROM drivers WHERE driver_code IS NOT NULL AND driver_code != ''"],
    ["expense", "SELECT expense_code AS code_value FROM expenses WHERE expense_code IS NOT NULL AND expense_code != ''"],
    ["customer", "SELECT customer_code AS code_value FROM users WHERE customer_code IS NOT NULL AND customer_code != ''"],
    ["vehicle", "SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.vehicle_code')) AS code_value FROM vehicles WHERE JSON_EXTRACT(data, '$.vehicle_code') IS NOT NULL AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.vehicle_code')) NOT IN ('', 'null')"],
    ["booking", "SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.bookingCode')) AS code_value FROM bookings WHERE JSON_EXTRACT(data, '$.bookingCode') IS NOT NULL AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.bookingCode')) NOT IN ('', 'null')"],
    ["banner", "SELECT BannerId AS code_value FROM banners WHERE BannerId IS NOT NULL AND BannerId != ''"],
    ["video", "SELECT VideoId AS code_value FROM videos WHERE VideoId IS NOT NULL AND VideoId != ''"],
    ["review", "SELECT ReviewId AS code_value FROM reviews WHERE ReviewId IS NOT NULL AND ReviewId != ''"],
  ];
  for (const [codeType, select] of existingCodes) {
    const [rows] = await pool.query(select);
    await pool.execute(
      `INSERT IGNORE INTO generated_codes (code_type, code_value)
       SELECT ?, code_value FROM (${select}) AS existing_codes`,
      [codeType],
    );
    const codeSettings = activeSettings.codes[codeType];
    const codePrefix = `${activeSettings.shopPrefix}${activeSettings.separator}${codeSettings.prefix}${activeSettings.separator}`;
    const suffixPattern = new RegExp(`^\\d{${codeSettings.digits}}$`);
    const highestExistingSequence = rows.reduce((highest, row) => {
      const codeValue = String(row.code_value);
      const suffix = codeValue.startsWith(codePrefix) ? codeValue.slice(codePrefix.length) : "";
      return suffixPattern.test(suffix) ? Math.max(highest, Number(suffix)) : highest;
    }, 0);
    await pool.execute(
      `INSERT INTO code_sequences (code_type, last_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE last_value = GREATEST(last_value, VALUES(last_value))`,
      [codeType, highestExistingSequence],
    );
  }
}

async function initializeDatabase(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL UNIQUE,
      shop_uuid CHAR(36) NULL,
      customer_code VARCHAR(32) NULL,
      username VARCHAR(120) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(32) NULL,
      address TEXT NULL,
      profile_image VARCHAR(255) NULL,
      notification_preferences JSON NULL,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'customer',
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY users_email_unique (email),
      UNIQUE KEY users_phone_unique (phone),
      UNIQUE KEY users_customer_code_unique (customer_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`,
  );
  const existingColumns = new Set(columns.map((column) => column.COLUMN_NAME));
  const migrations = [
    ["shop_uuid", "ALTER TABLE users ADD COLUMN shop_uuid CHAR(36) NULL AFTER user_id"],
    ["status", "ALTER TABLE users ADD COLUMN status ENUM('active', 'inactive') NOT NULL DEFAULT 'active'"],
    ["created_at", "ALTER TABLE users ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "ALTER TABLE users ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
    ["address", "ALTER TABLE users ADD COLUMN address TEXT NULL"],
    ["profile_image", "ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) NULL"],
    ["notification_preferences", "ALTER TABLE users ADD COLUMN notification_preferences JSON NULL"],
    ["customer_code", "ALTER TABLE users ADD COLUMN customer_code VARCHAR(32) NULL"],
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
  const customerCodeHasUniqueIndex = indexes.some(
    (index) => index.COLUMN_NAME === "customer_code" && index.SEQ_IN_INDEX === 1 && index.NON_UNIQUE === 0,
  );

  if (!userIdHasUniqueIndex) {
    await pool.query("ALTER TABLE users ADD UNIQUE KEY users_user_id_unique (user_id)");
  }
  if (!customerCodeHasUniqueIndex) {
    await pool.query("ALTER TABLE users ADD UNIQUE KEY users_customer_code_unique (customer_code)");
  }

  const superadminEmail = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const superadminPassword = process.env.SUPERADMIN_PASSWORD;
  if (superadminEmail && superadminPassword) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(superadminEmail) || superadminPassword.length < 8 || superadminPassword.length > 72) {
      throw new Error("SUPERADMIN_EMAIL must be valid and SUPERADMIN_PASSWORD must be 8 to 72 characters.");
    }

    const superadminPasswordHash = await bcrypt.hash(superadminPassword, 12);
    await pool.execute(
      `INSERT INTO users (user_id, username, email, phone, password_hash, role, status)
       VALUES (?, 'Super Admin', ?, NULL, ?, 'superadmin', 'active')
       ON DUPLICATE KEY UPDATE
         username = VALUES(username),
         password_hash = VALUES(password_hash),
         role = VALUES(role),
         status = VALUES(status)`,
      [randomUUID(), superadminEmail, superadminPasswordHash],
    );
    console.log(`Superadmin account provisioned for ${superadminEmail}.`);
  } else {
    console.warn("Superadmin account not provisioned: set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD.");
  }

  await initializeVehiclesTable(pool);
  await initializeCategoriesTable(pool);
  await initializeBannersTable(pool);
  await initializeVideosTable(pool);
  await initializeBookingsTable(pool);
  await initializeReviewsTable(pool);
  await initializeContactMessagesTable(pool);
  await initializeDriversTable(pool);
  await initializeExpenseTables(pool);
  await initializeFundTables(pool);
  await initializeSettingsFeatureTables(pool);
  await initializeCodeSettingsTable(pool);
  await initializeSubscriptionPlansTable(pool);
  await initializeGoldShopTables(pool);
  await initializeSuperAdminRecordCodes(pool);
  await initializeAuditColumns(pool);
}

async function initializeSubscriptionPlansTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS subscription_plans (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      plan_code VARCHAR(50) NOT NULL UNIQUE,
      plan_name VARCHAR(80) NOT NULL,
      description TEXT NULL,
      plan_type ENUM('live', 'trial', 'lifetime') NOT NULL,
      trial_days INT NULL,
      trial_amount DECIMAL(12,2) NULL,
      monthly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      quarterly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      half_yearly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      yearly_price DECIMAL(12,2) NOT NULL DEFAULT 0,
      lifetime_price DECIMAL(12,2) NULL,
      duration_days INT NULL,
      days_price DECIMAL(12,2) NULL,
      free_trial_days INT NOT NULL DEFAULT 0,
      max_branches INT NULL,
      max_staff INT NULL,
      max_users INT NULL,
      max_products INT NULL,
      max_monthly_invoices INT NULL,
      grace_period_days INT NOT NULL DEFAULT 0,
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      is_featured TINYINT(1) NOT NULL DEFAULT 0,
      display_order INT NOT NULL DEFAULT 0,
      features JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY subscription_plans_status_order_index (status, display_order, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

async function initializeGoldShopTables(pool) {
  const tableRenames = [
    ["gold_shops", "car_shops"],
    ["gold_shop_subscriptions", "car_shop_subscriptions"],
    ["gold_shop_payments", "car_shop_payments"],
    ["gold_shop_documents", "car_shop_documents"],
    ["gold_shop_activity", "car_shop_activity"],
  ];
  const tableNames = tableRenames.flat();
  const placeholders = tableNames.map(() => "?").join(", ");
  const [existingTables] = await pool.execute(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
    tableNames,
  );
  const existingTableNames = new Set(existingTables.map((table) => table.TABLE_NAME));
  const conflicts = tableRenames.filter(
    ([oldName, newName]) => existingTableNames.has(oldName) && existingTableNames.has(newName),
  );
  if (conflicts.length > 0) {
    throw new Error(
      `Cannot rename legacy gold tables because both old and new tables exist: ${conflicts.map(([oldName]) => oldName).join(", ")}`,
    );
  }
  const tablesToRename = tableRenames.filter(
    ([oldName, newName]) => existingTableNames.has(oldName) && !existingTableNames.has(newName),
  );
  if (tablesToRename.length > 0) {
    await pool.query(
      `RENAME TABLE ${tablesToRename.map(([oldName, newName]) => `\`${oldName}\` TO \`${newName}\``).join(", ")}`,
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_shops (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      shop_uuid CHAR(36) NOT NULL UNIQUE,
      shop_code VARCHAR(32) NOT NULL UNIQUE,
      shop_name VARCHAR(150) NOT NULL,
      owner_name VARCHAR(150) NOT NULL,
      mobile CHAR(10) NOT NULL UNIQUE,
      email VARCHAR(191) NOT NULL UNIQUE,
      aadhaar_number TEXT NOT NULL,
      gst_number VARCHAR(15) NULL,
      address TEXT NOT NULL,
      city VARCHAR(120) NOT NULL,
      district VARCHAR(120) NOT NULL,
      state VARCHAR(120) NOT NULL,
      pincode CHAR(6) NOT NULL,
      max_branches INT NOT NULL DEFAULT 1,
      max_staff INT NOT NULL DEFAULT 1,
      notes TEXT NULL,
      status ENUM('pending', 'active', 'inactive', 'suspended', 'rejected') NOT NULL DEFAULT 'pending',
      approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
      owner_username VARCHAR(150) NOT NULL,
      owner_user_id BIGINT UNSIGNED NULL,
      pending_password_hash VARCHAR(255) NULL,
      profile_photo_url VARCHAR(2048) NULL,
      current_subscription_id BIGINT UNSIGNED NULL,
      created_by_user_id VARCHAR(255) NULL,
      updated_by_user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      archived_at TIMESTAMP NULL,
      KEY car_shops_status_created_index (status, created_at),
      KEY car_shops_subscription_index (current_subscription_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_shop_subscriptions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      shop_id BIGINT UNSIGNED NOT NULL,
      plan_id INT NOT NULL,
      plan_name VARCHAR(80) NOT NULL,
      duration ENUM('monthly', 'quarterly', 'half_yearly', 'yearly', 'days', 'lifetime') NOT NULL,
      duration_days INT NULL,
      amount DECIMAL(12,2) NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NULL,
      is_lifetime TINYINT(1) NOT NULL DEFAULT 0,
      subscription_status ENUM('pending', 'active', 'expired', 'cancelled') NOT NULL DEFAULT 'pending',
      payment_status ENUM('pending', 'paid', 'unpaid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
      created_by_user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY car_shop_subscriptions_shop_index (shop_id, created_at),
      KEY car_shop_subscriptions_plan_index (plan_id),
      CONSTRAINT car_shop_subscriptions_shop_fk FOREIGN KEY (shop_id) REFERENCES car_shops(id) ON DELETE CASCADE,
      CONSTRAINT car_shop_subscriptions_plan_fk FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_shop_payments (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      payment_code VARCHAR(48) NOT NULL,
      shop_id BIGINT UNSIGNED NOT NULL,
      subscription_id BIGINT UNSIGNED NOT NULL UNIQUE,
      amount DECIMAL(12,2) NOT NULL,
      transaction_id VARCHAR(191) NULL,
      razorpay_order_id VARCHAR(191) NULL,
      razorpay_payment_id VARCHAR(191) NULL,
      razorpay_signature VARCHAR(255) NULL,
      payment_method ENUM('cash', 'upi', 'razorpay') NULL,
      payment_status ENUM('pending', 'unpaid', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
      verification_remarks VARCHAR(1000) NULL,
      verified_by_user_id VARCHAR(255) NULL,
      payment_date TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY car_shop_payments_payment_code_unique (payment_code),
      KEY car_shop_payments_shop_index (shop_id, created_at),
      CONSTRAINT car_shop_payments_shop_fk FOREIGN KEY (shop_id) REFERENCES car_shops(id) ON DELETE CASCADE,
      CONSTRAINT car_shop_payments_subscription_fk FOREIGN KEY (subscription_id) REFERENCES car_shop_subscriptions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_shop_documents (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      shop_id BIGINT UNSIGNED NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      stored_name VARCHAR(80) NOT NULL UNIQUE,
      mime_type VARCHAR(100) NOT NULL,
      file_size INT UNSIGNED NOT NULL,
      document_type VARCHAR(80) NOT NULL DEFAULT 'profile_photo',
      uploaded_by_user_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY car_shop_documents_shop_index (shop_id, created_at),
      CONSTRAINT car_shop_documents_shop_fk FOREIGN KEY (shop_id) REFERENCES car_shops(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_shop_activity (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      shop_id BIGINT UNSIGNED NOT NULL,
      action VARCHAR(80) NOT NULL,
      actor_user_id VARCHAR(255) NULL,
      actor_name VARCHAR(150) NOT NULL DEFAULT 'Super Admin',
      details JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY car_shop_activity_shop_index (shop_id, created_at),
      CONSTRAINT car_shop_activity_shop_fk FOREIGN KEY (shop_id) REFERENCES car_shops(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await pool.query(`
    UPDATE users u
    JOIN car_shops gs ON gs.owner_user_id = u.id
    SET u.shop_uuid = gs.shop_uuid
    WHERE u.shop_uuid IS NULL OR u.shop_uuid <> gs.shop_uuid
  `);

  await pool.query(`
    UPDATE users u
    JOIN car_shops gs ON gs.owner_user_id = u.id
    SET u.role = 'admin',
        u.customer_code = NULL
    WHERE gs.approval_status = 'approved'
      AND gs.archived_at IS NULL
      AND u.role = 'customer'
  `);

  const [paymentColumns] = await pool.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'car_shop_payments'`,
  );
  const existingPaymentCols = new Map(paymentColumns.map((col) => [col.COLUMN_NAME, String(col.COLUMN_TYPE || "").toLowerCase()]));
  if (!existingPaymentCols.has("razorpay_order_id")) {
    await pool.query("ALTER TABLE car_shop_payments ADD COLUMN razorpay_order_id VARCHAR(191) NULL AFTER transaction_id");
  }
  if (!existingPaymentCols.has("razorpay_payment_id")) {
    await pool.query("ALTER TABLE car_shop_payments ADD COLUMN razorpay_payment_id VARCHAR(191) NULL AFTER razorpay_order_id");
  }
  if (!existingPaymentCols.has("razorpay_signature")) {
    await pool.query("ALTER TABLE car_shop_payments ADD COLUMN razorpay_signature VARCHAR(255) NULL AFTER razorpay_payment_id");
  }
  const paymentMethodType = existingPaymentCols.get("payment_method") || "";
  if (paymentMethodType && !paymentMethodType.includes("razorpay")) {
    await pool.query("ALTER TABLE car_shop_payments MODIFY COLUMN payment_method ENUM('cash', 'upi', 'razorpay') NULL");
  }
}

async function initializeSuperAdminRecordCodes(pool) {
  const [columns] = await pool.query("SHOW COLUMNS FROM car_shop_payments LIKE 'payment_code'");
  if (!columns.length) {
    await pool.query("ALTER TABLE car_shop_payments ADD COLUMN payment_code VARCHAR(48) NULL");
  }

  const [indexes] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'car_shop_payments'
       AND column_name = 'payment_code'
       AND non_unique = 0`,
  );
  if (!Number(indexes[0].total)) {
    await pool.query(
      "ALTER TABLE car_shop_payments ADD UNIQUE KEY car_shop_payments_payment_code_unique (payment_code)",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS code_setting_migrations (
      migration_key VARCHAR(64) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const connection = await pool.getConnection();
  let lockAcquired = false;
  let transactionStarted = false;
  try {
    const [[lock]] = await connection.query(
      "SELECT GET_LOCK('superadmin_record_codes_v1', 30) AS acquired",
    );
    if (Number(lock.acquired) !== 1) {
      throw new Error("Could not acquire the Super Admin code migration lock.");
    }
    lockAcquired = true;

    const [migrationRows] = await connection.execute(
      "SELECT migration_key FROM code_setting_migrations WHERE migration_key = ?",
      ["superadmin_record_codes_v1"],
    );
    if (migrationRows[0]) return;

    const [settingsRows] = await connection.execute("SELECT settings FROM code_settings WHERE id = 2");
    if (!settingsRows[0]) throw new Error("Super Admin code settings have not been initialized.");
    const storedSettings = typeof settingsRows[0].settings === "string"
      ? JSON.parse(settingsRows[0].settings)
      : settingsRows[0].settings;
    const { settings, error } = normalizeSuperAdminCodeSettings(storedSettings);
    if (error) throw new Error(`Super Admin code settings are invalid: ${error}`);

    await connection.beginTransaction();
    transactionStarted = true;
    const codeTypes = [
      { type: "agency", table: "car_shops", column: "shop_code", preserveUpdatedAt: true },
      { type: "subscriptionPlan", table: "subscription_plans", column: "plan_code", preserveUpdatedAt: true },
      { type: "payment", table: "car_shop_payments", column: "payment_code" },
    ];

    for (const { type, table, column, preserveUpdatedAt = false } of codeTypes) {
      const sequenceType = SUPERADMIN_SEQUENCE_TYPES[type];
      const [rows] = await connection.query(
        `SELECT id, \`${column}\` AS code_value FROM \`${table}\` ORDER BY id FOR UPDATE`,
      );
      await connection.execute(
        `INSERT IGNORE INTO generated_codes (code_type, code_value)
         SELECT ?, \`${column}\` FROM \`${table}\`
         WHERE \`${column}\` IS NOT NULL AND \`${column}\` != ''`,
        [sequenceType],
      );

      const config = settings.codes[type];
      const prefix = `${settings.shopPrefix}${settings.separator}${config.prefix}${settings.separator}`;
      const suffixPattern = new RegExp(`^\\d{${config.digits}}$`);
      const highestExistingSequence = rows.reduce((highest, row) => {
        const code = String(row.code_value || "");
        const suffix = code.startsWith(prefix) ? code.slice(prefix.length) : "";
        return suffixPattern.test(suffix) ? Math.max(highest, Number(suffix)) : highest;
      }, 0);
      await connection.execute(
        `INSERT INTO code_sequences (code_type, last_value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE last_value = GREATEST(last_value, VALUES(last_value))`,
        [sequenceType, highestExistingSequence],
      );

      for (const row of rows) {
        const code = await generateSuperAdminRecordCode(connection, type);
        await connection.execute(
          `UPDATE \`${table}\`
           SET \`${column}\` = ?${preserveUpdatedAt ? ", updated_at = updated_at" : ""}
           WHERE id = ?`,
          [code, row.id],
        );
      }
    }

    await connection.execute(
      "INSERT INTO code_setting_migrations (migration_key) VALUES (?)",
      ["superadmin_record_codes_v1"],
    );
    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    if (lockAcquired) {
      await connection.query("SELECT RELEASE_LOCK('superadmin_record_codes_v1')");
    }
    connection.release();
  }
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
      created_by VARCHAR(255) NULL,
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
  if (!existingColumns.has("created_by")) {
    await pool.query("ALTER TABLE drivers ADD COLUMN created_by VARCHAR(255) NULL AFTER status");
  }
  const availabilityType = String(existingColumns.get("availability") || "").toLowerCase();
  if (!availabilityType.includes("busy") || !availabilityType.includes("on leave")) {
    await pool.query(
      "ALTER TABLE drivers MODIFY COLUMN availability ENUM('Available', 'On Trip', 'Off Duty', 'Busy', 'On Leave') NOT NULL DEFAULT 'Available'",
    );
  }
}

module.exports = { createPool, initializeDatabase };
