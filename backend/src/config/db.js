const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME || 'equipment_lending_tracker',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Executes a callback inside a database transaction.
 * Automatically commits on success or rolls back on error, and releases the connection.
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} callback
 * @param {import('mysql2/promise').Pool} [dbPool=pool]
 * @returns {Promise<T>}
 */
async function withTransaction(callback, dbPool = pool) {
  const connection = await dbPool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Preserve original error if rollback itself fails
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  withTransaction,
};
