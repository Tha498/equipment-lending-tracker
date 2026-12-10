import React from 'react';

export default function EquipmentTable({
  items,
  isLoading,
  hasActiveFilters,
  onClearFilters,
  onAddNew,
  onBorrow,
  onEdit,
  onDelete,
}) {
  if (isLoading) {
    return (
      <div className="state-box" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Loading equipment inventory...</p>
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="state-box">
        <p className="state-title">No equipment found</p>
        <p className="state-subtitle">
          {hasActiveFilters
            ? 'No equipment matches your current search or category filter.'
            : 'Add your first piece of office equipment to get started.'}
        </p>
        {hasActiveFilters ? (
          <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
            Clear Filters
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onAddNew}>
            + Add Equipment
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
            <th>Equipment</th>
            <th>Category</th>
            <th className="text-right">Total Qty</th>
            <th className="text-right">On Loan</th>
            <th className="text-right">Available</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const isOutOfStock = item.available_quantity === 0;
            return (
              <tr key={item.id}>
                <td>
                  <div className="cell-primary">{item.name}</div>
                </td>
                <td>
                  <span className="category-pill">{item.category}</span>
                </td>
                <td className="text-right tabular-nums">{item.total_quantity}</td>
                <td className="text-right tabular-nums">{item.loaned_quantity}</td>
                <td className="text-right">
                  <span
                    className={`badge ${
                      isOutOfStock ? 'badge-warning' : 'badge-success'
                    }`}
                  >
                    {item.available_quantity} available
                  </span>
                </td>
                <td className="text-right">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={isOutOfStock}
                      title={
                        isOutOfStock
                          ? 'No units available to borrow'
                          : `Borrow ${item.name}`
                      }
                      onClick={() => onBorrow(item)}
                    >
                      Borrow
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onEdit(item)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-outline"
                      onClick={() => onDelete(item)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
