const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  getTodayDateString,
  parsePositiveInt,
  validateLoanPayload,
  parsePagination,
} = require('../utils/validation');

const VALID_LOAN_STATUSES = new Set(['all', 'active', 'returned', 'overdue']);

/**
 * Escapes LIKE wildcards (% and _) so search strings are matched literally.
 * @param {string} value
 * @returns {string}
 */
function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Normalizes a MySQL loan row into a consistent API object.
 * @param {Object} row
 * @returns {Object}
 */
function formatLoanRow(row) {
  const status = row.status || (row.returned_at ? 'returned' : 'active');
  const isOverdue = status === 'overdue';

  return {
    id: Number(row.id),
    equipment_id: Number(row.equipment_id),
    equipment_name: row.equipment_name,
    equipment_category: row.equipment_category,
    borrower_name: row.borrower_name,
    quantity: Number(row.quantity),
    borrowed_at: row.borrowed_at,
    due_date: row.due_date,
    returned_at: row.returned_at || null,
    status,
    is_overdue: isOverdue,
    days_overdue: isOverdue ? Number(row.days_overdue || 0) : 0,
  };
}

/**
 * Factory creating the loan service with an injectable MySQL pool.
 * @param {import('mysql2/promise').Pool} [dbPool=pool]
 */
function createLoanService(dbPool = pool) {
  /**
   * Lists loans with optional status filter (active, returned, overdue),
   * optional search (borrower or equipment name), summary counts, and pagination.
   * @param {Object} [filters={}]
   */
  async function listLoans(filters = {}) {
    const rawStatus = typeof filters.status === 'string' ? filters.status.trim().toLowerCase() : 'all';
    const status = rawStatus || 'all';

    if (!VALID_LOAN_STATUSES.has(status)) {
      throw new AppError(
        400,
        `Invalid status filter "${filters.status}". Allowed values: active, returned, overdue, all.`
      );
    }

    const search = typeof filters.search === 'string' ? filters.search.trim() : '';
    const pagination = parsePagination(filters);

    const conditions = [];
    const params = [];

    if (status === 'active') {
      conditions.push('l.returned_at IS NULL');
    } else if (status === 'returned') {
      conditions.push('l.returned_at IS NOT NULL');
    } else if (status === 'overdue') {
      conditions.push('l.returned_at IS NULL AND l.due_date < CURDATE()');
    }

    if (search) {
      conditions.push("(l.borrower_name LIKE ? ESCAPE '\\\\' OR e.name LIKE ? ESCAPE '\\\\')");
      const pattern = `%${escapeLike(search)}%`;
      params.push(pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `
      SELECT COUNT(*) AS total
      FROM loans l
      INNER JOIN equipment e ON e.id = l.equipment_id
      ${whereClause}
    `;
    const [countRows] = await dbPool.query(countSql, params);
    const total = Number(countRows[0]?.total || 0);

    let dataSql = `
      SELECT
        l.id,
        l.equipment_id,
        e.name AS equipment_name,
        e.category AS equipment_category,
        l.borrower_name,
        l.quantity,
        l.borrowed_at,
        DATE_FORMAT(l.due_date, '%Y-%m-%d') AS due_date,
        l.returned_at,
        CASE
          WHEN l.returned_at IS NOT NULL THEN 'returned'
          WHEN l.due_date < CURDATE() THEN 'overdue'
          ELSE 'active'
        END AS status,
        CASE
          WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN DATEDIFF(CURDATE(), l.due_date)
          ELSE 0
        END AS days_overdue
      FROM loans l
      INNER JOIN equipment e ON e.id = l.equipment_id
      ${whereClause}
      ORDER BY
        CASE
          WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN 0
          WHEN l.returned_at IS NULL THEN 1
          ELSE 2
        END ASC,
        l.due_date ASC,
        l.id DESC
    `;

    const dataParams = [...params];
    if (!pagination.all) {
      dataSql += ' LIMIT ? OFFSET ?';
      dataParams.push(pagination.limit, pagination.offset);
    }

    const [rows] = await dbPool.query(dataSql, dataParams);

    const [summaryRows] = await dbPool.query(`
      SELECT
        COUNT(*) AS all_count,
        SUM(CASE WHEN returned_at IS NULL THEN 1 ELSE 0 END) AS active_count,
        SUM(CASE WHEN returned_at IS NULL AND due_date < CURDATE() THEN 1 ELSE 0 END) AS overdue_count,
        SUM(CASE WHEN returned_at IS NOT NULL THEN 1 ELSE 0 END) AS returned_count
      FROM loans
    `);

    const summary = summaryRows[0] || {};
    const effectiveLimit = pagination.all ? Math.max(total, 1) : pagination.limit;
    const totalPages = pagination.all ? 1 : Math.max(1, Math.ceil(total / effectiveLimit));

    return {
      data: rows.map(formatLoanRow),
      summary: {
        all: Number(summary.all_count || 0),
        active: Number(summary.active_count || 0),
        overdue: Number(summary.overdue_count || 0),
        returned: Number(summary.returned_count || 0),
      },
      pagination: {
        page: pagination.all ? 1 : pagination.page,
        limit: effectiveLimit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Borrows equipment by creating a new loan inside a transaction with row-level locking
   * (SELECT ... FOR UPDATE) to prevent race conditions when borrowing the last available unit.
   * Enforces business rules #1, #2, and #3.
   * @param {Object} payload
   * @param {string} [todayStr] - Optional YYYY-MM-DD override for deterministic testing
   */
  async function createLoan(payload, todayStr = getTodayDateString()) {
    const data = validateLoanPayload(payload, todayStr);

    return withTransaction(async (conn) => {
      // Lock the equipment row so concurrent borrow requests for the same item serialize cleanly.
      const [equipmentRows] = await conn.query(
        'SELECT id, name, category, total_quantity FROM equipment WHERE id = ? FOR UPDATE',
        [data.equipment_id]
      );

      if (equipmentRows.length === 0) {
        throw new AppError(404, `Equipment with id ${data.equipment_id} was not found.`);
      }

      const equipment = equipmentRows[0];

      const [loanSumRows] = await conn.query(
        'SELECT COALESCE(SUM(quantity), 0) AS loaned_quantity FROM loans WHERE equipment_id = ? AND returned_at IS NULL',
        [data.equipment_id]
      );

      const totalQuantity = Number(equipment.total_quantity);
      const loanedQuantity = Number(loanSumRows[0]?.loaned_quantity || 0);
      const availableQuantity = Math.max(0, totalQuantity - loanedQuantity);

      if (data.quantity > availableQuantity) {
        throw new AppError(
          409,
          `Cannot borrow ${data.quantity} unit(s) of "${equipment.name}". Only ${availableQuantity} unit(s) currently available.`
        );
      }

      const [insertResult] = await conn.query(
        'INSERT INTO loans (equipment_id, borrower_name, quantity, due_date) VALUES (?, ?, ?, ?)',
        [data.equipment_id, data.borrower_name, data.quantity, data.due_date]
      );

      const [createdRows] = await conn.query(
        `SELECT
           l.id,
           l.equipment_id,
           e.name AS equipment_name,
           e.category AS equipment_category,
           l.borrower_name,
           l.quantity,
           l.borrowed_at,
           DATE_FORMAT(l.due_date, '%Y-%m-%d') AS due_date,
           l.returned_at,
           CASE
             WHEN l.returned_at IS NOT NULL THEN 'returned'
             WHEN l.due_date < CURDATE() THEN 'overdue'
             ELSE 'active'
           END AS status,
           0 AS days_overdue
         FROM loans l
         INNER JOIN equipment e ON e.id = l.equipment_id
         WHERE l.id = ?`,
        [insertResult.insertId]
      );

      return formatLoanRow(createdRows[0]);
    }, dbPool);
  }

  /**
   * Marks an active loan as returned.
   * Enforces business rule #4: a returned loan cannot be returned again.
   * @param {number|string} idParam
   */
  async function returnLoan(idParam) {
    const id = parsePositiveInt(idParam, 'loan id');

    return withTransaction(async (conn) => {
      const [existingRows] = await conn.query(
        'SELECT id, equipment_id, returned_at FROM loans WHERE id = ? FOR UPDATE',
        [id]
      );

      if (existingRows.length === 0) {
        throw new AppError(404, `Loan with id ${id} was not found.`);
      }

      if (existingRows[0].returned_at !== null) {
        throw new AppError(409, `Loan #${id} has already been returned.`);
      }

      await conn.query(
        'UPDATE loans SET returned_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id]
      );

      const [updatedRows] = await conn.query(
        `SELECT
           l.id,
           l.equipment_id,
           e.name AS equipment_name,
           e.category AS equipment_category,
           l.borrower_name,
           l.quantity,
           l.borrowed_at,
           DATE_FORMAT(l.due_date, '%Y-%m-%d') AS due_date,
           l.returned_at,
           'returned' AS status,
           0 AS days_overdue
         FROM loans l
         INNER JOIN equipment e ON e.id = l.equipment_id
         WHERE l.id = ?`,
        [id]
      );

      return formatLoanRow(updatedRows[0]);
    }, dbPool);
  }

  return {
    listLoans,
    createLoan,
    returnLoan,
  };
}

module.exports = {
  createLoanService,
  formatLoanRow,
  ...createLoanService(pool),
};
