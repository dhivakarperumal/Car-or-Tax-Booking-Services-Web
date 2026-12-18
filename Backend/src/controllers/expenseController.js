const { createHash } = require("node:crypto");
const { generateRecordCode, previewRecordCode } = require("../modules/recordCodes");

const VALID_PAYMENT_STATUS = new Set(["Paid", "Unpaid", "Partially Paid"]);
const VALID_APPROVAL_STATUS = new Set(["Pending", "Approved", "Rejected"]);
const VALID_FREQUENCY = new Set(["Daily", "Weekly", "Monthly", "Yearly"]);

function cleanText(value, maxLength = 255) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function cleanNumber(value, min = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min) return min;
  return Math.round(num * 100) / 100;
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildDedupKey({ expenseDate, title, categoryId, vehicleId, amount }) {
  const raw = `${expenseDate}|${title.toLowerCase()}|${categoryId}|${vehicleId || 0}|${amount.toFixed(2)}`;
  return createHash("sha256").update(raw).digest("hex");
}

function advanceDueDate(dateStr, frequency) {
  const date = new Date(`${String(dateStr).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  if (frequency === "Daily") date.setUTCDate(date.getUTCDate() + 1);
  else if (frequency === "Weekly") date.setUTCDate(date.getUTCDate() + 7);
  else if (frequency === "Yearly") date.setUTCFullYear(date.getUTCFullYear() + 1);
  else date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 10);
}

async function generateNextCode(pool, table, column, prefix) {
  if (table === "expenses") {
    return generateRecordCode(pool, "expense");
  }

  const [rows] = await pool.execute(`SELECT ${column} AS code FROM ${table}`);
  let maxNum = 0;
  for (const row of rows) {
    const match = String(row.code || "").match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

async function logAudit(executor, { expenseId = null, entityType, entityId, action, auth, details = null }) {
  await executor.execute(
    `INSERT INTO expense_audit_logs (expense_id, entity_type, entity_id, action, actor_id, actor_name, details)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      expenseId,
      entityType,
      String(entityId),
      action,
      auth?.user_id || auth?.id || null,
      auth?.username || auth?.email || "Administrator",
      details ? JSON.stringify(details) : null,
    ],
  );
}

const vehicleNameExpr = `COALESCE(
  JSON_UNQUOTE(JSON_EXTRACT(v.data, '$.name')),
  NULLIF(TRIM(CONCAT_WS(' ', JSON_UNQUOTE(JSON_EXTRACT(v.data, '$.brand')), JSON_UNQUOTE(JSON_EXTRACT(v.data, '$.model')))), ''),
  NULL
)`;

