import React, { useCallback, useEffect, useState } from 'react';
import { loansApi } from '../../api/client';
import Alert from '../common/Alert';
import Pagination from '../common/Pagination';
import LoansTable from './LoansTable';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'returned', label: 'Returned' },
];

export default function LoansPage({
  refreshToken,
  onBorrowNew,
  onLoanChanged,
}) {
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({ all: 0, active: 0, overdue: 0, returned: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [returningLoanId, setReturningLoanId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchLoans = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await loansApi.list({
        status: statusFilter,
        search: debouncedSearch,
        page,
        limit: 8,
      });
      setLoans(response.data || []);
      setSummary(response.summary || { all: 0, active: 0, overdue: 0, returned: 0 });
      setPagination(response.pagination || { page: 1, limit: 8, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Failed to load loans.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, debouncedSearch, page, refreshToken]);

  useEffect(() => {
    fetchLoans();
  }, [fetchLoans]);

  function handleStatusChange(nextStatus) {
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleClearFilters() {
    setStatusFilter('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }

  async function handleReturnLoan(loan) {
    setReturningLoanId(loan.id);
    setError('');
    setFeedback('');
    try {
      await loansApi.returnLoan(loan.id);
      setFeedback(
        `Marked ${loan.quantity} × "${loan.equipment_name}" borrowed by ${loan.borrower_name} as returned.`
      );
      await fetchLoans();
      onLoanChanged?.();
    } catch (err) {
      setError(err.message || 'Failed to mark loan as returned.');
    } finally {
      setReturningLoanId(null);
    }
  }

  const hasActiveFilters = statusFilter !== 'all' || Boolean(debouncedSearch);

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Equipment Loans</h2>
          <p className="card-subtitle">
            Track borrowed equipment, filter by status, and mark returned items.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onBorrowNew}>
          + Borrow Equipment
        </button>
      </div>

      <div className="toolbar toolbar-loans">
        <div className="status-pills" role="tablist" aria-label="Filter loans by status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.key}
              className={`pill-btn ${statusFilter === tab.key ? 'pill-btn-active' : ''} ${
                tab.key === 'overdue' && summary.overdue > 0 ? 'pill-btn-overdue' : ''
              }`}
              onClick={() => handleStatusChange(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="pill-count">{summary[tab.key] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="search-field">
          <input
            type="search"
            className="input"
            placeholder="Search by borrower or equipment..."
            aria-label="Search loans by borrower or equipment"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
      </div>

      {feedback && (
        <Alert
          type="success"
          message={feedback}
          onClose={() => setFeedback('')}
        />
      )}

      {error && (
        <Alert
          type="error"
          message={error}
          onRetry={fetchLoans}
          onClose={() => setError('')}
        />
      )}

      <LoansTable
        loans={loans}
        isLoading={isLoading}
        returningLoanId={returningLoanId}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
        onBorrowNew={onBorrowNew}
        onReturnLoan={handleReturnLoan}
      />

      <Pagination pagination={pagination} onPageChange={setPage} />
    </section>
  );
}
