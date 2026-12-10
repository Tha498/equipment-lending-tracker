import React from 'react';

export default function Alert({ type = 'error', message, onRetry, onClose }) {
  if (!message) return null;

  return (
    <div className={`alert alert-${type}`} role="alert">
      <div className="alert-content">
        <span className="alert-icon" aria-hidden="true">
          {type === 'success' ? '✓' : type === 'warning' ? '!' : '⚠'}
        </span>
        <span>{message}</span>
      </div>
      <div className="alert-actions">
        {onRetry && (
          <button type="button" className="btn btn-sm btn-secondary" onClick={onRetry}>
            Retry
          </button>
        )}
        {onClose && (
          <button
            type="button"
            className="alert-close"
            onClick={onClose}
            aria-label="Dismiss message"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
