const AppError = require('./AppError');

/**
 * Returns today's local calendar date formatted as YYYY-MM-DD.
 * @returns {string}
 */
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 * @param {unknown} value
 * @returns {boolean}
 */
function isValidDateString(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses and validates an integer field.
 * Rejects booleans, floats, empty strings, and non-numeric values.
 * @param {unknown} value
 * @returns {number|null}
 */
function parseStrictInt(value) {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num)) {
    return null;
  }
  return num;
}

/**
 * Validates a positive integer ID (e.g. route param).
 * @param {unknown} value
 * @param {string} [fieldName='id']
 * @returns {number}
 */
function parsePositiveInt(value, fieldName = 'id') {
  const parsed = parseStrictInt(value);
  if (parsed === null || parsed < 1) {
    throw new AppError(400, `Invalid ${fieldName}. Must be a positive integer.`);
  }
  return parsed;
}

/**
 * Validates payload for creating or updating an equipment record.
 * @param {Object} payload
 * @returns {{ name: string, category: string, total_quantity: number }}
 */
function validateEquipmentPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new AppError(400, 'Request body is required.');
  }

  const errors = {};
  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  const rawCategory = typeof payload.category === 'string' ? payload.category.trim() : '';
  const totalQuantity = parseStrictInt(payload.total_quantity);

  if (!rawName) {
    errors.name = 'Equipment name is required.';
  } else if (rawName.length > 150) {
    errors.name = 'Equipment name must be 150 characters or fewer.';
  }

  if (!rawCategory) {
    errors.category = 'Category is required.';
  } else if (rawCategory.length > 80) {
    errors.category = 'Category must be 80 characters or fewer.';
  }

  if (totalQuantity === null || totalQuantity < 0) {
    errors.total_quantity = 'Total quantity must be an integer of 0 or greater.';
  }

  if (Object.keys(errors).length > 0) {
    const firstError = Object.values(errors)[0];
    throw new AppError(400, firstError, errors);
  }

  return {
    name: rawName,
    category: rawCategory,
    total_quantity: totalQuantity,
  };
}

/**
 * Validates payload for borrowing equipment (creating a loan).
 * Enforces business rule #3: loan quantity >= 1 and due_date not in the past.
 * @param {Object} payload
 * @param {string} [todayStr] - Optional YYYY-MM-DD override for deterministic testing
 * @returns {{ equipment_id: number, borrower_name: string, quantity: number, due_date: string }}
 */
function validateLoanPayload(payload, todayStr = getTodayDateString()) {
  if (!payload || typeof payload !== 'object') {
    throw new AppError(400, 'Request body is required.');
  }

  const errors = {};
  const equipmentId = parseStrictInt(payload.equipment_id);
  const borrowerName = typeof payload.borrower_name === 'string' ? payload.borrower_name.trim() : '';
  const quantity = parseStrictInt(payload.quantity);
  const dueDate = typeof payload.due_date === 'string' ? payload.due_date.trim() : '';

  if (equipmentId === null || equipmentId < 1) {
    errors.equipment_id = 'Valid equipment_id is required.';
  }

  if (!borrowerName) {
    errors.borrower_name = 'Borrower name is required.';
  } else if (borrowerName.length > 150) {
    errors.borrower_name = 'Borrower name must be 150 characters or fewer.';
  }

  if (quantity === null || quantity < 1) {
    errors.quantity = 'Loan quantity must be at least 1.';
  }

  if (!dueDate) {
    errors.due_date = 'Due date is required.';
  } else if (!isValidDateString(dueDate)) {
    errors.due_date = 'Due date must be a valid date in YYYY-MM-DD format.';
  } else if (dueDate < todayStr) {
    errors.due_date = 'Due date cannot be in the past.';
  }

  if (Object.keys(errors).length > 0) {
    const firstError = Object.values(errors)[0];
    throw new AppError(400, firstError, errors);
  }

  return {
    equipment_id: equipmentId,
    borrower_name: borrowerName,
    quantity,
    due_date: dueDate,
  };
}

/**
 * Parses pagination query parameters safely.
 * @param {Object} query
 * @returns {{ page: number, limit: number, offset: number, all: boolean }}
 */
function parsePagination(query = {}) {
  const all = String(query.all || '').toLowerCase() === 'true';
  let page = parseStrictInt(query.page);
  let limit = parseStrictInt(query.limit);

  if (page === null || page < 1) page = 1;
  if (limit === null || limit < 1) limit = 10;
  if (limit > 100) limit = 100;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    all,
  };
}

module.exports = {
  getTodayDateString,
  isValidDateString,
  parseStrictInt,
  parsePositiveInt,
  validateEquipmentPayload,
  validateLoanPayload,
  parsePagination,
};
