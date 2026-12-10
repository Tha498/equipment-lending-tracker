const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/utils/AppError');
const { createEquipmentService, formatEquipmentRow } = require('../src/services/equipmentService');

function createMockDb(queryHandler) {
  const txEvents = [];
  const conn = {
    async beginTransaction() {
      txEvents.push('begin');
    },
    async commit() {
      txEvents.push('commit');
    },
    async rollback() {
      txEvents.push('rollback');
    },
    release() {
      txEvents.push('release');
    },
    async query(sql, params) {
      return queryHandler(sql, params, txEvents);
    },
  };

  const pool = {
    async query(sql, params) {
      return queryHandler(sql, params, txEvents);
    },
    async getConnection() {
      return conn;
    },
  };

  return { pool, txEvents };
}

test('Rule #1: available_quantity equals total_quantity minus unreturned loans', () => {
  const row = formatEquipmentRow({
    id: 1,
    name: 'Dell Latitude 5540',
    category: 'Laptop',
    total_quantity: 5,
    loaned_quantity: 2,
    total_loan_records: 3,
    created_at: '2026-12-10T00:00:00Z',
  });

  assert.equal(row.total_quantity, 5);
  assert.equal(row.loaned_quantity, 2);
  assert.equal(row.available_quantity, 3);
  assert.equal(row.has_loan_history, true);
});

test('Rule #6: updateEquipment rejects reducing total_quantity below currently loaned quantity with 409', async () => {
  const { pool, txEvents } = createMockDb(async (sql) => {
    if (sql.includes('FROM equipment WHERE id = ? FOR UPDATE')) {
      return [[{ id: 1, name: 'Dell Latitude', category: 'Laptop', total_quantity: 5, created_at: '2026-12-10' }]];
    }
    if (sql.includes('FROM loans')) {
      return [[{ loaned_quantity: 3, total_loan_records: 2 }]];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  const service = createEquipmentService(pool);

  await assert.rejects(
    () => service.updateEquipment(1, { name: 'Dell Latitude', category: 'Laptop', total_quantity: 2 }),
    (err) =>
      err instanceof AppError &&
      err.statusCode === 409 &&
      err.message.includes('cannot be reduced below the quantity currently on loan (3)')
  );

  assert.deepEqual(txEvents, ['begin', 'rollback', 'release']);
});

test('Rule #6: updateEquipment allows reducing total_quantity down to exact currently loaned quantity', async () => {
  const { pool, txEvents } = createMockDb(async (sql) => {
    if (sql.includes('FROM equipment WHERE id = ? FOR UPDATE')) {
      return [[{ id: 1, name: 'Dell Latitude', category: 'Laptop', total_quantity: 5, created_at: '2026-12-10' }]];
    }
    if (sql.includes('FROM loans')) {
      return [[{ loaned_quantity: 3, total_loan_records: 2 }]];
    }
    if (sql.startsWith('UPDATE equipment')) {
      return [{ affectedRows: 1 }];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  const service = createEquipmentService(pool);
  const updated = await service.updateEquipment(1, {
    name: 'Dell Latitude',
    category: 'Laptop',
    total_quantity: 3,
  });

  assert.equal(updated.total_quantity, 3);
  assert.equal(updated.loaned_quantity, 3);
  assert.equal(updated.available_quantity, 0);
  assert.deepEqual(txEvents, ['begin', 'commit', 'release']);
});

test('updateEquipment returns 404 when equipment does not exist', async () => {
  const { pool, txEvents } = createMockDb(async () => [[]]);
  const service = createEquipmentService(pool);

  await assert.rejects(
    () => service.updateEquipment(999, { name: 'Monitor', category: 'Monitor', total_quantity: 2 }),
    (err) => err instanceof AppError && err.statusCode === 404
  );
  assert.deepEqual(txEvents, ['begin', 'rollback', 'release']);
});

test('Rule #5: deleteEquipment rejects equipment with loan history with 409', async () => {
  const { pool, txEvents } = createMockDb(async (sql) => {
    if (sql.includes('FROM equipment WHERE id = ? FOR UPDATE')) {
      return [[{ id: 1, name: 'Sony Alpha a7 IV' }]];
    }
    if (sql.includes('COUNT(*) AS loan_count')) {
      return [[{ loan_count: 1 }]];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  const service = createEquipmentService(pool);

  await assert.rejects(
    () => service.deleteEquipment(1),
    (err) =>
      err instanceof AppError &&
      err.statusCode === 409 &&
      err.message.includes('existing loan history')
  );
  assert.deepEqual(txEvents, ['begin', 'rollback', 'release']);
});

test('deleteEquipment succeeds when equipment has no loan history', async () => {
  const { pool, txEvents } = createMockDb(async (sql) => {
    if (sql.includes('FROM equipment WHERE id = ? FOR UPDATE')) {
      return [[{ id: 6, name: 'Canon EOS R6 Mark II' }]];
    }
    if (sql.includes('COUNT(*) AS loan_count')) {
      return [[{ loan_count: 0 }]];
    }
    if (sql.startsWith('DELETE FROM equipment')) {
      return [{ affectedRows: 1 }];
    }
    throw new Error(`Unexpected SQL: ${sql}`);
  });

  const service = createEquipmentService(pool);
  const result = await service.deleteEquipment(6);

  assert.equal(result.id, 6);
  assert.deepEqual(txEvents, ['begin', 'commit', 'release']);
});
