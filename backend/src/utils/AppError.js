/**
 * Custom application error carrying an HTTP status code and optional details.
 */
class AppError extends Error {
  /**
   * @param {number} statusCode - HTTP status code (e.g. 400, 404, 409)
   * @param {string} message - Human-readable error message
   * @param {Object} [details] - Optional field-level validation errors or metadata
   */
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

module.exports = AppError;
