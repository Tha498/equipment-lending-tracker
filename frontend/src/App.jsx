import React, { useCallback, useEffect, useState } from 'react';
import { equipmentApi, loansApi } from './api/client';
import Alert from './components/common/Alert';
import EquipmentPage from './components/equipment/EquipmentPage';
import BorrowModal from './components/loans/BorrowModal';
import LoansPage from './components/loans/LoansPage';

export default function App() {
  const [activeTab, setActiveTab] = useState('equipment');
  const [refreshToken, setRefreshToken] = useState(0);

  const [allEquipment, setAllEquipment] = useState([]);
  const [loanSummary, setLoanSummary] = useState({ all: 0, active: 0, overdue: 0, returned: 0 });
  const [statsError, setStatsError] = useState('');

  const [isBorrowOpen, setIsBorrowOpen] = useState(false);
  const [borrowEquipmentId, setBorrowEquipmentId] = useState(null);
  const [globalSuccess, setGlobalSuccess] = useState('');

  const loadDashboardOverview = useCallback(async () => {
    setStatsError('');
    try {
      const [equipRes, loansRes] = await Promise.all([
        equipmentApi.list({ all: 'true' }),
        loansApi.list({ limit: 1 }),
      ]);
      setAllEquipment(equipRes.data || []);
      setLoanSummary(loansRes.summary || { all: 0, active: 0, overdue: 0, returned: 0 });
    } catch (err) {
      setStatsError(err.message || 'Unable to fetch dashboard summary.');
    }
  }, []);

  useEffect(() => {
    loadDashboardOverview();
  }, [loadDashboardOverview, refreshToken]);

  const triggerRefresh = useCallback(() => {
    setRefreshToken((n) => n + 1);
  }, []);

  function handleOpenBorrow(equipmentItem = null) {
    setBorrowEquipmentId(equipmentItem ? equipmentItem.id : null);
    setIsBorrowOpen(true);
  }

  async function handleBorrowSubmit(payload) {
    const res = await loansApi.create(payload);
    const created = res.data;
    setIsBorrowOpen(false);
    setBorrowEquipmentId(null);
    setGlobalSuccess(
      `Loan recorded: ${created.quantity} × "${created.equipment_name}" lent to ${created.borrower_name}.`
    );
    triggerRefresh();
  }

  const totalUnits = allEquipment.reduce((sum, item) => sum + item.total_quantity, 0);
  const availableUnits = allEquipment.reduce((sum, item) => sum + item.available_quantity, 0);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="container header-inner">
          <div className="brand">
            <div className="brand-badge" aria-hidden="true">
              ELT
            </div>
            <div>
              <h1>Equipment Lending Tracker</h1>
              <p>Office inventory &amp; employee loan management</p>
            </div>
          </div>

          <div className="header-actions">
            <nav className="nav-tabs" aria-label="Main sections">
              <button
                type="button"
                className={`nav-tab ${activeTab === 'equipment' ? 'nav-tab-active' : ''}`}
                onClick={() => setActiveTab('equipment')}
              >
                Equipment
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'loans' ? 'nav-tab-active' : ''}`}
                onClick={() => setActiveTab('loans')}
              >
                Loans
                {loanSummary.overdue > 0 && (
                  <span className="nav-badge-danger" title="Overdue loans">
                    {loanSummary.overdue}
                  </span>
                )}
              </button>
            </nav>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleOpenBorrow(null)}
            >
              + Borrow Equipment
            </button>
          </div>
        </div>
      </header>

      <main className="container main-content">
        <section className="stats-grid" aria-label="Inventory summary">
          <div className="stat-card">
            <span className="stat-label">Equipment Items</span>
            <strong className="stat-value">{allEquipment.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Available Units</span>
            <strong className="stat-value text-success">
              {availableUnits} <span className="stat-sub">/ {totalUnits}</span>
            </strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Active Loans</span>
            <strong className="stat-value">{loanSummary.active}</strong>
          </div>
          <div className={`stat-card ${loanSummary.overdue > 0 ? 'stat-card-alert' : ''}`}>
            <span className="stat-label">Overdue Loans</span>
            <strong className={`stat-value ${loanSummary.overdue > 0 ? 'text-danger' : ''}`}>
              {loanSummary.overdue}
            </strong>
          </div>
        </section>

        {globalSuccess && (
          <Alert
            type="success"
            message={globalSuccess}
            onClose={() => setGlobalSuccess('')}
          />
        )}

        {statsError && allEquipment.length === 0 && (
          <Alert
            type="warning"
            message={statsError}
            onRetry={loadDashboardOverview}
            onClose={() => setStatsError('')}
          />
        )}

        {activeTab === 'equipment' ? (
          <EquipmentPage
            refreshToken={refreshToken}
            onBorrowEquipment={handleOpenBorrow}
            onInventoryChanged={triggerRefresh}
          />
        ) : (
          <LoansPage
            refreshToken={refreshToken}
            onBorrowNew={() => handleOpenBorrow(null)}
            onLoanChanged={triggerRefresh}
          />
        )}
      </main>

      <BorrowModal
        isOpen={isBorrowOpen}
        equipmentList={allEquipment}
        preselectedEquipmentId={borrowEquipmentId}
        onSubmit={handleBorrowSubmit}
        onClose={() => {
          setIsBorrowOpen(false);
          setBorrowEquipmentId(null);
        }}
      />
    </div>
  );
}
