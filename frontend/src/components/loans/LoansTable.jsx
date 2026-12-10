import React from 'react';
import StatusBadge from '../common/StatusBadge';
import { formatDateOnly, formatDateTime } from '../../utils/dateUtils';

export default function LoansTable({
  loans,
  isLoading,
  returningLoanId,
  hasActiveFilters,
  onClearFilters,
  onBorrowNew,
  onReturnLoan,
}) {
  if (isLoading) {
    return (
      <div className="state-box" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Loading loans...</p>
      </div>
    );
  }

  if (!loans || loans.length === 0) {
    return (
      <div className="state-box">
        <p className="state-title">No loans found</p>
        <p className="state-subtitle">
          {hasActiveFilters
            ? 'No loan records match the selected status filter or search query.'
            : 'No equipment has been borrowed yet.'}
        </p>
        {hasActiveFilters ? (
          <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
            Show All Loans
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onBorrowNew}>
            + Borrow Equipment
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="table-responsive">
      <table className="data-table">
        <thead>
          <tr>
            <th>Borrower</th>
            <th>Equipment</th>
            <th className="text-right">Qty</th>
            <th>Borrowed On</th>
            <th>Due Date</th>
            <th>Status</th>
            <th>Returned On</th>
            <th className="text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {loans.map((loan) => {
            const isOverdue = loan.status === 'overdue';
            const isReturned = loan.status === 'returned';
            const isReturning = returningLoanId === loan.id;

            return (
              <tr key={loan.id} className={isOverdue ? 'row-overdue' : ''}>
                <td>
                  <div className="cell-primary">{loan.borrower_name}</div>
                </td>
                <td>
                  <div className="cell-primary">{loan.equipment_name}</div>
                  <div className="cell-secondary">{loan.equipment_category}</div>
                </td>
                <td className="text-right tabular-nums">{loan.quantity}</td>
                <td>{formatDateTime(loan.borrowed_at)}</td>
                <td>
                  <span className={isOverdue ? 'text-danger-bold' : ''}>
                    {formatDateOnly(loan.due_date)}
                  </span>
                </td>
                <td>
                  <StatusBadge status={loan.status} daysOverdue={loan.days_overdue} />
                </td>
                <td>{loan.returned_at ? formatDateTime(loan.returned_at) : '—'}</td>
                <td className="text-right">
                  {isReturned ? (
                    <span className="muted-label">Completed</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-success-outline"
                      disabled={isReturning}
                      onClick={() => onReturnLoan(loan)}
                    >
                      {isReturning ? 'Returning...' : 'Mark Returned'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
