-- Equipment Lending Tracker - MySQL Database Schema
-- Compatible with MySQL 8.0+

CREATE DATABASE IF NOT EXISTS equipment_lending_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE equipment_lending_tracker;

-- ---------------------------------------------------------------------------
-- Table: equipment
-- Stores office inventory items available for lending.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS equipment (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  total_quantity INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_equipment_name_nonempty CHECK (CHAR_LENGTH(TRIM(name)) > 0),
  CONSTRAINT chk_equipment_category_nonempty CHECK (CHAR_LENGTH(TRIM(category)) > 0),
  INDEX idx_equipment_name (name),
  INDEX idx_equipment_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Table: loans
-- Tracks equipment loans to employees. returned_at is NULL until returned.
-- ON DELETE RESTRICT enforces at the database level that equipment with loan
-- history cannot be deleted.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS loans (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  equipment_id INT UNSIGNED NOT NULL,
  borrower_name VARCHAR(150) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  borrowed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date DATE NOT NULL,
  returned_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_loans_equipment
    FOREIGN KEY (equipment_id) REFERENCES equipment(id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT chk_loans_borrower_nonempty CHECK (CHAR_LENGTH(TRIM(borrower_name)) > 0),
  CONSTRAINT chk_loans_quantity_positive CHECK (quantity >= 1),
  INDEX idx_loans_equipment_id (equipment_id),
  INDEX idx_loans_returned_at (returned_at),
  INDEX idx_loans_due_date (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