function createExpenseController(pool) {
  return {
    /* ================= DASHBOARD ================= */
    async getDashboard(request, response, next) {
      const ownerUserId = request.auth?.role === "admin"
        ? (typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "")
        : "";
      if (request.auth?.role === "admin" && !ownerUserId) {
        return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
      }
      const ownerParams = ownerUserId ? [ownerUserId] : [];
      const expenseOwnerWhere = ownerUserId ? "WHERE created_by = ?" : "";
      const expenseAliasOwnerWhere = ownerUserId ? "WHERE e.created_by = ?" : "";
      try {
        const [[summary]] = await pool.execute(`
          SELECT
            COALESCE(SUM(CASE WHEN approval_status != 'Rejected' THEN total_amount ELSE 0 END), 0) AS total_expenses,
            COALESCE(SUM(CASE WHEN approval_status != 'Rejected' AND YEAR(expense_date) = YEAR(CURDATE()) AND MONTH(expense_date) = MONTH(CURDATE()) THEN total_amount ELSE 0 END), 0) AS this_month_expenses,
            COALESCE(SUM(CASE WHEN approval_status = 'Pending' THEN total_amount ELSE 0 END), 0) AS pending_expenses,
            COALESCE(SUM(CASE WHEN approval_status = 'Approved' THEN total_amount ELSE 0 END), 0) AS approved_expenses,
            COALESCE(SUM(CASE WHEN approval_status = 'Rejected' THEN total_amount ELSE 0 END), 0) AS rejected_expenses,
            COALESCE(SUM(CASE WHEN approval_status != 'Rejected' THEN paid_amount ELSE 0 END), 0) AS paid_expenses,
            COALESCE(SUM(CASE WHEN approval_status != 'Rejected' THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS unpaid_expenses,
            SUM(approval_status = 'Pending') AS pending_count,
            SUM(approval_status = 'Approved') AS approved_count,
            SUM(approval_status = 'Rejected') AS rejected_count,
            COUNT(*) AS total_count
          FROM expenses
          ${expenseOwnerWhere}
        `, ownerParams);

        const [monthlyTrends] = await pool.execute(`
          SELECT
            DATE_FORMAT(expense_date, '%Y-%m') AS month_key,
            DATE_FORMAT(expense_date, '%b %Y') AS label,
            COALESCE(SUM(CASE WHEN approval_status = 'Approved' THEN total_amount ELSE 0 END), 0) AS approved_total,
            COALESCE(SUM(CASE WHEN approval_status = 'Pending' THEN total_amount ELSE 0 END), 0) AS pending_total,
            COALESCE(SUM(CASE WHEN approval_status != 'Rejected' THEN total_amount ELSE 0 END), 0) AS total
          FROM expenses
          ${expenseOwnerWhere}
          GROUP BY month_key, label
          ORDER BY month_key ASC
          LIMIT 12
        `, ownerParams);

        const [categoryDistribution] = await pool.execute(`
          SELECT
            c.name AS category_name,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN e.total_amount ELSE 0 END), 0) AS total,
            COUNT(e.id) AS count
          FROM expense_categories c
          LEFT JOIN expenses e ON e.category_id = c.id${ownerUserId ? " AND e.created_by = ?" : ""}
          GROUP BY c.id, c.name
          HAVING total > 0
          ORDER BY total DESC
        `, ownerParams);

        const [vehicleComparison] = await pool.execute(`
          SELECT
            v.id AS vehicle_id,
            ${vehicleNameExpr} AS vehicle_name,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN e.total_amount ELSE 0 END), 0) AS total,
            COUNT(e.id) AS count
          FROM expenses e
          JOIN vehicles v ON v.id = e.vehicle_id
          ${expenseAliasOwnerWhere}
          GROUP BY v.id, vehicle_name
          ORDER BY total DESC
          LIMIT 8
        `, ownerParams);

        const [driverBreakdown] = await pool.execute(`
          SELECT
            d.id AS driver_id,
            d.name AS driver_name,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN e.total_amount ELSE 0 END), 0) AS total,
            COUNT(e.id) AS count
          FROM expenses e
          JOIN drivers d ON d.id = e.driver_id
          ${expenseAliasOwnerWhere}
          GROUP BY d.id, d.name
          ORDER BY total DESC
          LIMIT 8
        `, ownerParams);

        const [paymentBreakdown] = await pool.execute(`
          SELECT
            payment_status,
            COUNT(*) AS count,
            COALESCE(SUM(total_amount), 0) AS total,
            COALESCE(SUM(paid_amount), 0) AS paid
          FROM expenses
          WHERE approval_status != 'Rejected'
          ${ownerUserId ? "AND created_by = ?" : ""}
          GROUP BY payment_status
        `, ownerParams);

        const [[dueReminders]] = await pool.execute(`
          SELECT COUNT(*) AS due_count
          FROM recurring_expenses
          WHERE status = 'Active' AND next_due_date <= DATE_ADD(CURDATE(), INTERVAL reminder_days_before DAY)
          ${ownerUserId ? "AND created_by = ?" : ""}
        `, ownerParams);

        return response.json({
          summary: {
            totalExpenses: Number(summary?.total_expenses || 0),
            thisMonthExpenses: Number(summary?.this_month_expenses || 0),
            pendingExpenses: Number(summary?.pending_expenses || 0),
            approvedExpenses: Number(summary?.approved_expenses || 0),
            rejectedExpenses: Number(summary?.rejected_expenses || 0),
            paidExpenses: Number(summary?.paid_expenses || 0),
            unpaidExpenses: Number(summary?.unpaid_expenses || 0),
            pendingCount: Number(summary?.pending_count || 0),
            approvedCount: Number(summary?.approved_count || 0),
            rejectedCount: Number(summary?.rejected_count || 0),
            totalCount: Number(summary?.total_count || 0),
            dueRecurringCount: Number(dueReminders?.due_count || 0),
          },
          monthlyTrends,
          categoryDistribution,
          vehicleComparison,
          driverBreakdown,
          paymentBreakdown,
        });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= CATEGORIES & SUBCATEGORIES ================= */
    async listCategories(request, response, next) {
      try {
        const [categories] = await pool.execute("SELECT * FROM expense_categories ORDER BY is_default DESC, name ASC");
        const [subcategories] = await pool.execute("SELECT * FROM expense_subcategories ORDER BY name ASC");
        const grouped = categories.map((cat) => ({
          ...cat,
          subcategories: subcategories.filter((sub) => sub.category_id === cat.id),
        }));
        return response.json(grouped);
      } catch (error) {
        return next(error);
      }
    },

    async createCategory(request, response, next) {
      const name = cleanText(request.body?.name, 120);
      const description = cleanText(request.body?.description, 255);
      if (!name) return response.status(400).json({ message: "Category name is required." });
      const slug = slugify(name);

      try {
        const [result] = await pool.execute(
          "INSERT INTO expense_categories (name, slug, description, is_default, status) VALUES (?, ?, ?, 0, 'Active')",
          [name, slug, description || null],
        );
        const [[created]] = await pool.execute("SELECT * FROM expense_categories WHERE id = ?", [result.insertId]);
        return response.status(201).json({ ...created, subcategories: [] });
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "This expense category already exists." });
        }
        return next(error);
      }
    },

    async updateCategory(request, response, next) {
      const id = Number(request.params.id);
      const name = cleanText(request.body?.name, 120);
      const description = cleanText(request.body?.description, 255);
      const status = request.body?.status === "Inactive" ? "Inactive" : "Active";
      if (!Number.isInteger(id) || id < 1 || !name) {
        return response.status(400).json({ message: "Valid category ID and name are required." });
      }
      try {
        await pool.execute(
          "UPDATE expense_categories SET name = ?, slug = ?, description = ?, status = ? WHERE id = ?",
          [name, slugify(name), description || null, status, id],
        );
        const [[updated]] = await pool.execute("SELECT * FROM expense_categories WHERE id = ?", [id]);
        return response.json(updated);
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "Another category with this name already exists." });
        }
        return next(error);
      }
    },

    async deleteCategory(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid category ID." });
      try {
        const [[used]] = await pool.execute("SELECT COUNT(*) AS count FROM expenses WHERE category_id = ?", [id]);
        if (Number(used?.count || 0) > 0) {
          return response.status(409).json({ message: "Cannot delete a category linked to existing expenses." });
        }
        await pool.execute("DELETE FROM expense_categories WHERE id = ?", [id]);
        return response.json({ message: "Category deleted." });
      } catch (error) {
        return next(error);
      }
    },

    async createSubcategory(request, response, next) {
      const categoryId = Number(request.body?.categoryId);
      const name = cleanText(request.body?.name, 120);
      if (!Number.isInteger(categoryId) || categoryId < 1 || !name) {
        return response.status(400).json({ message: "Category and subcategory name are required." });
      }
      try {
        const [result] = await pool.execute(
          "INSERT INTO expense_subcategories (category_id, name, status) VALUES (?, ?, 'Active')",
          [categoryId, name],
        );
        const [[created]] = await pool.execute("SELECT * FROM expense_subcategories WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "This subcategory already exists under the selected category." });
        }
        return next(error);
      }
    },

    async deleteSubcategory(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid subcategory ID." });
      try {
        await pool.execute("DELETE FROM expense_subcategories WHERE id = ?", [id]);
        return response.json({ message: "Subcategory deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= EXPENSES CRUD & WORKFLOW ================= */
    async getNextExpenseCode(request, response, next) {
      try {
        const expenseCode = await previewRecordCode(pool, "expense");
        return response.json({ expenseCode });
      } catch (error) {
        return next(error);
      }
    },

    async listExpenses(request, response, next) {
      const page = Math.max(1, Number(request.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 15));
      const offset = (page - 1) * limit;

      const search = cleanText(request.query.search, 120);
      const from = cleanText(request.query.from, 20);
      const to = cleanText(request.query.to, 20);
      const categoryId = Number(request.query.categoryId) || null;
      const vehicleId = Number(request.query.vehicleId) || null;
      const driverId = Number(request.query.driverId) || null;
      const paymentStatus = cleanText(request.query.paymentStatus, 32);
      const approvalStatus = cleanText(request.query.approvalStatus, 32);

      const allowedSort = new Map([
        ["expense_date", "e.expense_date"],
        ["total_amount", "e.total_amount"],
        ["expense_code", "e.expense_code"],
        ["created_at", "e.created_at"],
      ]);
      const sortCol = allowedSort.get(request.query.sortBy) || "e.expense_date";
      const sortDir = String(request.query.sortDir || "").toUpperCase() === "ASC" ? "ASC" : "DESC";

      const where = [];
      const params = [];
      if (request.auth?.role === "admin") {
        const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
        if (!ownerUserId) {
          return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
        }
        where.push("e.created_by = ?");
        params.push(ownerUserId);
      }

      if (search) {
        where.push("(e.expense_code LIKE ? OR e.title LIKE ? OR e.branch LIKE ? OR e.transaction_reference LIKE ? OR v_vendor.name LIKE ?)");
        const term = `%${search}%`;
        params.push(term, term, term, term, term);
      }
      if (from) { where.push("e.expense_date >= ?"); params.push(from); }
      if (to) { where.push("e.expense_date <= ?"); params.push(to); }
      if (categoryId) { where.push("e.category_id = ?"); params.push(categoryId); }
      if (vehicleId) { where.push("e.vehicle_id = ?"); params.push(vehicleId); }
      if (driverId) { where.push("e.driver_id = ?"); params.push(driverId); }
      if (VALID_PAYMENT_STATUS.has(paymentStatus)) { where.push("e.payment_status = ?"); params.push(paymentStatus); }
      if (VALID_APPROVAL_STATUS.has(approvalStatus)) { where.push("e.approval_status = ?"); params.push(approvalStatus); }

      const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

      try {
        const [rows] = await pool.execute(
          `SELECT e.*,
            c.name AS category_name,
            sc.name AS subcategory_name,
            ${vehicleNameExpr} AS vehicle_name,
            d.name AS driver_name,
            d.driver_code,
            v_vendor.name AS vendor_name
           FROM expenses e
           LEFT JOIN expense_categories c ON c.id = e.category_id
           LEFT JOIN expense_subcategories sc ON sc.id = e.subcategory_id
           LEFT JOIN vehicles v ON v.id = e.vehicle_id
           LEFT JOIN drivers d ON d.id = e.driver_id
           LEFT JOIN vendors v_vendor ON v_vendor.id = e.vendor_id
           ${whereSql}
           ORDER BY ${sortCol} ${sortDir}, e.id DESC
           LIMIT ? OFFSET ?`,
          [...params, limit, offset],
        );

        const [[countRow]] = await pool.execute(
          `SELECT COUNT(*) AS total
           FROM expenses e
           LEFT JOIN vendors v_vendor ON v_vendor.id = e.vendor_id
           ${whereSql}`,
          params,
        );

        return response.json({
          items: rows,
          pagination: {
            page,
            limit,
            total: Number(countRow?.total || 0),
            totalPages: Math.max(1, Math.ceil(Number(countRow?.total || 0) / limit)),
          },
        });
      } catch (error) {
        return next(error);
      }
    },

    async getExpenseById(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid expense ID." });

      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = " AND e.created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [[expense]] = await pool.execute(
          `SELECT e.*,
            c.name AS category_name,
            sc.name AS subcategory_name,
            ${vehicleNameExpr} AS vehicle_name,
            d.name AS driver_name,
            d.driver_code,
            v_vendor.name AS vendor_name
           FROM expenses e
           LEFT JOIN expense_categories c ON c.id = e.category_id
           LEFT JOIN expense_subcategories sc ON sc.id = e.subcategory_id
           LEFT JOIN vehicles v ON v.id = e.vehicle_id
           LEFT JOIN drivers d ON d.id = e.driver_id
           LEFT JOIN vendors v_vendor ON v_vendor.id = e.vendor_id
           WHERE e.id = ?${ownerSql}`,
          [id, ...ownerParams],
        );
        if (!expense) return response.status(404).json({ message: "Expense record not found." });

        const [documents] = await pool.execute("SELECT * FROM expense_documents WHERE expense_id = ? ORDER BY id DESC", [id]);
        const [approvals] = await pool.execute("SELECT * FROM expense_approvals WHERE expense_id = ? ORDER BY id DESC", [id]);
        const [transactions] = await pool.execute("SELECT * FROM expense_transactions WHERE expense_id = ? ORDER BY id DESC", [id]);
        const [auditLogs] = await pool.execute("SELECT * FROM expense_audit_logs WHERE expense_id = ? ORDER BY id DESC", [id]);

        return response.json({
          ...expense,
          documents,
          approvals,
          transactions,
          auditLogs,
        });
      } catch (error) {
        return next(error);
      }
    },

    async createExpense(request, response, next) {
      const body = request.body || {};
      const title = cleanText(body.title, 191);
      const expenseDate = cleanText(body.expenseDate, 20);
      const categoryId = Number(body.categoryId);
      const subcategoryId = body.subcategoryId ? Number(body.subcategoryId) : null;
      const vehicleId = body.vehicleId ? Number(body.vehicleId) : null;
      const driverId = body.driverId ? Number(body.driverId) : null;
      const bookingId = cleanText(body.bookingId, 48) || null;
      const branch = cleanText(body.branch, 120) || "Main Hub";
      const amount = cleanNumber(body.amount, 0);
      const taxAmount = cleanNumber(body.taxAmount, 0);
      const totalAmount = Math.round((amount + taxAmount) * 100) / 100;
      const paymentMethod = cleanText(body.paymentMethod, 48) || "Bank Transfer";
      const paymentStatus = VALID_PAYMENT_STATUS.has(body.paymentStatus) ? body.paymentStatus : "Unpaid";
      const paidBy = cleanText(body.paidBy, 120);
      const vendorId = body.vendorId ? Number(body.vendorId) : null;
      const transactionReference = cleanText(body.transactionReference, 120);
      const description = cleanText(body.description, 2000);
      const internalNotes = cleanText(body.internalNotes, 2000);
      const requestedApproval = VALID_APPROVAL_STATUS.has(body.approvalStatus) ? body.approvalStatus : "Pending";
      const approvalStatus = requestedApproval;
      const approvedBy = approvalStatus === "Approved"
        ? (cleanText(body.approvedBy, 120) || request.auth?.username || "Administrator")
        : null;

      if (!title || !expenseDate || !Number.isInteger(categoryId) || categoryId < 1 || amount <= 0) {
        return response.status(400).json({ message: "Title, expense date, category, and positive amount are required." });
      }

      let paidAmount = 0;
      if (paymentStatus === "Paid") paidAmount = totalAmount;
      else if (paymentStatus === "Partially Paid") {
        paidAmount = Math.min(totalAmount, cleanNumber(body.paidAmount, 0));
      }

      const dedupKey = buildDedupKey({ expenseDate, title, categoryId, vehicleId, amount });

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [dups] = await connection.execute(
          "SELECT expense_code FROM expenses WHERE dedup_key = ? AND approval_status != 'Rejected' LIMIT 1",
          [dedupKey],
        );
        if (dups[0]) {
          await connection.rollback();
          return response.status(409).json({
            message: `Duplicate expense detected (${dups[0].expense_code} already has the same date, title, category, and amount).`,
          });
        }

        const expenseCode = await generateNextCode(connection, "expenses", "expense_code", "EXP");

        const [result] = await connection.execute(
          `INSERT INTO expenses (
            expense_code, expense_date, title, category_id, subcategory_id,
            vehicle_id, driver_id, booking_id, branch, amount, tax_amount, total_amount,
            payment_method, payment_status, paid_amount, paid_by, vendor_id,
            transaction_reference, description, approval_status, approved_by, approved_at,
            internal_notes, dedup_key, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            expenseCode,
            expenseDate,
            title,
            categoryId,
            subcategoryId,
            vehicleId,
            driverId,
            bookingId,
            branch,
            amount,
            taxAmount,
            totalAmount,
            paymentMethod,
            paymentStatus,
            paidAmount,
            paidBy || null,
            vendorId,
            transactionReference || null,
            description || null,
            approvalStatus,
            approvedBy,
            approvalStatus === "Approved" ? new Date() : null,
            internalNotes || null,
            dedupKey,
            request.auth?.user_id || null,
          ],
        );

        const expenseId = result.insertId;

        if (cleanText(body.documentUrl, 2048)) {
          await connection.execute(
            `INSERT INTO expense_documents (expense_id, file_url, file_name, file_type, uploaded_by)
             VALUES (?, ?, ?, ?, ?)`,
            [expenseId, cleanText(body.documentUrl, 2048), "Expense Receipt / Bill", "document", request.auth?.user_id || null],
          );
        }

        await connection.execute(
          `INSERT INTO expense_approvals (expense_id, action, approver_id, approver_name, reason)
           VALUES (?, ?, ?, ?, ?)`,
          [
            expenseId,
            approvalStatus === "Approved" ? "Approved" : "Submitted",
            request.auth?.user_id || null,
            approvedBy || request.auth?.username || "Administrator",
            approvalStatus === "Approved" ? "Approved on creation" : "Submitted for admin approval",
          ],
        );

        if (paidAmount > 0) {
          await connection.execute(
            `INSERT INTO expense_transactions (expense_id, transaction_date, amount, payment_method, transaction_reference, recorded_by, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [expenseId, expenseDate, paidAmount, paymentMethod, transactionReference || null, paidBy || "Administrator", "Initial payment recorded"],
          );
        }

        await logAudit(connection, {
          expenseId,
          entityType: "expense",
          entityId: expenseId,
          action: "CREATED",
          auth: request.auth,
          details: { expenseCode, totalAmount, approvalStatus, paymentStatus },
        });

        await connection.commit();
        const [[created]] = await pool.execute("SELECT * FROM expenses WHERE id = ?", [expenseId]);
        return response.status(201).json(created);
      } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
          return response.status(409).json({ message: "Expense ID already exists." });
        }
        return next(error);
      } finally {
        connection.release();
      }
    },

    async approveExpense(request, response, next) {
      if (!["admin", "superadmin"].includes(request.auth?.role)) {
        return response.status(403).json({ message: "Only authorized administrators can approve or reject expenses." });
      }
      const id = Number(request.params.id);
      const action = request.body?.action;
      const reason = cleanText(request.body?.reason, 500);

      if (!Number.isInteger(id) || id < 1 || !["Approved", "Rejected"].includes(action)) {
        return response.status(400).json({ message: "Valid expense ID and action (Approved/Rejected) required." });
      }
      if (action === "Rejected" && !reason) {
        return response.status(400).json({ message: "Provide a rejection reason." });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[existing]] = await connection.execute("SELECT * FROM expenses WHERE id = ? FOR UPDATE", [id]);
        if (!existing) {
          await connection.rollback();
          return response.status(404).json({ message: "Expense not found." });
        }

        const approverName = request.auth?.username || request.auth?.email || "Administrator";
        await connection.execute(
          `UPDATE expenses
           SET approval_status = ?, approved_by = ?, approved_at = NOW(), rejection_reason = ?
           WHERE id = ?`,
          [action, approverName, action === "Rejected" ? reason : null, id],
        );

        await connection.execute(
          `INSERT INTO expense_approvals (expense_id, action, approver_id, approver_name, reason)
           VALUES (?, ?, ?, ?, ?)`,
          [id, action, request.auth?.user_id || request.auth?.id || null, approverName, reason || `${action} by admin`],
        );

        await logAudit(connection, {
          expenseId: id,
          entityType: "expense",
          entityId: id,
          action: action.toUpperCase(),
          auth: request.auth,
          details: { previousStatus: existing.approval_status, newStatus: action, reason },
        });

        await connection.commit();
        const [[updated]] = await pool.execute("SELECT * FROM expenses WHERE id = ?", [id]);
        return response.json(updated);
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async recordTransaction(request, response, next) {
      const id = Number(request.params.id);
      const amount = cleanNumber(request.body?.amount, 0.01);
      const paymentMethod = cleanText(request.body?.paymentMethod, 48) || "Bank Transfer";
      const transactionReference = cleanText(request.body?.transactionReference, 120);
      const transactionDate = cleanText(request.body?.transactionDate, 20) || new Date().toISOString().slice(0, 10);
      const notes = cleanText(request.body?.notes, 500);

      if (!Number.isInteger(id) || id < 1 || amount <= 0) {
        return response.status(400).json({ message: "Provide a valid payment amount." });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[existing]] = await connection.execute("SELECT * FROM expenses WHERE id = ? FOR UPDATE", [id]);
        if (!existing) {
          await connection.rollback();
          return response.status(404).json({ message: "Expense not found." });
        }

        const total = Number(existing.total_amount);
        const currentPaid = Number(existing.paid_amount);
        const nextPaid = Math.min(total, Math.round((currentPaid + amount) * 100) / 100);
        const nextStatus = nextPaid >= total ? "Paid" : nextPaid > 0 ? "Partially Paid" : "Unpaid";

        await connection.execute(
          `INSERT INTO expense_transactions (expense_id, transaction_date, amount, payment_method, transaction_reference, recorded_by, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, transactionDate, amount, paymentMethod, transactionReference || null, request.auth?.username || "Administrator", notes || null],
        );

        await connection.execute(
          `UPDATE expenses
           SET paid_amount = ?, payment_status = ?, payment_method = ?,
               transaction_reference = COALESCE(NULLIF(?, ''), transaction_reference)
           WHERE id = ?`,
          [nextPaid, nextStatus, paymentMethod, transactionReference, id],
        );

        await logAudit(connection, {
          expenseId: id,
          entityType: "expense_transaction",
          entityId: id,
          action: "PAYMENT_RECORDED",
          auth: request.auth,
          details: { paymentAdded: amount, nextPaid, nextStatus, transactionReference },
        });

        await connection.commit();
        const [[updated]] = await pool.execute("SELECT * FROM expenses WHERE id = ?", [id]);
        return response.json(updated);
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async deleteExpense(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid expense ID." });
      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = " AND created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [result] = await pool.execute(
          `DELETE FROM expenses WHERE id = ?${ownerSql}`,
          [id, ...ownerParams],
        );
        if (result.affectedRows === 0) return response.status(404).json({ message: "Expense not found." });
        await logAudit(pool, {
          expenseId: null,
          entityType: "expense",
          entityId: id,
          action: "DELETED",
          auth: request.auth,
        });
        return response.json({ message: "Expense deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= FUEL MANAGEMENT ================= */
    async listFuel(request, response, next) {
      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = "WHERE f.created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [rows] = await pool.execute(`
          SELECT f.*, ${vehicleNameExpr} AS vehicle_name, d.name AS driver_name
          FROM fuel_expenses f
          LEFT JOIN vehicles v ON v.id = f.vehicle_id
          LEFT JOIN drivers d ON d.id = f.driver_id
          ${ownerSql}
          ORDER BY f.fuel_date DESC, f.id DESC
        `, ownerParams);
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },

    async createFuel(request, response, next) {
      const body = request.body || {};
      const vehicleId = Number(body.vehicleId);
      const driverId = body.driverId ? Number(body.driverId) : null;
      const fuelType = cleanText(body.fuelType, 32) || "Diesel";
      const quantityLitres = cleanNumber(body.quantityLitres, 0.01);
      const pricePerLitre = cleanNumber(body.pricePerLitre, 0.01);
      const totalCost = Math.round(quantityLitres * pricePerLitre * 100) / 100;
      const odometerReading = Math.max(0, Math.round(Number(body.odometerReading) || 0));
      const fuelStation = cleanText(body.fuelStation, 160);
      const fuelDate = cleanText(body.fuelDate, 20) || new Date().toISOString().slice(0, 10);
      const receiptUrl = cleanText(body.receiptUrl, 2048);
      const notes = cleanText(body.notes, 1000);

      if (!Number.isInteger(vehicleId) || vehicleId < 1 || quantityLitres <= 0 || pricePerLitre <= 0) {
        return response.status(400).json({ message: "Vehicle, fuel quantity, and price per litre are required." });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [[prevFuel]] = await connection.execute(
          `SELECT odometer_reading FROM fuel_expenses
           WHERE vehicle_id = ? AND odometer_reading > 0 AND odometer_reading < ?
           ORDER BY fuel_date DESC, id DESC LIMIT 1`,
          [vehicleId, odometerReading || 999999999],
        );

        const prevOdometer = prevFuel?.odometer_reading ? Number(prevFuel.odometer_reading) : null;
        const distanceKm = prevOdometer && odometerReading > prevOdometer
          ? odometerReading - prevOdometer
          : null;
        const mileageKmpl = distanceKm && quantityLitres > 0
          ? Math.round((distanceKm / quantityLitres) * 100) / 100
          : null;

        let linkedExpenseId = null;
        const [[fuelCat]] = await connection.execute(
          "SELECT id FROM expense_categories WHERE slug = 'fuel' LIMIT 1",
        );
        if (fuelCat) {
          const code = await generateNextCode(connection, "expenses", "expense_code", "EXP");
          const [expRes] = await connection.execute(
            `INSERT INTO expenses (
              expense_code, expense_date, title, category_id, vehicle_id, driver_id,
              branch, amount, tax_amount, total_amount, payment_method, payment_status,
              paid_amount, approval_status, approved_by, approved_at, description, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, 'Main Hub', ?, 0, ?, 'Corporate Card', 'Paid', ?, 'Approved', ?, NOW(), ?, ?)`,
            [
              code,
              fuelDate,
              `${fuelType} Refill — ${fuelStation || "Fuel Station"} (${quantityLitres} L)`,
              fuelCat.id,
              vehicleId,
              driverId,
              totalCost,
              totalCost,
              totalCost,
              request.auth?.username || "Administrator",
              notes || `Odometer: ${odometerReading} km`,
              request.auth?.user_id || null,
            ],
          );
          linkedExpenseId = expRes.insertId;
        }

        const [result] = await connection.execute(
          `INSERT INTO fuel_expenses (
            expense_id, vehicle_id, driver_id, fuel_type, quantity_litres,
            price_per_litre, total_cost, odometer_reading, previous_odometer,
            distance_km, mileage_kmpl, fuel_station, fuel_date, receipt_url, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            linkedExpenseId,
            vehicleId,
            driverId,
            fuelType,
            quantityLitres,
            pricePerLitre,
            totalCost,
            odometerReading,
            prevOdometer,
            distanceKm,
            mileageKmpl,
            fuelStation || null,
            fuelDate,
            receiptUrl || null,
            notes || null,
          ],
        );

        await connection.commit();
        const [[created]] = await pool.execute("SELECT * FROM fuel_expenses WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async deleteFuel(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid fuel log ID." });
      try {
        await pool.execute("DELETE FROM fuel_expenses WHERE id = ?", [id]);
        return response.json({ message: "Fuel record deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= VEHICLE MAINTENANCE ================= */
    async listMaintenance(request, response, next) {
      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = "WHERE m.created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [rows] = await pool.execute(`
          SELECT m.*, ${vehicleNameExpr} AS vehicle_name
          FROM vehicle_maintenance m
          LEFT JOIN vehicles v ON v.id = m.vehicle_id
          ${ownerSql}
          ORDER BY m.service_date DESC, m.id DESC
        `, ownerParams);
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },

    async createMaintenance(request, response, next) {
      const body = request.body || {};
      const vehicleId = Number(body.vehicleId);
      const serviceType = cleanText(body.serviceType, 120);
      const serviceProvider = cleanText(body.serviceProvider, 160);
      const serviceDate = cleanText(body.serviceDate, 20) || new Date().toISOString().slice(0, 10);
      const nextServiceDate = cleanText(body.nextServiceDate, 20) || null;
      const sparePartsCost = cleanNumber(body.sparePartsCost, 0);
      const labourCost = cleanNumber(body.labourCost, 0);
      const totalCost = Math.round((sparePartsCost + labourCost) * 100) / 100;
      const invoiceUrl = cleanText(body.invoiceUrl, 2048);
      const serviceNotes = cleanText(body.serviceNotes, 1500);

      if (!Number.isInteger(vehicleId) || vehicleId < 1 || !serviceType || !serviceProvider) {
        return response.status(400).json({ message: "Vehicle, service type, and service provider are required." });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        let linkedExpenseId = null;
        const [[maintCat]] = await connection.execute(
          "SELECT id FROM expense_categories WHERE slug = 'vehicle-maintenance' LIMIT 1",
        );
        if (maintCat && totalCost > 0) {
          const code = await generateNextCode(connection, "expenses", "expense_code", "EXP");
          const [expRes] = await connection.execute(
            `INSERT INTO expenses (
              expense_code, expense_date, title, category_id, vehicle_id,
              branch, amount, tax_amount, total_amount, payment_method, payment_status,
              paid_amount, approval_status, approved_by, approved_at, description, created_by
            ) VALUES (?, ?, ?, ?, ?, 'Main Hub', ?, 0, ?, 'Bank Transfer', 'Paid', ?, 'Approved', ?, NOW(), ?, ?)`,
            [
              code,
              serviceDate,
              `${serviceType} — ${serviceProvider}`,
              maintCat.id,
              vehicleId,
              totalCost,
              totalCost,
              totalCost,
              request.auth?.username || "Administrator",
              serviceNotes || null,
              request.auth?.user_id || null,
            ],
          );
          linkedExpenseId = expRes.insertId;
        }

        const [result] = await connection.execute(
          `INSERT INTO vehicle_maintenance (
            expense_id, vehicle_id, service_type, service_provider, service_date,
            next_service_date, spare_parts_cost, labour_cost, total_cost, invoice_url, service_notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            linkedExpenseId,
            vehicleId,
            serviceType,
            serviceProvider,
            serviceDate,
            nextServiceDate,
            sparePartsCost,
            labourCost,
            totalCost,
            invoiceUrl || null,
            serviceNotes || null,
          ],
        );

        await connection.commit();
        const [[created]] = await pool.execute("SELECT * FROM vehicle_maintenance WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async deleteMaintenance(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid maintenance ID." });
      try {
        await pool.execute("DELETE FROM vehicle_maintenance WHERE id = ?", [id]);
        return response.json({ message: "Maintenance record deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= DRIVER PAYMENTS ================= */
    async listDriverPayments(request, response, next) {
      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = "WHERE created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [rows] = await pool.execute(
          `SELECT * FROM driver_payments ${ownerSql} ORDER BY payment_date DESC, id DESC`,
          ownerParams,
        );
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },

    async createDriverPayment(request, response, next) {
      const body = request.body || {};
      const driverId = Number(body.driverId);
      const salaryAmount = cleanNumber(body.salaryAmount, 0);
      const allowances = cleanNumber(body.allowances, 0);
      const incentives = cleanNumber(body.incentives, 0);
      const deductions = cleanNumber(body.deductions, 0);
      const advancePayment = cleanNumber(body.advancePayment, 0);
      const netPayable = Math.max(
        0,
        Math.round((salaryAmount + allowances + incentives - deductions - advancePayment) * 100) / 100,
      );
      const paymentDate = cleanText(body.paymentDate, 20) || new Date().toISOString().slice(0, 10);
      const paymentMethod = cleanText(body.paymentMethod, 48) || "Bank Transfer";
      const paymentStatus = VALID_PAYMENT_STATUS.has(body.paymentStatus) ? body.paymentStatus : "Paid";
      const notes = cleanText(body.notes, 1000);

      if (!Number.isInteger(driverId) || driverId < 1) {
        return response.status(400).json({ message: "Select a driver." });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[driver]] = await connection.execute("SELECT id, driver_code, name FROM drivers WHERE id = ?", [driverId]);
        if (!driver) {
          await connection.rollback();
          return response.status(404).json({ message: "Driver not found." });
        }

        let linkedExpenseId = null;
        const [[salaryCat]] = await connection.execute(
          "SELECT id FROM expense_categories WHERE slug = 'driver-salary' LIMIT 1",
        );
        if (salaryCat && netPayable > 0) {
          const code = await generateNextCode(connection, "expenses", "expense_code", "EXP");
          const paidAmt = paymentStatus === "Paid" ? netPayable : 0;
          const [expRes] = await connection.execute(
            `INSERT INTO expenses (
              expense_code, expense_date, title, category_id, driver_id,
              branch, amount, tax_amount, total_amount, payment_method, payment_status,
              paid_amount, approval_status, approved_by, approved_at, description, created_by
            ) VALUES (?, ?, ?, ?, ?, 'Main Hub', ?, 0, ?, ?, ?, ?, 'Approved', ?, NOW(), ?, ?)`,
            [
              code,
              paymentDate,
              `Driver Payroll — ${driver.name} (${driver.driver_code})`,
              salaryCat.id,
              driver.id,
              netPayable,
              netPayable,
              paymentMethod,
              paymentStatus,
              paidAmt,
              request.auth?.username || "Administrator",
              notes || null,
              request.auth?.user_id || null,
            ],
          );
          linkedExpenseId = expRes.insertId;
        }

        const [result] = await connection.execute(
          `INSERT INTO driver_payments (
            expense_id, driver_id, driver_code, driver_name, salary_amount,
            allowances, incentives, deductions, advance_payment, net_payable,
            payment_date, payment_method, payment_status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            linkedExpenseId,
            driver.id,
            driver.driver_code,
            driver.name,
            salaryAmount,
            allowances,
            incentives,
            deductions,
            advancePayment,
            netPayable,
            paymentDate,
            paymentMethod,
            paymentStatus,
            notes || null,
          ],
        );

        await connection.commit();
        const [[created]] = await pool.execute("SELECT * FROM driver_payments WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async deleteDriverPayment(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid payment ID." });
      try {
        await pool.execute("DELETE FROM driver_payments WHERE id = ?", [id]);
        return response.json({ message: "Driver payment deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= VENDORS ================= */
    async listVendors(request, response, next) {
      try {
        const [rows] = await pool.execute(`
          SELECT v.*,
            COUNT(e.id) AS total_invoices,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN e.total_amount ELSE 0 END), 0) AS total_billed,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN e.paid_amount ELSE 0 END), 0) AS total_paid,
            COALESCE(SUM(CASE WHEN e.approval_status != 'Rejected' THEN GREATEST(e.total_amount - e.paid_amount, 0) ELSE 0 END), 0) AS outstanding_balance
          FROM vendors v
          LEFT JOIN expenses e ON e.vendor_id = v.id
          GROUP BY v.id
          ORDER BY v.id DESC
        `);
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },

    async createVendor(request, response, next) {
      const body = request.body || {};
      const name = cleanText(body.name, 160);
      if (!name) return response.status(400).json({ message: "Vendor name is required." });

      try {
        const vendorCode = await generateNextCode(pool, "vendors", "vendor_code", "VND");
        const [result] = await pool.execute(
          `INSERT INTO vendors (vendor_code, name, category_focus, contact_person, phone, email, gst_number, address, city, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            vendorCode,
            name,
            cleanText(body.categoryFocus, 120) || null,
            cleanText(body.contactPerson, 120) || null,
            cleanText(body.phone, 32) || null,
            cleanText(body.email, 191) || null,
            cleanText(body.gstNumber, 32).toUpperCase() || null,
            cleanText(body.address, 255) || null,
            cleanText(body.city, 120) || null,
            body.status === "Inactive" ? "Inactive" : "Active",
          ],
        );
        const [[created]] = await pool.execute("SELECT * FROM vendors WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        return next(error);
      }
    },

    async deleteVendor(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid vendor ID." });
      try {
        await pool.execute("DELETE FROM vendors WHERE id = ?", [id]);
        return response.json({ message: "Vendor deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= RECURRING EXPENSES ================= */
    async listRecurring(request, response, next) {
      try {
        const ownerParams = [];
        let ownerSql = "";
        if (request.auth?.role === "admin") {
          const ownerUserId = typeof request.auth?.user_id === "string" ? request.auth.user_id.trim() : "";
          if (!ownerUserId) {
            return response.status(401).json({ message: "Your session does not include a user ID. Sign in again." });
          }
          ownerSql = "WHERE r.created_by = ?";
          ownerParams.push(ownerUserId);
        }
        const [rows] = await pool.execute(`
          SELECT r.*,
            c.name AS category_name,
            v_vendor.name AS vendor_name,
            DATEDIFF(r.next_due_date, CURDATE()) AS days_until_due
          FROM recurring_expenses r
          LEFT JOIN expense_categories c ON c.id = r.category_id
          LEFT JOIN vendors v_vendor ON v_vendor.id = r.vendor_id
          ${ownerSql}
          ORDER BY r.next_due_date ASC, r.id DESC
        `, ownerParams);
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },

    async createRecurring(request, response, next) {
      const body = request.body || {};
      const title = cleanText(body.title, 191);
      const categoryId = Number(body.categoryId);
      const amount = cleanNumber(body.amount, 0.01);
      const taxAmount = cleanNumber(body.taxAmount, 0);
      const totalAmount = Math.round((amount + taxAmount) * 100) / 100;
      const frequency = VALID_FREQUENCY.has(body.frequency) ? body.frequency : "Monthly";
      const nextDueDate = cleanText(body.nextDueDate, 20) || new Date().toISOString().slice(0, 10);

      if (!title || !Number.isInteger(categoryId) || categoryId < 1 || amount <= 0) {
        return response.status(400).json({ message: "Title, category, and positive amount are required." });
      }

      try {
        const [result] = await pool.execute(
          `INSERT INTO recurring_expenses (
            title, category_id, subcategory_id, vehicle_id, driver_id, vendor_id,
            branch, amount, tax_amount, total_amount, frequency, next_due_date,
            reminder_days_before, payment_method, status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            title,
            categoryId,
            body.subcategoryId ? Number(body.subcategoryId) : null,
            body.vehicleId ? Number(body.vehicleId) : null,
            body.driverId ? Number(body.driverId) : null,
            body.vendorId ? Number(body.vendorId) : null,
            cleanText(body.branch, 120) || "Main Hub",
            amount,
            taxAmount,
            totalAmount,
            frequency,
            nextDueDate,
            Math.max(0, Number(body.reminderDaysBefore) || 3),
            cleanText(body.paymentMethod, 48) || "Auto Debit",
            body.status === "Paused" ? "Paused" : "Active",
            cleanText(body.notes, 1000) || null,
          ],
        );
        const [[created]] = await pool.execute("SELECT * FROM recurring_expenses WHERE id = ?", [result.insertId]);
        return response.status(201).json(created);
      } catch (error) {
        return next(error);
      }
    },

    async generateFromRecurring(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid recurring rule ID." });

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[rule]] = await connection.execute("SELECT * FROM recurring_expenses WHERE id = ? FOR UPDATE", [id]);
        if (!rule) {
          await connection.rollback();
          return response.status(404).json({ message: "Recurring rule not found." });
        }

        const code = await generateNextCode(connection, "expenses", "expense_code", "EXP");
        const dueDate = rule.next_due_date instanceof Date
          ? rule.next_due_date.toISOString().slice(0, 10)
          : String(rule.next_due_date).slice(0, 10);

        const [expRes] = await connection.execute(
          `INSERT INTO expenses (
            expense_code, expense_date, title, category_id, subcategory_id,
            vehicle_id, driver_id, vendor_id, branch, amount, tax_amount,
            total_amount, payment_method, payment_status, paid_amount,
            approval_status, description, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Unpaid', 0, 'Pending', ?, ?)`,
          [
            code,
            dueDate,
            rule.title,
            rule.category_id,
            rule.subcategory_id,
            rule.vehicle_id,
            rule.driver_id,
            rule.vendor_id,
            rule.branch,
            rule.amount,
            rule.tax_amount,
            rule.total_amount,
            rule.payment_method,
            `Generated from ${rule.frequency} recurring schedule`,
            request.auth?.user_id || null,
          ],
        );

        const nextDue = advanceDueDate(dueDate, rule.frequency);
        await connection.execute(
          "UPDATE recurring_expenses SET next_due_date = ?, last_generated_at = NOW() WHERE id = ?",
          [nextDue, id],
        );

        await logAudit(connection, {
          expenseId: expRes.insertId,
          entityType: "recurring_expense",
          entityId: id,
          action: "GENERATED",
          auth: request.auth,
          details: { expenseCode: code, nextDueDate: nextDue },
        });

        await connection.commit();
        return response.status(201).json({ expenseCode: code, nextDueDate: nextDue });
      } catch (error) {
        await connection.rollback();
        return next(error);
      } finally {
        connection.release();
      }
    },

    async deleteRecurring(request, response, next) {
      const id = Number(request.params.id);
      if (!Number.isInteger(id) || id < 1) return response.status(400).json({ message: "Invalid recurring ID." });
      try {
        await pool.execute("DELETE FROM recurring_expenses WHERE id = ?", [id]);
        return response.json({ message: "Recurring schedule deleted." });
      } catch (error) {
        return next(error);
      }
    },

    /* ================= EXPENSE REPORTS ================= */
    async getReports(request, response, next) {
      const groupBy = cleanText(request.query.groupBy, 32) || "category";
      const from = cleanText(request.query.from, 20);
      const to = cleanText(request.query.to, 20);

      const where = ["e.approval_status != 'Rejected'"];
      const params = [];
      if (from) { where.push("e.expense_date >= ?"); params.push(from); }
      if (to) { where.push("e.expense_date <= ?"); params.push(to); }
      const whereSql = `WHERE ${where.join(" AND ")}`;

      let selectGroup = "c.name";
      let joinSql = "LEFT JOIN expense_categories c ON c.id = e.category_id";
      if (groupBy === "date") {
        selectGroup = "DATE_FORMAT(e.expense_date, '%Y-%m-%d')";
        joinSql = "";
      } else if (groupBy === "month") {
        selectGroup = "DATE_FORMAT(e.expense_date, '%Y-%m')";
        joinSql = "";
      } else if (groupBy === "year") {
        selectGroup = "CAST(YEAR(e.expense_date) AS CHAR)";
        joinSql = "";
      } else if (groupBy === "vehicle") {
        selectGroup = `COALESCE(${vehicleNameExpr}, 'Unassigned / Fleet Pool')`;
        joinSql = "LEFT JOIN vehicles v ON v.id = e.vehicle_id";
      } else if (groupBy === "driver") {
        selectGroup = "COALESCE(d.name, 'Company / No Driver')";
        joinSql = "LEFT JOIN drivers d ON d.id = e.driver_id";
      } else if (groupBy === "branch") {
        selectGroup = "COALESCE(NULLIF(e.branch, ''), 'Main Hub')";
        joinSql = "";
      }

      try {
        const [rows] = await pool.execute(
          `SELECT
            ${selectGroup} AS group_label,
            COUNT(*) AS expense_count,
            COALESCE(SUM(e.amount), 0) AS subtotal_amount,
            COALESCE(SUM(e.tax_amount), 0) AS tax_amount,
            COALESCE(SUM(e.total_amount), 0) AS total_amount,
            COALESCE(SUM(e.paid_amount), 0) AS paid_amount,
            COALESCE(SUM(GREATEST(e.total_amount - e.paid_amount, 0)), 0) AS unpaid_amount,
            COALESCE(SUM(CASE WHEN e.approval_status = 'Approved' THEN e.total_amount ELSE 0 END), 0) AS approved_amount
           FROM expenses e
           ${joinSql}
           ${whereSql}
           GROUP BY group_label
           ORDER BY total_amount DESC`,
          params,
        );
        return response.json(rows);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = createExpenseController;
