import React, { useEffect, useState } from 'react';

const SUGGESTED_CATEGORIES = ['Laptop', 'Monitor', 'Camera', 'Audio', 'Accessory'];

export default function EquipmentFormModal({
  isOpen,
  initialItem,
  categories = [],
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(initialItem);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [totalQuantity, setTotalQuantity] = useState('1');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setName(initialItem.name || '');
      setCategory(initialItem.category || '');
      setTotalQuantity(String(initialItem.total_quantity ?? 0));
    } else {
      setName('');
      setCategory('');
      setTotalQuantity('1');
    }
    setFieldErrors({});
    setServerError('');
    setIsSubmitting(false);
  }, [isOpen, initialItem]);

  if (!isOpen) return null;

  const categoryOptions = Array.from(
    new Set([...SUGGESTED_CATEGORIES, ...categories])
  ).sort((a, b) => a.localeCompare(b));

  function validate() {
    const errors = {};
    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const parsedQty = Number(totalQuantity);

    if (!trimmedName) {
      errors.name = 'Equipment name is required.';
    } else if (trimmedName.length > 150) {
      errors.name = 'Equipment name must be 150 characters or fewer.';
    }

    if (!trimmedCategory) {
      errors.category = 'Category is required.';
    } else if (trimmedCategory.length > 80) {
      errors.category = 'Category must be 80 characters or fewer.';
    }

    if (totalQuantity === '' || !Number.isInteger(parsedQty) || parsedQty < 0) {
      errors.total_quantity = 'Total quantity must be an integer of 0 or greater.';
    } else if (isEditing && parsedQty < initialItem.loaned_quantity) {
      errors.total_quantity = `Cannot be less than ${initialItem.loaned_quantity} currently on loan.`;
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
        name: name.trim(),
        category: category.trim(),
        total_quantity: Number(totalQuantity),
      });
    } catch (err) {
      setServerError(err.message || 'Failed to save equipment.');
      if (err.details) {
        setFieldErrors((prev) => ({ ...prev, ...err.details }));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="equipment-form-title">
      <div className="modal">
        <div className="modal-header">
          <h2 id="equipment-form-title">
            {isEditing ? 'Edit Equipment' : 'Add Equipment'}
          </h2>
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

            <div className="form-group">
              <label htmlFor="equipment-name">
                Equipment Name <span className="required">*</span>
              </label>
              <input
                id="equipment-name"
                type="text"
                className={`input ${fieldErrors.name ? 'input-error' : ''}`}
                placeholder="e.g. Dell Latitude 5540"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
                }}
                maxLength={150}
                autoFocus
              />
              {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="equipment-category">
                Category <span className="required">*</span>
              </label>
              <input
                id="equipment-category"
                type="text"
                list="equipment-category-options"
                className={`input ${fieldErrors.category ? 'input-error' : ''}`}
                placeholder="e.g. Laptop, Monitor, Camera"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  if (fieldErrors.category) setFieldErrors((p) => ({ ...p, category: '' }));
                }}
                maxLength={80}
              />
              <datalist id="equipment-category-options">
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {fieldErrors.category && <p className="field-error">{fieldErrors.category}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="equipment-quantity">
                Total Quantity <span className="required">*</span>
              </label>
              <input
                id="equipment-quantity"
                type="number"
                min={isEditing ? initialItem.loaned_quantity : 0}
                step={1}
                className={`input ${fieldErrors.total_quantity ? 'input-error' : ''}`}
                value={totalQuantity}
                onChange={(e) => {
                  setTotalQuantity(e.target.value);
                  if (fieldErrors.total_quantity) {
                    setFieldErrors((p) => ({ ...p, total_quantity: '' }));
                  }
                }}
              />
              {isEditing && initialItem.loaned_quantity > 0 && (
                <p className="field-hint">
                  Currently on loan: {initialItem.loaned_quantity} unit(s). Total cannot go below this.
                </p>
              )}
              {fieldErrors.total_quantity && (
                <p className="field-error">{fieldErrors.total_quantity}</p>
              )}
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
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Equipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
