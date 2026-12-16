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

async function initializeSettingsFeatureTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipt_settings (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      settings JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.execute(
    `INSERT IGNORE INTO receipt_settings (id, settings) VALUES (1, ?)`,
    [JSON.stringify(DEFAULT_RECEIPT_SETTINGS)],
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gst_settings (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      settings JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.execute(
    `INSERT IGNORE INTO gst_settings (id, settings) VALUES (1, ?)`,
    [JSON.stringify(DEFAULT_GST_SETTINGS)],
  );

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
