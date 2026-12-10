import React, { useCallback, useEffect, useState } from 'react';
import { equipmentApi } from '../../api/client';
import Alert from '../common/Alert';
import ConfirmModal from '../common/ConfirmModal';
import Pagination from '../common/Pagination';
import EquipmentFormModal from './EquipmentFormModal';
import EquipmentTable from './EquipmentTable';

export default function EquipmentPage({
  refreshToken,
  onBorrowEquipment,
  onInventoryChanged,
}) {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [deletingItem, setDeletingItem] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search input slightly to avoid unnecessary API calls while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchEquipment = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await equipmentApi.list({
        search: debouncedSearch,
        category: categoryFilter === 'all' ? '' : categoryFilter,
        page,
        limit: 8,
      });
      setItems(response.data || []);
      setCategories(response.categories || []);
      setPagination(response.pagination || { page: 1, limit: 8, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Failed to load equipment.');
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, categoryFilter, page, refreshToken]);

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

  function handleCategoryChange(e) {
    setCategoryFilter(e.target.value);
    setPage(1);
  }

  function handleClearFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('all');
    setPage(1);
  }

  function openAddModal() {
    setEditingItem(null);
    setIsFormOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setIsFormOpen(true);
  }

  async function handleSaveEquipment(formData) {
    if (editingItem) {
      await equipmentApi.update(editingItem.id, formData);
      setFeedback(`Updated "${formData.name}" successfully.`);
    } else {
      await equipmentApi.create(formData);
      setFeedback(`Added "${formData.name}" to inventory.`);
      setPage(1);
    }
    setIsFormOpen(false);
    setEditingItem(null);
    await fetchEquipment();
    onInventoryChanged?.();
  }

  function openDeleteConfirm(item) {
    setDeletingItem(item);
    setDeleteError('');
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await equipmentApi.remove(deletingItem.id);
      const deletedName = deletingItem.name;
      setDeletingItem(null);
      setFeedback(`Deleted "${deletedName}" successfully.`);

      // If deleting the last row on a page > 1, step back one page
      if (items.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await fetchEquipment();
      }
      onInventoryChanged?.();
    } catch (err) {
      setDeleteError(err.message || 'Unable to delete equipment.');
    } finally {
      setIsDeleting(false);
    }
  }

  const hasActiveFilters = Boolean(debouncedSearch) || categoryFilter !== 'all';

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Equipment Inventory</h2>
          <p className="card-subtitle">
            Manage office equipment, view real-time availability, and initiate loans.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          + Add Equipment
        </button>
      </div>

      <div className="toolbar">
        <div className="search-field">
          <input
            type="search"
            className="input"
            placeholder="Search equipment by name..."
            aria-label="Search equipment by name"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="filter-field">
          <select
            className="input"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={handleCategoryChange}
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleClearFilters}
          >
            Reset
          </button>
        )}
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
          onRetry={fetchEquipment}
          onClose={() => setError('')}
        />
      )}

      <EquipmentTable
        items={items}
        isLoading={isLoading}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
        onAddNew={openAddModal}
        onBorrow={onBorrowEquipment}
        onEdit={openEditModal}
        onDelete={openDeleteConfirm}
      />

      <Pagination pagination={pagination} onPageChange={setPage} />

      <EquipmentFormModal
        isOpen={isFormOpen}
        initialItem={editingItem}
        categories={categories}
        onSubmit={handleSaveEquipment}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingItem)}
        title="Delete Equipment"
        message={
          deletingItem
            ? `Are you sure you want to delete "${deletingItem.name}" (${deletingItem.category})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        confirmVariant="danger"
        isSubmitting={isDeleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeletingItem(null);
          setDeleteError('');
        }}
      />
    </section>
  );
}
