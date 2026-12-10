const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { createLoanService } = require('../src/services/loanService');

function createStatefulMockPool({ totalQuantity = 2, initialLoaned = 0 } = {}) {
  let loaned = initialLoaned;
  let nextLoanId = 10;
  let lockChain = Promise.resolve();
  const capturedQueries = [];

  const pool = {
    async query(sql, params) {
      capturedQueries.push({ sql, params });
      return [[]];
    },
    async getConnection() {
      let releaseLock;
      const prevLock = lockChain;
      let acquired = false;

      const conn = {
        async beginTransaction() {},
        async commit() {
          if (acquired && releaseLock) {
            releaseLock();
            acquired = false;
          }
        },
        async rollback() {
          if (acquired && releaseLock) {
            releaseLock();
            acquired = false;
          }
        },
        release() {
          if (acquired && releaseLock) {
            releaseLock();
            acquired = false;
          }
        },
        async query(sql, params) {
          capturedQueries.push({ sql, params });

          if (sql.includes('FROM equipment WHERE id = ? FOR UPDATE')) {
            // Simulate InnoDB row-level lock serialization for SELECT ... FOR UPDATE
            const currentLock = new Promise((resolve) => {
              releaseLock = resolve;
            });
            const waitFor = lockChain;
            lockChain = waitFor.then(() => currentLock);
            await waitFor;
            acquired = true;

            if (Number(params[0]) !== 1) return [[]];
            return [[{ id: 1, name: 'Sony Alpha a7 IV', category: 'Camera', total_quantity: totalQuantity }]];
          }

          if (sql.includes('COALESCE(SUM(quantity), 0) AS loaned_quantity')) {
            return [[{ loaned_quantity: loaned }]];
          }

          if (sql.startsWith('INSERT INTO loans')) {
            const qty = Number(params[2]);
            loaned += qty;
            nextLoanId += 1;
            return [{ insertId: nextLoanId }];
          }

          if (sql.includes('FROM loans l') && sql.includes('WHERE l.id = ?')) {
            return [[{
              id: params[0],
              equipment_id: 1,
              equipment_name: 'Sony Alpha a7 IV',
              equipment_category: 'Camera',
              borrower_name: 'Tester',
              quantity: 1,
              borrowed_at: '2026-12-10T05:00:00Z',
              due_date: '2026-12-15',
              returned_at: null,
              status: 'active',
              days_overdue: 0,
            }]];
          }

          throw new Error(`Unexpected SQL: ${sql}`);
        },
      };

      return conn;
    },
  };

  return { pool, capturedQueries };
}

test('Rule #2: createLoan rejects borrowing more than available quantity with 409', async () => {
  const { pool } = createStatefulMockPool({ totalQuantity: 3, initialLoaned: 2 });
  const service = createLoanService(pool);

  await assert.rejects(
    () =>
      service.createLoan(
        {
          equipment_id: 1,
          borrower_name: 'Kasun Perera',
          quantity: 2,
          due_date: '2026-12-15',
        },
        '2026-12-10'
      ),
    (err) =>
      err instanceof AppError &&
      err.statusCode === 409 &&
      err.message.includes('Only 1 unit(s) currently available')
  );
});

test('createLoan returns 404 when equipment does not exist', async () => {
  const { pool } = createStatefulMockPool({ totalQuantity: 3, initialLoaned: 0 });
  const service = createLoanService(pool);

  await assert.rejects(
    () =>
      service.createLoan(
        {
          equipment_id: 999,
          borrower_name: 'Kasun Perera',
          quantity: 1,
          due_date: '2026-12-15',
        },
        '2026-12-10'
      ),
    (err) => err instanceof AppError && err.statusCode === 404
  );
});

test('Bonus concurrency: two simultaneous requests for the last item allow only one 201 and reject the second with 409', async () => {
  const { pool, capturedQueries } = createStatefulMockPool({ totalQuantity: 1, initialLoaned: 0 });
  const service = createLoanService(pool);

  const results = await Promise.allSettled([
    service.createLoan(
      { equipment_id: 1, borrower_name: 'Alice', quantity: 1, due_date: '2026-12-15' },
      '2026-12-10'
    ),
    service.createLoan(
      { equipment_id: 1, borrower_name: 'Bob', quantity: 1, due_date: '2026-12-15' },
      '2026-12-10'
    ),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.statusCode, 409);
  assert.ok(
    capturedQueries.some((q) => q.sql.includes('FOR UPDATE')),
    'Expected row-level FOR UPDATE lock query'
  );
});

test('Rule #4: returnLoan rejects returning an already returned loan with 409', async () => {
  const txEvents = [];
  const pool = {
    async getConnection() {
      return {
        async beginTransaction() { txEvents.push('begin'); },
        async commit() { txEvents.push('commit'); },
        async rollback() { txEvents.push('rollback'); },
        release() { txEvents.push('release'); },
        async query(sql) {
          if (sql.includes('FROM loans WHERE id = ? FOR UPDATE')) {
            return [[{ id: 3, equipment_id: 1, returned_at: '2026-12-08T10:00:00Z' }]];
          }
          throw new Error(`Unexpected SQL: ${sql}`);
        },
      };
    },
  };

  const service = createLoanService(pool);

  await assert.rejects(
    () => service.returnLoan(3),
    (err) =>
      err instanceof AppError &&
      err.statusCode === 409 &&
      err.message.includes('already been returned')
  );
  assert.deepEqual(txEvents, ['begin', 'rollback', 'release']);
});

test('returnLoan returns 404 when loan does not exist', async () => {
  const pool = {
    async getConnection() {
      return {
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
        async query() {
          return [[]];
        },
      };
    },
  };

  const service = createLoanService(pool);

  await assert.rejects(
    () => service.returnLoan(404),
    (err) => err instanceof AppError && err.statusCode === 404
  );
});

test('listLoans rejects invalid status filter with 400', async () => {
  const pool = { async query() { return [[]]; } };
  const service = createLoanService(pool);

  await assert.rejects(
    () => service.listLoans({ status: 'unknown' }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
});
