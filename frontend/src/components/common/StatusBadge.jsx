import React from 'react';

export default function StatusBadge({ status, daysOverdue = 0 }) {
  if (status === 'overdue') {
    return (
      <span className="badge badge-danger">
        Overdue{daysOverdue > 0 ? ` (${daysOverdue}d)` : ''}
      </span>
    );
  }
  if (status === 'returned') {
    return <span className="badge badge-neutral">Returned</span>;
  }
  return <span className="badge badge-success">Active</span>;
}
