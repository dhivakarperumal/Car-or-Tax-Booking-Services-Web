const DEFAULT_RECEIPT_SETTINGS = {
  businessName: "DriveNow Car & Taxi Booking",
  tagline: "Reliable Car Rentals & Chauffeur Services",
  logoUrl: "",
  phone: "+91 98765 43210",
  email: "support@drivenow.in",
  website: "https://drivenow.in",
  gstin: "",
  address: "Chennai, Tamil Nadu, India",
  footerNote: "Thank you for choosing DriveNow. Wishing you a safe and comfortable journey!",
  showGstBreakdown: true,
  showDepositLine: true,
};

const DEFAULT_GST_SETTINGS = {
  gstEnabled: true,
  gstPercentage: 18,
  taxMode: "Exclusive",
  splitCgstSgst: true,
  gstin: "",
  sacCode: "996601",
  applyOnDriver: true,
  applyOnAccessories: true,
};

async function initializeUserSettingsTable(pool, tableName, defaultSettings) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id VARCHAR(255) NULL,
      settings JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY ${tableName}_user_id_unique (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [columns] = await pool.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE, EXTRA
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName],
  );
  const columnByName = new Map(columns.map((column) => [column.COLUMN_NAME, column]));
  if (!columnByName.has("user_id")) {
    await pool.query(`ALTER TABLE ${tableName} ADD COLUMN user_id VARCHAR(255) NULL AFTER id`);
  }
  const idColumn = columnByName.get("id");
  const idType = String(idColumn?.COLUMN_TYPE || "").toLowerCase();
  const idExtra = String(idColumn?.EXTRA || "").toLowerCase();
  if (idColumn && (!idType.startsWith("int") || !idExtra.includes("auto_increment"))) {
    await pool.query(
      `ALTER TABLE ${tableName} MODIFY COLUMN id INT UNSIGNED NOT NULL AUTO_INCREMENT`,
    );
  }

  const [indexes] = await pool.execute(
    `SELECT COLUMN_NAME, NON_UNIQUE, SEQ_IN_INDEX
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName],
  );
  const hasUniqueUserId = indexes.some(
    (index) => index.COLUMN_NAME === "user_id" && index.NON_UNIQUE === 0 && index.SEQ_IN_INDEX === 1,
  );
  if (!hasUniqueUserId) {
    const [duplicates] = await pool.execute(
      `SELECT user_id
       FROM ${tableName}
       WHERE user_id IS NOT NULL
       GROUP BY user_id
       HAVING COUNT(*) > 1
       LIMIT 1`,
    );
    if (!duplicates[0]) {
      await pool.query(`ALTER TABLE ${tableName} ADD UNIQUE KEY ${tableName}_user_id_unique (user_id)`);
    }
  }

  const [defaultRows] = await pool.execute(
    `SELECT id FROM ${tableName} WHERE user_id IS NULL LIMIT 1`,
  );
  if (!defaultRows[0]) {
    await pool.execute(
      `INSERT INTO ${tableName} (user_id, settings) VALUES (NULL, ?)`,
      [JSON.stringify(defaultSettings)],
    );
  }

  if (columnByName.has("updated_by")) {
    await pool.execute(
      `UPDATE ${tableName} settings_row
       INNER JOIN users u
         ON u.user_id = settings_row.updated_by AND u.role IN ('admin', 'superadmin')
       SET settings_row.user_id = u.user_id
       WHERE settings_row.id = 1 AND settings_row.user_id IS NULL`,
    );
  }
}

async function initializeSettingsFeatureTables(pool) {
  await initializeUserSettingsTable(pool, "receipt_settings", DEFAULT_RECEIPT_SETTINGS);
  await initializeUserSettingsTable(pool, "gst_settings", DEFAULT_GST_SETTINGS);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS coupons (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(40) NOT NULL UNIQUE,
      title VARCHAR(120) NOT NULL,
      description VARCHAR(500) NULL,
      discount_type ENUM('Percentage', 'Fixed') NOT NULL DEFAULT 'Percentage',
      discount_value DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      min_booking_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      max_discount_amount DECIMAL(10,2) NULL,
      valid_from DATE NULL,
      valid_until DATE NULL,
      usage_limit INT NULL,
      used_count INT NOT NULL DEFAULT 0,
      applicable_categories JSON NOT NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tag_offers (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(140) NOT NULL,
      badge_text VARCHAR(60) NULL,
      discount_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      coupon_code VARCHAR(40) NULL,
      target_category VARCHAR(80) NOT NULL DEFAULT 'All Vehicles',
      show_in_header TINYINT(1) NOT NULL DEFAULT 1,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      start_date DATE NULL,
      end_date DATE NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS offers (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(160) NOT NULL,
      offer_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
      description TEXT NULL,
      icon VARCHAR(40) NOT NULL DEFAULT 'Tag',
      status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      show_in_header TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

module.exports = {
  DEFAULT_RECEIPT_SETTINGS,
  DEFAULT_GST_SETTINGS,
  initializeSettingsFeatureTables,
};
