async function initializeExpenseTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_categories (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      slug VARCHAR(120) NOT NULL UNIQUE,
      description VARCHAR(255) NULL,
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_subcategories (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      category_id INT NOT NULL,
      name VARCHAR(120) NOT NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY expense_subcategories_unique (category_id, name),
      CONSTRAINT expense_subcategories_category_fk
        FOREIGN KEY (category_id) REFERENCES expense_categories (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendors (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      vendor_code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(160) NOT NULL,
      category_focus VARCHAR(120) NULL,
      contact_person VARCHAR(120) NULL,
      phone VARCHAR(32) NULL,
      email VARCHAR(191) NULL,
      gst_number VARCHAR(32) NULL,
      address VARCHAR(255) NULL,
      city VARCHAR(120) NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_code VARCHAR(32) NOT NULL UNIQUE,
      expense_date DATE NOT NULL,
      title VARCHAR(191) NOT NULL,
      category_id INT NOT NULL,
      subcategory_id INT NULL,
      vehicle_id INT NULL,
      driver_id INT NULL,
      booking_id VARCHAR(48) NULL,
      branch VARCHAR(120) NOT NULL DEFAULT 'Main Hub',
      amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      payment_method VARCHAR(48) NOT NULL DEFAULT 'Bank Transfer',
      payment_status ENUM('Paid', 'Unpaid', 'Partially Paid') NOT NULL DEFAULT 'Unpaid',
      paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      paid_by VARCHAR(120) NULL,
      vendor_id INT NULL,
      transaction_reference VARCHAR(120) NULL,
      description TEXT NULL,
      approval_status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
      approved_by VARCHAR(120) NULL,
      approved_at DATETIME NULL,
      rejection_reason TEXT NULL,
      internal_notes TEXT NULL,
      dedup_key VARCHAR(128) NULL,
      created_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY expenses_date_index (expense_date),
      KEY expenses_category_index (category_id),
      KEY expenses_vehicle_index (vehicle_id),
      KEY expenses_driver_index (driver_id),
      KEY expenses_vendor_index (vendor_id),
      KEY expenses_approval_index (approval_status),
      KEY expenses_dedup_index (dedup_key),
      CONSTRAINT expenses_category_fk
        FOREIGN KEY (category_id) REFERENCES expense_categories (id),
      CONSTRAINT expenses_subcategory_fk
        FOREIGN KEY (subcategory_id) REFERENCES expense_subcategories (id) ON DELETE SET NULL,
      CONSTRAINT expenses_vendor_fk
        FOREIGN KEY (vendor_id) REFERENCES vendors (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_documents (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NOT NULL,
      file_url VARCHAR(2048) NOT NULL,
      file_name VARCHAR(255) NULL,
      file_type VARCHAR(64) NULL,
      uploaded_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT expense_documents_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_approvals (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NOT NULL,
      action ENUM('Submitted', 'Approved', 'Rejected') NOT NULL,
      approver_id VARCHAR(255) NULL,
      approver_name VARCHAR(120) NULL,
      reason TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT expense_approvals_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fuel_expenses (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NULL,
      vehicle_id INT NOT NULL,
      driver_id INT NULL,
      fuel_type VARCHAR(32) NOT NULL DEFAULT 'Diesel',
      quantity_litres DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      price_per_litre DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      total_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      odometer_reading INT NOT NULL DEFAULT 0,
      previous_odometer INT NULL,
      distance_km INT NULL,
      mileage_kmpl DECIMAL(6,2) NULL,
      fuel_station VARCHAR(160) NULL,
      fuel_date DATE NOT NULL,
      receipt_url VARCHAR(2048) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY fuel_expenses_vehicle_date_index (vehicle_id, fuel_date),
      CONSTRAINT fuel_expenses_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vehicle_maintenance (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NULL,
      vehicle_id INT NOT NULL,
      service_type VARCHAR(120) NOT NULL,
      service_provider VARCHAR(160) NOT NULL,
      service_date DATE NOT NULL,
      next_service_date DATE NULL,
      spare_parts_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      labour_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      total_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      invoice_url VARCHAR(2048) NULL,
      service_notes TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY vehicle_maintenance_vehicle_date_index (vehicle_id, service_date),
      CONSTRAINT vehicle_maintenance_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS driver_payments (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NULL,
      driver_id INT NOT NULL,
      driver_code VARCHAR(32) NULL,
      driver_name VARCHAR(120) NOT NULL,
      salary_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      allowances DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      incentives DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      advance_payment DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      net_payable DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      payment_date DATE NOT NULL,
      payment_method VARCHAR(48) NOT NULL DEFAULT 'Bank Transfer',
      payment_status ENUM('Paid', 'Unpaid', 'Partially Paid') NOT NULL DEFAULT 'Paid',
      notes TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY driver_payments_driver_date_index (driver_id, payment_date),
      CONSTRAINT driver_payments_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS recurring_expenses (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(191) NOT NULL,
      category_id INT NOT NULL,
      subcategory_id INT NULL,
      vehicle_id INT NULL,
      driver_id INT NULL,
      vendor_id INT NULL,
      branch VARCHAR(120) NOT NULL DEFAULT 'Main Hub',
      amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      frequency ENUM('Daily', 'Weekly', 'Monthly', 'Yearly') NOT NULL DEFAULT 'Monthly',
      next_due_date DATE NOT NULL,
      reminder_days_before INT NOT NULL DEFAULT 3,
      payment_method VARCHAR(48) NOT NULL DEFAULT 'Auto Debit',
      status ENUM('Active', 'Paused') NOT NULL DEFAULT 'Active',
      last_generated_at DATETIME NULL,
      notes TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT recurring_expenses_category_fk
        FOREIGN KEY (category_id) REFERENCES expense_categories (id),
      CONSTRAINT recurring_expenses_vendor_fk
        FOREIGN KEY (vendor_id) REFERENCES vendors (id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_transactions (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NOT NULL,
      transaction_date DATE NOT NULL,
      amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      payment_method VARCHAR(48) NOT NULL DEFAULT 'Bank Transfer',
      transaction_reference VARCHAR(120) NULL,
      recorded_by VARCHAR(120) NULL,
      notes TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT expense_transactions_expense_fk
        FOREIGN KEY (expense_id) REFERENCES expenses (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS expense_audit_logs (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      expense_id INT NULL,
      entity_type VARCHAR(64) NOT NULL,
      entity_id VARCHAR(64) NOT NULL,
      action VARCHAR(64) NOT NULL,
      actor_id VARCHAR(255) NULL,
      actor_name VARCHAR(120) NULL,
      details JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY expense_audit_entity_index (entity_type, entity_id),
      KEY expense_audit_expense_index (expense_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await seedDefaultExpenseData(pool);
}

async function seedDefaultExpenseData(pool) {
  const defaultCategories = [
    {
      name: "Fuel",
      slug: "fuel",
      description: "Petrol, diesel, CNG, and EV charging refills",
      subs: ["Diesel Refill", "Petrol Refill", "EV Charging", "CNG Refill"],
    },
    {
      name: "Vehicle Maintenance",
      slug: "vehicle-maintenance",
      description: "Scheduled servicing, tyres, spares, and repairs",
      subs: ["Periodic Service", "Tyre Replacement", "Brake & Clutch", "AC & Electrical"],
    },
    {
      name: "Driver Salary",
      slug: "driver-salary",
      description: "Monthly payroll, trip incentives, and allowances",
      subs: ["Monthly Salary", "Outstation Batta", "Performance Bonus", "Advance Payout"],
    },
    {
      name: "Insurance",
      slug: "insurance",
      description: "Comprehensive fleet insurance & third-party cover",
      subs: ["Comprehensive Policy", "Zero-Dep Renewal", "Passenger Cover"],
    },
    {
      name: "Permits & Road Tax",
      slug: "permits-road-tax",
      description: "All-India permits, state entry tax, and fitness certs",
      subs: ["National Permit", "State Entry Tax", "RTO Fitness Renewal"],
    },
    {
      name: "Toll & Parking",
      slug: "toll-parking",
      description: "FASTag highway tolls and airport parking passes",
      subs: ["FASTag Recharge", "Airport Parking", "City Parking"],
    },
    {
      name: "Office Expenses",
      slug: "office-expenses",
      description: "Branch utilities, stationery, and dispatch desk supplies",
      subs: ["Hub Rent & Utilities", "Stationery & Print", "Internet & Dispatch"],
    },
    {
      name: "Marketing",
      slug: "marketing",
      description: "Digital campaigns, seasonal banners, and promotions",
      subs: ["Google & Social Ads", "Partner Promotions", "Branding"],
    },
    {
      name: "Cleaning",
      slug: "cleaning",
      description: "Interior detailing, sanitization, and exterior wash",
      subs: ["Deep Interior Sanitization", "Express Exterior Wash", "Detailing"],
    },
    {
      name: "Loan & EMI",
      slug: "loan-emi",
      description: "Vehicle financing installments and fleet lease payments",
      subs: ["Monthly Vehicle EMI", "Lease Installment"],
    },
    {
      name: "Software Subscription",
      slug: "software-subscription",
      description: "GPS tracking, booking cloud hosting, and map APIs",
      subs: ["GPS Fleet Tracker", "Cloud Hosting", "Maps & SMS Gateway"],
    },
    {
      name: "Miscellaneous",
      slug: "miscellaneous",
      description: "Other operational and emergency travel costs",
      subs: ["Emergency Recovery", "General Misc"],
    },
  ];

  const categoryIdMap = new Map();
  const subcategoryIdMap = new Map();

  for (const cat of defaultCategories) {
    await pool.execute(
      `INSERT IGNORE INTO expense_categories (name, slug, description, is_default, status)
       VALUES (?, ?, ?, 1, 'Active')`,
      [cat.name, cat.slug, cat.description],
    );
    const [[catRow]] = await pool.execute(
      "SELECT id FROM expense_categories WHERE slug = ?",
      [cat.slug],
    );
    if (!catRow) continue;
    categoryIdMap.set(cat.name, catRow.id);

    for (const subName of cat.subs) {
      await pool.execute(
        `INSERT IGNORE INTO expense_subcategories (category_id, name, status)
         VALUES (?, ?, 'Active')`,
        [catRow.id, subName],
      );
      const [[subRow]] = await pool.execute(
        "SELECT id FROM expense_subcategories WHERE category_id = ? AND name = ?",
        [catRow.id, subName],
      );
      if (subRow) {
        subcategoryIdMap.set(`${cat.name}:${subName}`, subRow.id);
      }
    }
  }

  const [[vendorCount]] = await pool.execute("SELECT COUNT(*) AS count FROM vendors");
  if (Number(vendorCount?.count || 0) === 0) {
    const demoVendors = [
      ["VND001", "IndianOil Fleet Fuels", "Fuel", "Suresh Babu", "+91 98401 11223", "fleet@indianoilhub.in", "33AAACI1681G1Z0", "Mount Road Fuel Plaza", "Chennai"],
      ["VND002", "Southern Auto Care & Motors", "Vehicle Maintenance", "Ramesh Nair", "+91 98402 22334", "service@southernautocare.in", "33AABCS4412K1Z4", "Guindy Industrial Estate", "Chennai"],
      ["VND003", "HDFC Ergo Fleet Insurance", "Insurance", "Ananya Rao", "+91 98403 33445", "corporate@hdfcergo-demo.in", "27AAACH0210H1Z2", "Anna Salai Corporate Tower", "Chennai"],
      ["VND004", "NHAI FASTag & Toll Services", "Toll & Parking", "Vikram Desk", "+91 98404 44556", "tolls@fastagfleet.in", "07AAACN2211P1Z8", "Highway Plaza Wing", "Bangalore"],
    ];
    for (const vendor of demoVendors) {
      await pool.execute(
        `INSERT INTO vendors (vendor_code, name, category_focus, contact_person, phone, email, gst_number, address, city, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
        vendor,
      );
    }
  }

  const [[expenseCount]] = await pool.execute("SELECT COUNT(*) AS count FROM expenses");
  if (Number(expenseCount?.count || 0) > 0) return;

  const [vehicleRows] = await pool.execute("SELECT id FROM vehicles ORDER BY id ASC LIMIT 3");
  const [driverRows] = await pool.execute("SELECT id, driver_code, name FROM drivers ORDER BY id ASC LIMIT 2");
  const [vendorRows] = await pool.execute("SELECT id, name FROM vendors ORDER BY id ASC");

  const v1 = vehicleRows[0]?.id || null;
  const v2 = vehicleRows[1]?.id || v1;
  const d1 = driverRows[0]?.id || null;
  const vendorFuel = vendorRows.find((v) => v.name.includes("IndianOil"))?.id || null;
  const vendorMaint = vendorRows.find((v) => v.name.includes("Southern"))?.id || null;
  const vendorIns = vendorRows.find((v) => v.name.includes("HDFC"))?.id || null;
  const vendorToll = vendorRows.find((v) => v.name.includes("FASTag"))?.id || null;

  const today = new Date();
  const isoDaysAgo = (daysAgo) => {
    const dt = new Date(today.getTime() - daysAgo * 86400000);
    return dt.toISOString().slice(0, 10);
  };
  const isoDaysAhead = (daysAhead) => {
    const dt = new Date(today.getTime() + daysAhead * 86400000);
    return dt.toISOString().slice(0, 10);
  };

  const demoExpenses = [
    {
      code: "EXP001",
      date: isoDaysAgo(18),
      title: "Diesel Full Tank — Airport Highway Fleet",
      cat: "Fuel",
      sub: "Diesel Refill",
      vehicleId: v1,
      driverId: d1,
      branch: "Chennai Central Hub",
      amount: 4200,
      tax: 0,
      method: "Corporate Card",
      paymentStatus: "Paid",
      paidAmount: 4200,
      paidBy: "Fleet Operations",
      vendorId: vendorFuel,
      ref: "TXN-FUEL-9021",
      approval: "Approved",
      approvedBy: "Admin Manager",
      desc: "Diesel refill prior to Chennai–Pondicherry outstation booking.",
    },
    {
      code: "EXP002",
      date: isoDaysAgo(11),
      title: "30,000 km Periodic Service & Oil Change",
      cat: "Vehicle Maintenance",
      sub: "Periodic Service",
      vehicleId: v2,
      driverId: null,
      branch: "Chennai Central Hub",
      amount: 6500,
      tax: 1170,
      method: "Bank Transfer",
      paymentStatus: "Paid",
      paidAmount: 7670,
      paidBy: "Finance Desk",
      vendorId: vendorMaint,
      ref: "NEFT-MAINT-4410",
      approval: "Approved",
      approvedBy: "Admin Manager",
      desc: "Synthetic engine oil, air filter, and brake pad inspection.",
    },
    {
      code: "EXP003",
      date: isoDaysAgo(5),
      title: "Annual Fleet Comprehensive Insurance Renewal",
      cat: "Insurance",
      sub: "Comprehensive Policy",
      vehicleId: v1,
      driverId: null,
      branch: "Chennai Central Hub",
      amount: 18500,
      tax: 3330,
      method: "Bank Transfer",
      paymentStatus: "Partially Paid",
      paidAmount: 10000,
      paidBy: "Finance Desk",
      vendorId: vendorIns,
      ref: "RTGS-INS-1128",
      approval: "Approved",
      approvedBy: "Admin Manager",
      desc: "Zero-depreciation commercial fleet cover renewal.",
    },
    {
      code: "EXP004",
      date: isoDaysAgo(2),
      title: "FASTag Highway Fleet Wallet Top-up",
      cat: "Toll & Parking",
      sub: "FASTag Recharge",
      vehicleId: v2,
      driverId: d1,
      branch: "Bangalore Hub",
      amount: 3000,
      tax: 0,
      method: "UPI",
      paymentStatus: "Unpaid",
      paidAmount: 0,
      paidBy: "Dispatch Lead",
      vendorId: vendorToll,
      ref: "",
      approval: "Pending",
      approvedBy: null,
      desc: "Monthly highway toll pool recharge awaiting approval.",
    },
    {
      code: "EXP005",
      date: isoDaysAgo(1),
      title: "Interior Deep Cleaning & Sanitization Kit",
      cat: "Cleaning",
      sub: "Deep Interior Sanitization",
      vehicleId: v1,
      driverId: null,
      branch: "Chennai Central Hub",
      amount: 1800,
      tax: 324,
      method: "Cash",
      paymentStatus: "Unpaid",
      paidAmount: 0,
      paidBy: "Hub Supervisor",
      vendorId: null,
      ref: "",
      approval: "Pending",
      approvedBy: null,
      desc: "Cabin sanitization supplies before weekend luxury rentals.",
    },
  ];

  for (const item of demoExpenses) {
    const categoryId = categoryIdMap.get(item.cat);
    const subcategoryId = subcategoryIdMap.get(`${item.cat}:${item.sub}`) || null;
    if (!categoryId) continue;
    const total = Number(item.amount) + Number(item.tax);

    const [res] = await pool.execute(
      `INSERT INTO expenses (
        expense_code, expense_date, title, category_id, subcategory_id,
        vehicle_id, driver_id, branch, amount, tax_amount, total_amount,
        payment_method, payment_status, paid_amount, paid_by, vendor_id,
        transaction_reference, description, approval_status, approved_by, approved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.code,
        item.date,
        item.title,
        categoryId,
        subcategoryId,
        item.vehicleId,
        item.driverId,
        item.branch,
        item.amount,
        item.tax,
        total,
        item.method,
        item.paymentStatus,
        item.paidAmount,
        item.paidBy,
        item.vendorId,
        item.ref || null,
        item.desc,
        item.approval,
        item.approvedBy,
        item.approval === "Approved" ? new Date() : null,
      ],
    );

    const expenseId = res.insertId;
    await pool.execute(
      `INSERT INTO expense_approvals (expense_id, action, approver_name, reason)
       VALUES (?, ?, ?, ?)`,
      [expenseId, item.approval === "Approved" ? "Approved" : "Submitted", item.approvedBy || "System Seed", item.desc],
    );

    if (item.paidAmount > 0) {
      await pool.execute(
        `INSERT INTO expense_transactions (expense_id, transaction_date, amount, payment_method, transaction_reference, recorded_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [expenseId, item.date, item.paidAmount, item.method, item.ref || null, item.paidBy, "Initial recorded settlement"],
      );
    }

    if (item.cat === "Fuel" && v1) {
      await pool.execute(
        `INSERT INTO fuel_expenses (expense_id, vehicle_id, driver_id, fuel_type, quantity_litres, price_per_litre, total_cost, odometer_reading, previous_odometer, distance_km, mileage_kmpl, fuel_station, fuel_date, notes)
         VALUES (?, ?, ?, 'Diesel', 45.00, 93.33, 4200.00, 34820, 34145, 675, 15.00, 'IndianOil Mount Road', ?, 'Full tank refill before highway trip')`,
        [expenseId, v1, d1, item.date],
      );
    }

    if (item.cat === "Vehicle Maintenance" && v2) {
      await pool.execute(
        `INSERT INTO vehicle_maintenance (expense_id, vehicle_id, service_type, service_provider, service_date, next_service_date, spare_parts_cost, labour_cost, total_cost, service_notes)
         VALUES (?, ?, '30,000 km Periodic Service', 'Southern Auto Care & Motors', ?, ?, 5170.00, 2500.00, 7670.00, 'Synthetic oil + filter + brake inspection')`,
        [expenseId, v2, item.date, isoDaysAhead(85)],
      );
    }
  }

  const recurringSamples = [
    ["GPS Fleet Tracking Subscription", "Software Subscription", "GPS Fleet Tracker", 2400, 432, "Monthly", isoDaysAhead(2)],
    ["Central Hub Office Rent & Power", "Office Expenses", "Hub Rent & Utilities", 22000, 0, "Monthly", isoDaysAhead(5)],
  ];
  for (const [title, catName, subName, amt, tax, freq, dueDate] of recurringSamples) {
    const catId = categoryIdMap.get(catName);
    const subId = subcategoryIdMap.get(`${catName}:${subName}`) || null;
    if (catId) {
      await pool.execute(
        `INSERT INTO recurring_expenses (title, category_id, subcategory_id, branch, amount, tax_amount, total_amount, frequency, next_due_date, reminder_days_before, payment_method, status)
         VALUES (?, ?, ?, 'Chennai Central Hub', ?, ?, ?, ?, ?, 5, 'Auto Debit', 'Active')`,
        [title, catId, subId, amt, tax, amt + tax, freq, dueDate],
      );
    }
  }
}

module.exports = { initializeExpenseTables };
