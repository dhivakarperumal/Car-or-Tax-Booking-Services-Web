const express = require("express");
const jwt = require("jsonwebtoken");

const ACCOUNT_TYPES = new Set([
  "Operating Bank",
  "Cash Drawer",
  "UPI / Gateway",
  "Reserve Fund",
  "Escrow / Deposit",
]);

const TRANSACTION_TYPES = new Set(["Credit", "Debit", "Transfer"]);
const TRANSACTION_STATUSES = new Set(["Completed", "Pending"]);

function requireAdminAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in as an administrator to manage funds." });
  }

  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return response.status(401).json({ message: "Your session is invalid or expired." });
  }

  if (!["admin", "superadmin"].includes(request.auth?.role)) {
    return response.status(403).json({ message: "Administrator access is required." });
  }
  return next();
}

function cleanText(value, maxLength = 250) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function parseJson(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeDate(value) {
  const raw = cleanText(value, 32);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return new Date().toISOString().slice(0, 10);
}

function createFundRouter(pool) {
  const router = express.Router();
  router.use(requireAdminAuth);

  const getOwnerScope = (request) => {
    if (request.auth?.role !== "admin") return { ownerScoped: false, userId: null };
    const userId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
    return { ownerScoped: true, userId };
  };

  router.get("/overview", async (request, response, next) => {
    const search = cleanText(request.query.search, 120).toLowerCase();
    const typeFilter = cleanText(request.query.type, 30);
    const accountIdFilter = Number(request.query.accountId || 0);
    const statusFilter = cleanText(request.query.status, 30);
    const from = cleanText(request.query.from, 20);
    const to = cleanText(request.query.to, 20);
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [accounts] = await pool.query(
        `SELECT * FROM fund_accounts
         ${ownerScope.ownerScoped ? "WHERE created_by = ?" : ""}
         ORDER BY status = 'Active' DESC, id ASC`,
        ownerScope.ownerScoped ? [ownerScope.userId] : [],
      );

      const [transactions] = await pool.query(`
        SELECT ft.*,
               fa.account_name AS account_name,
               fa.account_type AS account_type,
               ta.account_name AS to_account_name
        FROM fund_transactions ft
        LEFT JOIN fund_accounts fa ON fa.id = ft.account_id
        LEFT JOIN fund_accounts ta ON ta.id = ft.to_account_id
        ${ownerScope.ownerScoped ? "WHERE ft.created_by = ? AND fa.created_by = ?" : ""}
        ORDER BY ft.transaction_date DESC, ft.id DESC
      `, ownerScope.ownerScoped ? [ownerScope.userId, ownerScope.userId] : []);

      const [bookingRows] = await pool.query(
        ownerScope.ownerScoped
          ? `SELECT b.status, b.data
             FROM bookings b
             LEFT JOIN vehicles v ON v.id = b.vehicle_id
             WHERE COALESCE(v.created_by, v.user_id) = ?`
          : "SELECT status, data FROM bookings",
        ownerScope.ownerScoped ? [ownerScope.userId] : [],
      );
      const [expenseRows] = await pool.query(
        `SELECT total_amount, paid_amount, payment_status, approval_status
         FROM expenses
         WHERE approval_status != 'Rejected'
         ${ownerScope.ownerScoped ? "AND created_by = ?" : ""}`,
        ownerScope.ownerScoped ? [ownerScope.userId] : [],
      );

      let collectedBookingRevenue = 0;
      let pendingBookingRevenue = 0;
      let heldSecurityDeposits = 0;

      for (const row of bookingRows) {
        const bData = parseJson(row.data, {});
        const isCancelled = row.status === "cancelled" || bData.adminStatus === "Cancelled";
        if (isCancelled) continue;

        const fare = Number(bData?.pricing?.total || 0);
        const deposit = Number(bData?.pricing?.deposit || 0);
        const paymentStatus = String(bData.paymentStatus || "").toLowerCase();

        if (paymentStatus === "paid") {
          collectedBookingRevenue += fare;
        } else if (paymentStatus !== "refunded") {
          pendingBookingRevenue += fare;
        }

        if (bData.adminStatus !== "Completed" && bData.adminStatus !== "Delivered") {
          heldSecurityDeposits += deposit;
        }
      }

      let paidExpenses = 0;
      let pendingExpenses = 0;
      for (const exp of expenseRows) {
        const total = Number(exp.total_amount || 0);
        const paid = Number(exp.paid_amount || 0);
        if (exp.payment_status === "Paid") {
          paidExpenses += total;
        } else {
          paidExpenses += paid;
          pendingExpenses += Math.max(0, total - paid);
        }
      }

      const totalFundsBalance = accounts
        .filter((acc) => acc.status === "Active")
        .reduce((sum, acc) => sum + Number(acc.current_balance || 0), 0);

      let totalCredits = 0;
      let totalDebits = 0;
      let totalTransfers = 0;

      for (const tx of transactions) {
        if (tx.status !== "Completed") continue;
        const amount = Number(tx.amount || 0);
        if (tx.transaction_type === "Credit") totalCredits += amount;
        else if (tx.transaction_type === "Debit") totalDebits += amount;
        else if (tx.transaction_type === "Transfer") totalTransfers += amount;
      }

      const filteredTransactions = transactions.filter((tx) => {
        if (typeFilter && typeFilter !== "All" && tx.transaction_type !== typeFilter) return false;
        if (statusFilter && statusFilter !== "All" && tx.status !== statusFilter) return false;
        if (accountIdFilter > 0 && tx.account_id !== accountIdFilter && tx.to_account_id !== accountIdFilter) {
          return false;
        }
        const txDate = tx.transaction_date
          ? new Date(tx.transaction_date).toISOString().slice(0, 10)
          : "";
        if (from && txDate && txDate < from) return false;
        if (to && txDate && txDate > to) return false;
        if (!search) return true;
        return [
          tx.transaction_code,
          tx.category,
          tx.party_name,
          tx.reference_no,
          tx.account_name,
          tx.to_account_name,
          tx.notes,
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(search));
      });

      return response.json({
        summary: {
          totalFundsBalance,
          activeAccountsCount: accounts.filter((acc) => acc.status === "Active").length,
          totalAccountsCount: accounts.length,
          totalCredits,
          totalDebits,
          totalTransfers,
          netLedgerFlow: totalCredits - totalDebits,
          collectedBookingRevenue,
          pendingBookingRevenue,
          heldSecurityDeposits,
          paidExpenses,
          pendingExpenses,
        },
        accounts: accounts.map((acc) => ({
          ...acc,
          opening_balance: Number(acc.opening_balance || 0),
          current_balance: Number(acc.current_balance || 0),
        })),
        transactions: filteredTransactions.map((tx) => ({
          ...tx,
          amount: Number(tx.amount || 0),
          transaction_date: tx.transaction_date
            ? new Date(tx.transaction_date).toISOString().slice(0, 10)
            : "",
        })),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/accounts", async (request, response, next) => {
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    const accountName = cleanText(request.body?.account_name, 120);
    const accountType = cleanText(request.body?.account_type, 40) || "Operating Bank";
    const bankName = cleanText(request.body?.bank_name, 120);
    const accountNumber = cleanText(request.body?.account_number, 64);
    const openingBalance = Number(request.body?.opening_balance ?? 0);
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";
    const notes = cleanText(request.body?.notes, 500);

    if (!accountName) {
      return response.status(400).json({ message: "Account name is required." });
    }
    if (!ACCOUNT_TYPES.has(accountType)) {
      return response.status(400).json({ message: "Choose a valid account type." });
    }
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      return response.status(400).json({ message: "Opening balance must be zero or positive." });
    }

    try {
      const [result] = await pool.execute(
        `INSERT INTO fund_accounts
          (account_name, account_type, bank_name, account_number, opening_balance, current_balance, status, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          accountName,
          accountType,
          bankName || null,
          accountNumber || null,
          openingBalance,
          openingBalance,
          status,
          notes || null,
          ownerScope.ownerScoped ? ownerScope.userId : null,
        ],
      );

      const [rows] = await pool.execute("SELECT * FROM fund_accounts WHERE id = ?", [result.insertId]);
      return response.status(201).json({
        ...rows[0],
        opening_balance: Number(rows[0].opening_balance || 0),
        current_balance: Number(rows[0].current_balance || 0),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/accounts/:id", async (request, response, next) => {
    const accountId = Number(request.params.id);
    if (!Number.isInteger(accountId) || accountId < 1) {
      return response.status(400).json({ message: "Invalid account ID." });
    }
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    const accountName = cleanText(request.body?.account_name, 120);
    const accountType = cleanText(request.body?.account_type, 40) || "Operating Bank";
    const bankName = cleanText(request.body?.bank_name, 120);
    const accountNumber = cleanText(request.body?.account_number, 64);
    const status = request.body?.status === "Inactive" ? "Inactive" : "Active";
    const notes = cleanText(request.body?.notes, 500);

    if (!accountName) {
      return response.status(400).json({ message: "Account name is required." });
    }
    if (!ACCOUNT_TYPES.has(accountType)) {
      return response.status(400).json({ message: "Choose a valid account type." });
    }

    try {
      const [existing] = await pool.execute(
        `SELECT id FROM fund_accounts WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""}`,
        [accountId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      if (!existing[0]) {
        return response.status(404).json({ message: "Fund account not found." });
      }

      await pool.execute(
        `UPDATE fund_accounts
         SET account_name = ?, account_type = ?, bank_name = ?, account_number = ?, status = ?, notes = ?
         WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""}`,
        [accountName, accountType, bankName || null, accountNumber || null, status, notes || null, accountId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );

      const [rows] = await pool.execute("SELECT * FROM fund_accounts WHERE id = ?", [accountId]);
      return response.json({
        ...rows[0],
        opening_balance: Number(rows[0].opening_balance || 0),
        current_balance: Number(rows[0].current_balance || 0),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/accounts/:id", async (request, response, next) => {
    const accountId = Number(request.params.id);
    if (!Number.isInteger(accountId) || accountId < 1) {
      return response.status(400).json({ message: "Invalid account ID." });
    }
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    try {
      const [owned] = await pool.execute(
        `SELECT id FROM fund_accounts WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""}`,
        [accountId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      if (!owned[0]) return response.status(404).json({ message: "Fund account not found." });
      const [[txCount]] = await pool.execute(
        "SELECT COUNT(*) AS count FROM fund_transactions WHERE account_id = ? OR to_account_id = ?",
        [accountId, accountId],
      );
      if (Number(txCount?.count || 0) > 0) {
        return response.status(409).json({
          message: "This account has ledger transactions. Mark it Inactive instead of deleting.",
        });
      }

      const [result] = await pool.execute("DELETE FROM fund_accounts WHERE id = ?", [accountId]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Fund account not found." });
      }
      return response.json({ message: "Fund account deleted." });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/transactions", async (request, response, next) => {
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }
    const transactionType = cleanText(request.body?.transaction_type, 20);
    const category = cleanText(request.body?.category, 80) || "Other";
    const amount = Number(request.body?.amount);
    const accountId = Number(request.body?.account_id);
    const toAccountId = request.body?.to_account_id ? Number(request.body.to_account_id) : null;
    const partyName = cleanText(request.body?.party_name, 120);
    const referenceNo = cleanText(request.body?.reference_no, 120);
    const paymentMethod = cleanText(request.body?.payment_method, 50) || "Bank Transfer";
    const transactionDate = normalizeDate(request.body?.transaction_date);
    const status = TRANSACTION_STATUSES.has(request.body?.status) ? request.body.status : "Completed";
    const notes = cleanText(request.body?.notes, 500);

    if (!TRANSACTION_TYPES.has(transactionType)) {
      return response.status(400).json({ message: "Choose Credit, Debit, or Transfer." });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return response.status(400).json({ message: "Enter a valid amount greater than zero." });
    }
    if (!Number.isInteger(accountId) || accountId < 1) {
      return response.status(400).json({ message: "Select a source account." });
    }
    if (transactionType === "Transfer") {
      if (!Number.isInteger(toAccountId) || toAccountId < 1 || toAccountId === accountId) {
        return response.status(400).json({ message: "Select a different destination account for transfer." });
      }
    }

    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();

      const [sourceRows] = await connection.execute(
        `SELECT id, current_balance, status FROM fund_accounts
         WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""} FOR UPDATE`,
        [accountId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      if (!sourceRows[0]) {
        await connection.rollback();
        return response.status(404).json({ message: "Selected fund account was not found." });
      }

      if (transactionType === "Transfer") {
        const [destRows] = await connection.execute(
          `SELECT id, current_balance FROM fund_accounts
           WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""} FOR UPDATE`,
          [toAccountId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
        );
        if (!destRows[0]) {
          await connection.rollback();
          return response.status(404).json({ message: "Destination fund account was not found." });
        }
      }

      const sourceBalance = Number(sourceRows[0].current_balance || 0);
      if (status === "Completed" && (transactionType === "Debit" || transactionType === "Transfer")) {
        if (sourceBalance < amount) {
          await connection.rollback();
          return response.status(409).json({
            message: `Insufficient balance in selected account (available: ₹${sourceBalance.toLocaleString("en-IN")}).`,
          });
        }
      }

      const [[maxRow]] = await connection.query("SELECT COALESCE(MAX(id), 0) AS maxId FROM fund_transactions");
      const nextNum = Number(maxRow?.maxId || 0) + 1;
      const transactionCode = `FND-${String(nextNum).padStart(4, "0")}`;

      const [insertResult] = await connection.execute(
        `INSERT INTO fund_transactions
          (transaction_code, transaction_type, category, amount, account_id, to_account_id, party_name, reference_no, payment_method, transaction_date, status, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          transactionCode,
          transactionType,
          category,
          amount,
          accountId,
          transactionType === "Transfer" ? toAccountId : null,
          partyName || null,
          referenceNo || null,
          paymentMethod,
          transactionDate,
          status,
          notes || null,
          ownerScope.ownerScoped ? ownerScope.userId : (request.auth?.user_id || null),
        ],
      );

      if (status === "Completed") {
        if (transactionType === "Credit") {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance + ? WHERE id = ?",
            [amount, accountId],
          );
        } else if (transactionType === "Debit") {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance - ? WHERE id = ?",
            [amount, accountId],
          );
        } else if (transactionType === "Transfer") {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance - ? WHERE id = ?",
            [amount, accountId],
          );
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance + ? WHERE id = ?",
            [amount, toAccountId],
          );
        }
      }

      await connection.commit();

      const [rows] = await pool.execute(
        `SELECT ft.*, fa.account_name, fa.account_type, ta.account_name AS to_account_name
         FROM fund_transactions ft
         LEFT JOIN fund_accounts fa ON fa.id = ft.account_id
         LEFT JOIN fund_accounts ta ON ta.id = ft.to_account_id
         WHERE ft.id = ?`,
        [insertResult.insertId],
      );

      return response.status(201).json({
        ...rows[0],
        amount: Number(rows[0].amount || 0),
        transaction_date: rows[0].transaction_date
          ? new Date(rows[0].transaction_date).toISOString().slice(0, 10)
          : "",
      });
    } catch (error) {
      if (connection) await connection.rollback();
      return next(error);
    } finally {
      if (connection) connection.release();
    }
  });

  router.delete("/transactions/:id", async (request, response, next) => {
    const txId = Number(request.params.id);
    if (!Number.isInteger(txId) || txId < 1) {
      return response.status(400).json({ message: "Invalid transaction ID." });
    }
    const ownerScope = getOwnerScope(request);
    if (ownerScope.ownerScoped && !ownerScope.userId) {
      return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
    }

    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();

      const [rows] = await connection.execute(
        `SELECT * FROM fund_transactions
         WHERE id = ?${ownerScope.ownerScoped ? " AND created_by = ?" : ""} FOR UPDATE`,
        [txId, ...(ownerScope.ownerScoped ? [ownerScope.userId] : [])],
      );
      const tx = rows[0];
      if (!tx) {
        await connection.rollback();
        return response.status(404).json({ message: "Transaction not found." });
      }

      if (tx.status === "Completed") {
        const amount = Number(tx.amount || 0);
        if (tx.transaction_type === "Credit") {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance - ? WHERE id = ?",
            [amount, tx.account_id],
          );
        } else if (tx.transaction_type === "Debit") {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance + ? WHERE id = ?",
            [amount, tx.account_id],
          );
        } else if (tx.transaction_type === "Transfer" && tx.to_account_id) {
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance + ? WHERE id = ?",
            [amount, tx.account_id],
          );
          await connection.execute(
            "UPDATE fund_accounts SET current_balance = current_balance - ? WHERE id = ?",
            [amount, tx.to_account_id],
          );
        }
      }

      await connection.execute("DELETE FROM fund_transactions WHERE id = ?", [txId]);
      await connection.commit();
      return response.json({ message: "Transaction reversed and deleted." });
    } catch (error) {
      if (connection) await connection.rollback();
      return next(error);
    } finally {
      if (connection) connection.release();
    }
  });

  return router;
}

module.exports = createFundRouter;
