async function initializeFundTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS fund_accounts (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      account_name VARCHAR(120) NOT NULL,
      account_type ENUM('Operating Bank', 'Cash Drawer', 'UPI / Gateway', 'Reserve Fund', 'Escrow / Deposit') NOT NULL DEFAULT 'Operating Bank',
      bank_name VARCHAR(120) NULL,
      account_number VARCHAR(64) NULL,
      opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      current_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      notes VARCHAR(500) NULL,
      created_by VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [accountColumns] = await pool.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'fund_accounts'`,
  );
  if (!accountColumns.some((column) => column.COLUMN_NAME === "created_by")) {
    await pool.query("ALTER TABLE fund_accounts ADD COLUMN created_by VARCHAR(255) NULL");
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fund_transactions (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      transaction_code VARCHAR(32) NOT NULL UNIQUE,
      transaction_type ENUM('Credit', 'Debit', 'Transfer') NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Other',
      amount DECIMAL(12,2) NOT NULL,
      account_id INT NOT NULL,
      to_account_id INT NULL,
      party_name VARCHAR(120) NULL,
      reference_no VARCHAR(120) NULL,
      payment_method VARCHAR(50) NOT NULL DEFAULT 'Bank Transfer',
      transaction_date DATE NOT NULL,
      status ENUM('Completed', 'Pending') NOT NULL DEFAULT 'Completed',
      notes VARCHAR(500) NULL,
      created_by VARCHAR(120) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_fund_tx_account FOREIGN KEY (account_id) REFERENCES fund_accounts(id) ON DELETE RESTRICT,
      CONSTRAINT fk_fund_tx_to_account FOREIGN KEY (to_account_id) REFERENCES fund_accounts(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [[countRow]] = await pool.query("SELECT COUNT(*) AS count FROM fund_accounts");
  if (Number(countRow?.count || 0) === 0) {
    await pool.query(`
      INSERT INTO fund_accounts (account_name, account_type, bank_name, account_number, opening_balance, current_balance, status, notes)
      VALUES
        ('Primary Operating Bank', 'Operating Bank', 'HDFC Business', 'XXXX-4821', 250000.00, 250000.00, 'Active', 'Main fleet operations and booking settlements'),
        ('Showroom Cash Desk', 'Cash Drawer', 'Office Counter', 'CASH-01', 35000.00, 35000.00, 'Active', 'Pay-at-pickup cash collections and petty disbursements'),
        ('UPI & Online Gateway', 'UPI / Gateway', 'Razorpay / UPI', 'UPI-MAIN', 75000.00, 75000.00, 'Active', 'Digital ride settlements'),
        ('Security Deposit Reserve', 'Escrow / Deposit', 'ICICI Escrow', 'XXXX-9014', 100000.00, 100000.00, 'Active', 'Refundable customer security deposits')
    `);
  }
}

module.exports = { initializeFundTables };
