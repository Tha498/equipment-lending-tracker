const AppError = require('../utils/AppError');

/**
 * Handles requests to unknown API routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Global Express error-handling middleware.
 * Ensures clear, consistent JSON error responses across all endpoints.
 */
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    const body = { error: err.message };
    if (err.details) {
      body.details = err.details;
    }
    return res.status(err.statusCode).json(body);
  }

  // Invalid JSON syntax in request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON payload.',
    });
  }

  // MySQL foreign key constraint violation (safety net)
  if (err && (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451)) {
    return res.status(409).json({
      error: 'Operation conflicts with existing related loan records.',
    });
  }

  // MySQL check constraint violation (safety net)
  if (err && (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.errno === 3819)) {
    return res.status(400).json({
      error: 'Input violates database validation constraints.',
    });
  }

  console.error('[Unhandled Error]', err);
  return res.status(500).json({
    error: 'Internal server error. Please try again later.',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
