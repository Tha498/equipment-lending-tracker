-- Equipment Lending Tracker - Sample Seed Data
-- Includes 8 sample equipment records and 3 sample loan records
-- (1 active, 1 overdue, 1 returned) for immediate testing and demonstration.

USE equipment_lending_tracker;

INSERT IGNORE INTO equipment (id, name, category, total_quantity) VALUES
  (1, 'Dell Latitude 5540', 'Laptop', 5),
  (2, 'MacBook Pro 14" M3', 'Laptop', 3),
  (3, 'Dell UltraSharp 27" 4K', 'Monitor', 4),
  (4, 'LG 24" IPS Monitor', 'Monitor', 6),
  (5, 'Sony Alpha a7 IV', 'Camera', 2),
  (6, 'Canon EOS R6 Mark II', 'Camera', 2),
  (7, 'Logitech Brio 4K Webcam', 'Accessory', 5),
  (8, 'Rode Wireless GO II Mic', 'Audio', 3);

-- Sample loans using relative dates so active/overdue states are always valid
INSERT IGNORE INTO loans (id, equipment_id, borrower_name, quantity, borrowed_at, due_date, returned_at) VALUES
  (1, 1, 'Kasun Perera', 2, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), NULL),
  (2, 5, 'Nimali Fernando', 1, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), NULL),
  (3, 3, 'Tharindu Silva', 1, DATE_SUB(NOW(), INTERVAL 14 DAY), DATE_SUB(CURDATE(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 8 DAY));
