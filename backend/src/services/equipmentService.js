const { pool, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  parsePositiveInt,
  validateEquipmentPayload,
  parsePagination,
} = require('../utils/validation');

/**
 * Escapes LIKE wildcards (% and _) so user search strings are matched literally.
 * @param {string} value
 * @returns {string}
 */
function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Normalizes a MySQL equipment row into a consistent API object.
 * @param {Object} row
 * @returns {Object}
 */
function formatEquipmentRow(row) {
  const totalQuantity = Number(row.total_quantity);
  const loanedQuantity = Number(row.loaned_quantity || 0);
  const availableQuantity = Math.max(0, totalQuantity - loanedQuantity);
  const totalLoanRecords = Number(row.total_loan_records || 0);

  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    total_quantity: totalQuantity,
    loaned_quantity: loanedQuantity,
    available_quantity: availableQuantity,
    has_loan_history: totalLoanRecords > 0,
    created_at: row.created_at,
  };
}

/**
 * Factory creating the equipment service with an injectable MySQL pool.
 * @param {import('mysql2/promise').Pool} [dbPool=pool]
 */
function createEquipmentService(dbPool = pool) {
  /**
   * Lists equipment with computed available_quantity, search by name,
   * category filter, and pagination.
   * @param {Object} [filters={}]
   */
  async function listEquipment(filters = {}) {
    const search = typeof (filters.search ?? filters.name) === 'string'
      ? (filters.search ?? filters.name).trim()
      : '';
    const category = typeof filters.category === 'string' ? filters.category.trim() : '';
    const pagination = parsePagination(filters);

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push("e.name LIKE ? ESCAPE '\\\\'");
      params.push(`%${escapeLike(search)}%`);
    }

    if (category && category.toLowerCase() !== 'all') {
      conditions.push('e.category = ?');
      params.push(category);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countSql = `SELECT COUNT(*) AS total FROM equipment e ${whereClause}`;
    const [countRows] = await dbPool.query(countSql, params);
    const total = Number(countRows[0]?.total || 0);

    let dataSql = `
      SELECT
        e.id,
        e.name,
        e.category,
        e.total_quantity,
        COALESCE(SUM(CASE WHEN l.returned_at IS NULL THEN l.quantity ELSE 0 END), 0) AS loaned_quantity,
        COUNT(l.id) AS total_loan_records,
        e.created_at
      FROM equipment e
      LEFT JOIN loans l ON l.equipment_id = e.id
      ${whereClause}
      GROUP BY e.id, e.name, e.category, e.total_quantity, e.created_at
      ORDER BY e.created_at DESC, e.id DESC
    `;

    const dataParams = [...params];
    if (!pagination.all) {
      dataSql += ' LIMIT ? OFFSET ?';
      dataParams.push(pagination.limit, pagination.offset);
    }

    const [rows] = await dbPool.query(dataSql, dataParams);
    const [categoryRows] = await dbPool.query(
      'SELECT DISTINCT category FROM equipment ORDER BY category ASC'
    );

    const effectiveLimit = pagination.all ? Math.max(total, 1) : pagination.limit;
    const totalPages = pagination.all ? 1 : Math.max(1, Math.ceil(total / effectiveLimit));

    return {
      data: rows.map(formatEquipmentRow),
      categories: categoryRows.map((r) => r.category),
      pagination: {
        page: pagination.all ? 1 : pagination.page,
        limit: effectiveLimit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Creates a new equipment record.
   * @param {Object} payload
   */
  async function createEquipment(payload) {
    const data = validateEquipmentPayload(payload);

    const [insertResult] = await dbPool.query(
      'INSERT INTO equipment (name, category, total_quantity) VALUES (?, ?, ?)',
      [data.name, data.category, data.total_quantity]
    );

    const [rows] = await dbPool.query(
      'SELECT id, name, category, total_quantity, created_at FROM equipment WHERE id = ?',
      [insertResult.insertId]
    );

    return formatEquipmentRow({
      ...rows[0],
      loaned_quantity: 0,
      total_loan_records: 0,
    });
  }

  /**
   * Updates an existing equipment record.
   * Enforces business rule #6: total_quantity cannot be reduced below quantity currently on loan.
   * @param {number|string} idParam
   * @param {Object} payload
   */
  async function updateEquipment(idParam, payload) {
    const id = parsePositiveInt(idParam, 'equipment id');
    const data = validateEquipmentPayload(payload);

    return withTransaction(async (conn) => {
      const [existingRows] = await conn.query(
        'SELECT id, name, category, total_quantity, created_at FROM equipment WHERE id = ? FOR UPDATE',
        [id]
      );

      if (existingRows.length === 0) {
        throw new AppError(404, `Equipment with id ${id} was not found.`);
      }

      const [loanStatsRows] = await conn.query(
        `SELECT
           COALESCE(SUM(CASE WHEN returned_at IS NULL THEN quantity ELSE 0 END), 0) AS loaned_quantity,
           COUNT(id) AS total_loan_records
         FROM loans
         WHERE equipment_id = ?`,
        [id]
      );

      const loanedQuantity = Number(loanStatsRows[0]?.loaned_quantity || 0);
      const totalLoanRecords = Number(loanStatsRows[0]?.total_loan_records || 0);

      if (data.total_quantity < loanedQuantity) {
        throw new AppError(
          409,
          `Total quantity (${data.total_quantity}) cannot be reduced below the quantity currently on loan (${loanedQuantity}).`
        );
      }

      await conn.query(
        'UPDATE equipment SET name = ?, category = ?, total_quantity = ? WHERE id = ?',
        [data.name, data.category, data.total_quantity, id]
      );

      return formatEquipmentRow({
        id,
        name: data.name,
        category: data.category,
        total_quantity: data.total_quantity,
        loaned_quantity: loanedQuantity,
        total_loan_records: totalLoanRecords,
        created_at: existingRows[0].created_at,
      });
    }, dbPool);
  }

  /**
   * Deletes an equipment record.
   * Enforces business rule #5: equipment with any loan history cannot be deleted.
   * @param {number|string} idParam
   */
  async function deleteEquipment(idParam) {
    const id = parsePositiveInt(idParam, 'equipment id');

    return withTransaction(async (conn) => {
      const [existingRows] = await conn.query(
        'SELECT id, name FROM equipment WHERE id = ? FOR UPDATE',
        [id]
      );

      if (existingRows.length === 0) {
        throw new AppError(404, `Equipment with id ${id} was not found.`);
      }

      const [loanCountRows] = await conn.query(
        'SELECT COUNT(*) AS loan_count FROM loans WHERE equipment_id = ?',
        [id]
      );

      const loanCount = Number(loanCountRows[0]?.loan_count || 0);
      if (loanCount > 0) {
        throw new AppError(
          409,
          `Cannot delete "${existingRows[0].name}" because it has existing loan history (${loanCount} loan record${loanCount === 1 ? '' : 's'}).`
        );
      }

      await conn.query('DELETE FROM equipment WHERE id = ?', [id]);

      return {
        message: 'Equipment deleted successfully.',
        id,
      };
    }, dbPool);
  }

  return {
    listEquipment,
    createEquipment,
    updateEquipment,
    deleteEquipment,
  };
}

module.exports = {
  createEquipmentService,
  formatEquipmentRow,
  ...createEquipmentService(pool),
};
