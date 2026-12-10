import React, { useEffect, useMemo, useState } from 'react';
import { getTodayDateInputValue } from '../../utils/dateUtils';

export default function BorrowModal({
  isOpen,
  equipmentList = [],
  preselectedEquipmentId = null,
  onSubmit,
  onClose,
}) {
  const todayStr = getTodayDateInputValue();

  const [equipmentId, setEquipmentId] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [dueDate, setDueDate] = useState(todayStr);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const firstAvailable = equipmentList.find((item) => item.available_quantity > 0);
    const defaultId = preselectedEquipmentId
      ? String(preselectedEquipmentId)
      : firstAvailable
      ? String(firstAvailable.id)
      : '';

    // Default due date to 7 days from today for convenience
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const defaultDue = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(nextWeek.getDate()).padStart(2, '0')}`;

    setEquipmentId(defaultId);
    setBorrowerName('');
    setQuantity('1');
    setDueDate(defaultDue);
    setFieldErrors({});
    setServerError('');
    setIsSubmitting(false);
  }, [isOpen, preselectedEquipmentId, equipmentList]);

  const selectedEquipment = useMemo(
    () => equipmentList.find((item) => String(item.id) === String(equipmentId)) || null,
    [equipmentList, equipmentId]
  );

  if (!isOpen) return null;

  const hasAnyAvailable = equipmentList.some((item) => item.available_quantity > 0);

  function validate() {
    const errors = {};
    const parsedQty = Number(quantity);

    if (!equipmentId) {
      errors.equipment_id = 'Please select an equipment item.';
    } else if (selectedEquipment && selectedEquipment.available_quantity < 1) {
      errors.equipment_id = 'Selected equipment has 0 units available.';
    }

    if (!borrowerName.trim()) {
      errors.borrower_name = 'Borrower name is required.';
    } else if (borrowerName.trim().length > 150) {
      errors.borrower_name = 'Borrower name must be 150 characters or fewer.';
    }

    if (quantity === '' || !Number.isInteger(parsedQty) || parsedQty < 1) {
      errors.quantity = 'Quantity must be at least 1.';
    } else if (selectedEquipment && parsedQty > selectedEquipment.available_quantity) {
      errors.quantity = `Cannot exceed available quantity (${selectedEquipment.available_quantity}).`;
    }

    if (!dueDate) {
      errors.due_date = 'Due date is required.';
    } else if (dueDate < todayStr) {
      errors.due_date = 'Due date cannot be in the past.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        equipment_id: Number(equipmentId),
        borrower_name: borrowerName.trim(),
        quantity: Number(quantity),
        due_date: dueDate,
      });
    } catch (err) {
      setServerError(err.message || 'Failed to create loan.');
      if (err.details) {
        setFieldErrors((prev) => ({ ...prev, ...err.details }));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="borrow-form-title">
      <div className="modal">
        <div className="modal-header">
          <h2 id="borrow-form-title">Borrow Equipment</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            {serverError && (
              <div className="alert alert-error" role="alert">
                <span>{serverError}</span>
              </div>
            )}

            {!hasAnyAvailable && (
              <div className="alert alert-warning" role="status">
                <span>All equipment units are currently out on loan.</span>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="borrow-equipment">
                Equipment <span className="required">*</span>
              </label>
              <select
                id="borrow-equipment"
                className={`input ${fieldErrors.equipment_id ? 'input-error' : ''}`}
                value={equipmentId}
                onChange={(e) => {
                  setEquipmentId(e.target.value);
                  if (fieldErrors.equipment_id) {
                    setFieldErrors((p) => ({ ...p, equipment_id: '' }));
                  }
                }}
              >
                <option value="">Select equipment...</option>
                {equipmentList.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.available_quantity === 0}
                  >
                    {item.name} ({item.category}) — {item.available_quantity} available
                  </option>
                ))}
              </select>
              {fieldErrors.equipment_id && (
                <p className="field-error">{fieldErrors.equipment_id}</p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="borrow-name">
                Borrower Name <span className="required">*</span>
              </label>
              <input
                id="borrow-name"
                type="text"
                className={`input ${fieldErrors.borrower_name ? 'input-error' : ''}`}
                placeholder="Employee full name"
                value={borrowerName}
                onChange={(e) => {
                  setBorrowerName(e.target.value);
                  if (fieldErrors.borrower_name) {
                    setFieldErrors((p) => ({ ...p, borrower_name: '' }));
                  }
                }}
                maxLength={150}
                autoFocus
              />
              {fieldErrors.borrower_name && (
                <p className="field-error">{fieldErrors.borrower_name}</p>
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="borrow-quantity">
                  Quantity <span className="required">*</span>
                </label>
                <input
                  id="borrow-quantity"
                  type="number"
                  min={1}
                  max={selectedEquipment ? Math.max(1, selectedEquipment.available_quantity) : undefined}
                  step={1}
                  className={`input ${fieldErrors.quantity ? 'input-error' : ''}`}
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    if (fieldErrors.quantity) {
                      setFieldErrors((p) => ({ ...p, quantity: '' }));
                    }
                  }}
                />
                {selectedEquipment && (
                  <p className="field-hint">
                    Available: {selectedEquipment.available_quantity} of {selectedEquipment.total_quantity}
                  </p>
                )}
                {fieldErrors.quantity && <p className="field-error">{fieldErrors.quantity}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="borrow-due-date">
                  Due Date <span className="required">*</span>
                </label>
                <input
                  id="borrow-due-date"
                  type="date"
                  min={todayStr}
                  className={`input ${fieldErrors.due_date ? 'input-error' : ''}`}
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    if (fieldErrors.due_date) {
                      setFieldErrors((p) => ({ ...p, due_date: '' }));
                    }
                  }}
                />
                {fieldErrors.due_date && <p className="field-error">{fieldErrors.due_date}</p>}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !hasAnyAvailable}
            >
              {isSubmitting ? 'Borrowing...' : 'Confirm Borrow'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
