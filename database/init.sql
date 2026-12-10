-- Equipment Lending Tracker - Combined Schema & Seed Script
-- Suitable for single-step MySQL initialization or Docker entrypoint.

CREATE DATABASE IF NOT EXISTS equipment_lending_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE equipment_lending_tracker;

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

INSERT IGNORE INTO equipment (id, name, category, total_quantity) VALUES
  (1, 'Dell Latitude 5540', 'Laptop', 5),
  (2, 'MacBook Pro 14" M3', 'Laptop', 3),
  (3, 'Dell UltraSharp 27" 4K', 'Monitor', 4),
  (4, 'LG 24" IPS Monitor', 'Monitor', 6),
  (5, 'Sony Alpha a7 IV', 'Camera', 2),
  (6, 'Canon EOS R6 Mark II', 'Camera', 2),
  (7, 'Logitech Brio 4K Webcam', 'Accessory', 5),
  (8, 'Rode Wireless GO II Mic', 'Audio', 3);

INSERT IGNORE INTO loans (id, equipment_id, borrower_name, quantity, borrowed_at, due_date, returned_at) VALUES
  (1, 1, 'Kasun Perera', 2, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), NULL),
  (2, 5, 'Nimali Fernando', 1, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), NULL),
  (3, 3, 'Tharindu Silva', 1, DATE_SUB(NOW(), INTERVAL 14 DAY), DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 8 DAY));
