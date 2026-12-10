const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const {
  parsePositiveInt,
  validateEquipmentPayload,
  validateLoanPayload,
  parsePagination,
} = require('../src/utils/validation');

test('parsePositiveInt accepts positive integers and rejects invalid ids', () => {
  assert.equal(parsePositiveInt('5', 'equipment id'), 5);
  assert.equal(parsePositiveInt(1, 'equipment id'), 1);

  for (const invalid of ['0', '-2', 'abc', '1.5', '', null, undefined]) {
    assert.throws(
      () => parsePositiveInt(invalid, 'equipment id'),
      (err) => err instanceof AppError && err.statusCode === 400
    );
  }
});

test('validateEquipmentPayload trims strings and validates total_quantity', () => {
  const valid = validateEquipmentPayload({
    name: '  Dell XPS 15  ',
    category: '  Laptop ',
    total_quantity: 4,
  });
  assert.deepEqual(valid, {
    name: 'Dell XPS 15',
    category: 'Laptop',
    total_quantity: 4,
  });

  // Zero quantity is permitted for out-of-stock item creation
  assert.equal(
    validateEquipmentPayload({ name: 'Tripod', category: 'Accessory', total_quantity: 0 }).total_quantity,
    0
  );

  // Reject missing name, negative quantity, float quantity
  assert.throws(
    () => validateEquipmentPayload({ name: '   ', category: 'Laptop', total_quantity: 2 }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
  assert.throws(
    () => validateEquipmentPayload({ name: 'Laptop', category: 'Laptop', total_quantity: -1 }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
  assert.throws(
    () => validateEquipmentPayload({ name: 'Laptop', category: 'Laptop', total_quantity: 1.5 }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
});

test('validateLoanPayload enforces rule #3 (quantity >= 1 and due_date not in the past)', () => {
  const today = '2026-12-10';

  // Due today is valid
  const dueToday = validateLoanPayload(
    {
      equipment_id: 1,
      borrower_name: '  Amaya Jayawardena  ',
      quantity: 1,
      due_date: '2026-12-10',
    },
    today
  );
  assert.equal(dueToday.borrower_name, 'Amaya Jayawardena');
  assert.equal(dueToday.quantity, 1);

  // Due in future is valid
  const dueFuture = validateLoanPayload(
    {
      equipment_id: 2,
      borrower_name: 'Sahan',
      quantity: 3,
      due_date: '2026-12-15',
    },
    today
  );
  assert.equal(dueFuture.due_date, '2026-12-15');

  // Quantity 0 or negative -> 400
  assert.throws(
    () =>
      validateLoanPayload(
        { equipment_id: 1, borrower_name: 'Sahan', quantity: 0, due_date: '2026-12-12' },
        today
      ),
    (err) => err instanceof AppError && err.statusCode === 400 && /at least 1/i.test(err.message)
  );

  // Due date in the past -> 400
  assert.throws(
    () =>
      validateLoanPayload(
        { equipment_id: 1, borrower_name: 'Sahan', quantity: 1, due_date: '2026-12-09' },
        today
      ),
    (err) => err instanceof AppError && err.statusCode === 400 && /past/i.test(err.message)
  );

  // Invalid calendar date (Feb 30) -> 400
  assert.throws(
    () =>
      validateLoanPayload(
        { equipment_id: 1, borrower_name: 'Sahan', quantity: 1, due_date: '2026-02-30' },
        today
      ),
    (err) => err instanceof AppError && err.statusCode === 400
  );
});

test('parsePagination applies safe defaults and caps limit at 100', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 10, offset: 0, all: false });
  assert.deepEqual(parsePagination({ page: '3', limit: '25' }), {
    page: 3,
    limit: 25,
    offset: 50,
    all: false,
  });
  assert.deepEqual(parsePagination({ page: '0', limit: '500', all: 'true' }), {
    page: 1,
    limit: 100,
    offset: 0,
    all: true,
  });
});
