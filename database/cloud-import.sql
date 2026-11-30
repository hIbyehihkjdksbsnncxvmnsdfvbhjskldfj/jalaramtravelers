-- JALARAM TRAVELERS - CLOUD MYSQL IMPORT (DB-NAME AGNOSTIC)
-- ==================================================
-- JALARAM TRAVELERS - DATABASE SCHEMA
-- "Your Trusted Travel Partner"
-- Compatible with MySQL 5.7+, MySQL 8.0+, MariaDB, MySQL Workbench
-- ==================================================



USE jalaram_travelers;

-- Disable foreign key checks during schema re-creation if needed
SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------
-- 1. ADMINS TABLE
-- --------------------------------------------------
DROP TABLE IF EXISTS admins;
CREATE TABLE admins (
  admin_id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 2. VEHICLE CATEGORIES TABLE
-- --------------------------------------------------
DROP TABLE IF EXISTS vehicle_categories;
CREATE TABLE vehicle_categories (
  category_id INT PRIMARY KEY AUTO_INCREMENT,
  category_name VARCHAR(100) NOT NULL,
  brand VARCHAR(50) NOT NULL,
  model VARCHAR(50) NOT NULL,
  variant VARCHAR(50) NULL,
  seats INT NOT NULL,
  price_per_km DECIMAL(10,2) NOT NULL,
  image VARCHAR(255) NULL,
  gallery TEXT NULL,
  description TEXT NULL,
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 3. TAXIS TABLE (Physical Vehicles)
-- --------------------------------------------------
DROP TABLE IF EXISTS taxis;
CREATE TABLE taxis (
  taxi_id INT PRIMARY KEY AUTO_INCREMENT,
  category_id INT NULL,
  taxi_name VARCHAR(100) NOT NULL,
  vehicle_number VARCHAR(20) NOT NULL UNIQUE,
  brand VARCHAR(50) NOT NULL,
  model VARCHAR(50) NOT NULL,
  seats INT NOT NULL,
  price_per_km DECIMAL(10,2) NOT NULL,
  image VARCHAR(255) NULL,
  gallery TEXT NULL,
  availability ENUM('Available','Unavailable') DEFAULT 'Available',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_taxi_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(category_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 4. DRIVERS TABLE (No experience_years)
-- --------------------------------------------------
DROP TABLE IF EXISTS drivers;
CREATE TABLE drivers (
  driver_id INT PRIMARY KEY AUTO_INCREMENT,
  driver_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  license_number VARCHAR(50) NOT NULL UNIQUE,
  address VARCHAR(255) NULL,
  driver_photo VARCHAR(255) NULL,
  availability ENUM('Available','Unavailable') DEFAULT 'Available',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 5. BOOKINGS TABLE
-- --------------------------------------------------
DROP TABLE IF EXISTS bookings;
CREATE TABLE bookings (
  booking_id INT PRIMARY KEY AUTO_INCREMENT,
  category_id INT NULL,
  taxi_id INT NOT NULL,
  driver_id INT NULL,
  customer_name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  booking_date DATE NOT NULL,
  end_date DATE NULL,
  booking_time TIME NOT NULL,
  pickup_location VARCHAR(255) NOT NULL,
  drop_location VARCHAR(255) NOT NULL,
  trip_type ENUM('One Way','Round Trip') NOT NULL,
  passengers INT NOT NULL,
  distance_km DECIMAL(10,2) NULL DEFAULT 0.00,
  rate_per_km DECIMAL(10,2) NULL DEFAULT NULL,
  total_amount DECIMAL(10,2) NULL DEFAULT 0.00,
  special_request TEXT NULL,
  status ENUM('Pending','Confirmed','Rejected','Completed','Cancelled') DEFAULT 'Pending',
  rejection_reason TEXT NULL,
  admin_note TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_category FOREIGN KEY (category_id) REFERENCES vehicle_categories(category_id) ON DELETE SET NULL,
  CONSTRAINT fk_booking_taxi FOREIGN KEY (taxi_id) REFERENCES taxis(taxi_id) ON DELETE RESTRICT,
  CONSTRAINT fk_booking_driver FOREIGN KEY (driver_id) REFERENCES drivers(driver_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 5. CONTACT MESSAGES TABLE
-- --------------------------------------------------
DROP TABLE IF EXISTS contact_messages;
CREATE TABLE contact_messages (
  message_id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('New','Read','Replied') DEFAULT 'New',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------
-- 6. INDEXES
-- --------------------------------------------------
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_booking_date ON bookings(booking_date);
CREATE INDEX idx_bookings_phone ON bookings(phone);
CREATE INDEX idx_bookings_driver_id ON bookings(driver_id);
CREATE INDEX idx_bookings_taxi_id ON bookings(taxi_id);
CREATE INDEX idx_bookings_category_id ON bookings(category_id);

CREATE INDEX idx_taxis_category_id ON taxis(category_id);
CREATE INDEX idx_taxis_availability ON taxis(availability);
CREATE INDEX idx_drivers_availability ON drivers(availability);

SET FOREIGN_KEY_CHECKS = 1;

-- ==================================================
-- JALARAM TRAVELERS - SEED DATA
-- Default Admin: admin / admin123 (Plain text as specified)
-- ==================================================

USE jalaram_travelers;

-- 1. SEED ADMIN
INSERT INTO admins (username, password)
VALUES ('admin', 'admin123')
ON DUPLICATE KEY UPDATE password = 'admin123';

-- 2. SEED VEHICLE CATEGORIES
INSERT INTO vehicle_categories (category_id, category_name, brand, model, variant, seats, price_per_km, image, description, status)
VALUES
(1, 'Swift Dzire', 'Maruti Suzuki', 'Dzire', '2023', 4, 13.50, 'vehicles/dzire.jpg', 'Comfortable 4-seater compact sedan for city and highway travel.', 'Active'),
(2, 'Innova Crysta Luxury', 'Toyota', 'Innova Crysta', '2.4 VX', 7, 21.00, 'vehicles/innova.jpg', 'Spacious 7-seater premium MPV for long family tours.', 'Active'),
(3, 'Ertiga Smart Hybrid', 'Maruti Suzuki', 'Ertiga', 'ZXI', 6, 16.00, 'vehicles/ertiga.jpg', 'Reliable 6-seater MUV with smart hybrid fuel efficiency.', 'Active'),
(4, 'Hyundai Aura Executive', 'Hyundai', 'Aura', 'SX CNG', 4, 12.00, 'vehicles/aura.jpg', 'Economical 4-seater sedan ideal for city rides and short intercity trips.', 'Active'),
(5, 'Mahindra XUV700 Royal', 'Mahindra', 'XUV700', 'AX7', 7, 24.00, 'vehicles/xuv700.jpg', 'Luxurious 7-seater SUV with panoramic view and premium comfort.', 'Active'),
(6, 'BMW X7', 'BMW', 'X7', 'xDrive', 7, 25.00, 'vehicles/bmw_x7.jpg', 'Ultra-luxury premium 7-seater SUV for high-end travel experiences.', 'Active'),
(7, 'Swift Black', 'Maruti Suzuki', 'Swift', 'Black Edition', 4, 12.00, 'vehicles/WhatsApp-Image-2026-11-25-at-6-1795611784962-579050.jpeg', 'Sporty 4-seater hatchback with sleek black styling.', 'Active')
ON DUPLICATE KEY UPDATE
category_name = VALUES(category_name),
price_per_km = VALUES(price_per_km);

-- 3. SEED TAXIS (Physical Vehicles)
INSERT INTO taxis (taxi_id, category_id, taxi_name, vehicle_number, brand, model, seats, price_per_km, image, availability, status)
VALUES
(1, 1, 'Swift Dzire Premium', 'GJ-01-AB-1001', 'Maruti Suzuki', 'Dzire 2023', 4, 13.50, 'vehicles/dzire.jpg', 'Available', 'Active'),
(2, 2, 'Innova Crysta Luxury', 'GJ-01-XY-2002', 'Toyota', 'Innova Crysta 2.4 VX', 7, 21.00, 'vehicles/innova.jpg', 'Available', 'Active'),
(3, 3, 'Ertiga Smart Hybrid', 'GJ-01-CD-3003', 'Maruti Suzuki', 'Ertiga ZXI', 6, 16.00, 'vehicles/ertiga.jpg', 'Available', 'Active'),
(4, 4, 'Hyundai Aura Executive', 'GJ-01-EF-4004', 'Hyundai', 'Aura SX CNG', 4, 12.00, 'vehicles/aura.jpg', 'Available', 'Active'),
(5, 5, 'Mahindra XUV700 Royal', 'GJ-01-GH-5005', 'Mahindra', 'XUV700 AX7', 7, 24.00, 'vehicles/xuv700.jpg', 'Available', 'Active'),
(8, 6, 'BMW  X7', 'GJ 03 NK 1311', 'BMW', 'X7', 7, 25.00, 'vehicles/bmw_x7.jpg', 'Available', 'Active'),
(13, 6, 'BMW  X7', 'GJ 03 NK 0001', 'BMW', 'X7', 7, 25.00, 'vehicles/bmw_x7.jpg', 'Available', 'Active'),
(21, 7, 'swift black', 'GJ 03 NK 2001', 'SWIFT', 'black', 4, 12.00, 'vehicles/WhatsApp-Image-2026-11-25-at-6-1795611784962-579050.jpeg', 'Available', 'Active'),
(22, 7, 'swift black', 'GJ 03 NK 2002', 'SWIFT', 'black', 4, 12.00, 'vehicles/WhatsApp-Image-2026-11-25-at-6-1795611907078-961601.jpeg', 'Available', 'Active')
ON DUPLICATE KEY UPDATE
taxi_name = VALUES(taxi_name),
category_id = VALUES(category_id),
price_per_km = VALUES(price_per_km);

-- 3. SEED DRIVERS (Do NOT include experience_years)
INSERT INTO drivers (driver_id, driver_name, phone, license_number, address, driver_photo, availability, status)
VALUES
(1, 'Rajesh Patel', '9876543210', 'GJ0120150012345', 'B-12, Shrinathji Complex, Ahmedabad, Gujarat', 'drivers/rajesh.jpg', 'Available', 'Active'),
(2, 'Mukesh Prajapati', '9825123456', 'GJ0120180067890', '45, Radhe Shyam Nagar, Gandhinagar, Gujarat', 'drivers/mukesh.jpg', 'Available', 'Active'),
(3, 'Dharmesh Solanki', '9712345678', 'GJ0120190098765', 'Plot 18, Mahadev Society, Vadodara, Gujarat', 'drivers/dharmesh.jpg', 'Unavailable', 'Active'),
(4, 'Vikram Gohil', '9909876543', 'GJ0120210043210', '102, Gokul Heights, Surat, Gujarat', 'drivers/vikram.jpg', 'Available', 'Active')
ON DUPLICATE KEY UPDATE
driver_name = VALUES(driver_name),
phone = VALUES(phone);

-- 4. SEED BOOKINGS
INSERT INTO bookings (booking_id, taxi_id, driver_id, customer_name, phone, booking_date, booking_time, pickup_location, drop_location, trip_type, passengers, distance_km, total_amount, special_request, status, rejection_reason, admin_note)
VALUES
(1001, 1, NULL, 'Aarav Sharma', '9898112233', '2026-08-28', '08:30:00', 'Ahmedabad International Airport', 'Somnath Temple, Veraval', 'Round Trip', 3, 410.00, 5535.00, 'Early morning departure required. Child seat requested.', 'Pending', NULL, 'Customer requested prompt confirmation.'),
(1002, 4, 3, 'Pooja Mehta', '9824556677', '2026-08-27', '09:00:00', 'Satellite, Ahmedabad', 'Dwarka Temple', 'One Way', 4, 450.00, 5400.00, 'Need AC on full throughout the trip.', 'Confirmed', NULL, 'Assigned Dharmesh Solanki with Aura SX.'),
(1003, 2, NULL, 'Karan Trivedi', '9978123490', '2026-08-25', '14:00:00', 'SG Highway, Ahmedabad', 'Kevadia, Statue of Unity', 'Round Trip', 6, 200.00, 4200.00, 'Luggage carrier requested.', 'Completed', NULL, 'Trip completed successfully with positive feedback.'),
(1004, 3, NULL, 'Bhavin Shah', '9723001122', '2026-08-24', '11:00:00', 'Navrangpura, Ahmedabad', 'Mount Abu, Rajasthan', 'Round Trip', 5, 230.00, 3680.00, 'Non-smoking cab.', 'Rejected', 'Requested vehicle undergoing scheduled preventive maintenance.', 'Offered alternate vehicle but customer declined.'),
(1005, 1, NULL, 'Sneha Joshi', '9638527410', '2026-08-23', '07:00:00', 'Maninagar, Ahmedabad', 'Saputara Hill Station', 'Round Trip', 3, 380.00, 5130.00, 'Smooth driver preferred.', 'Cancelled', NULL, 'Customer personal plan postponed.')
ON DUPLICATE KEY UPDATE
customer_name = VALUES(customer_name),
status = VALUES(status);

-- 5. SEED CONTACT MESSAGES
INSERT INTO contact_messages (message_id, name, phone, message, status)
VALUES
(1, 'Hitesh Vora', '9879012345', 'Inquiring about corporate taxi packages for multi-city travel across Gujarat for 15 days.', 'New'),
(2, 'Neha Parikh', '9824098765', 'Do you provide airport pickup and drop at midnight with advance reservation?', 'Read'),
(3, 'Amit Desai', '9909011223', 'Thank you for the excellent service during our family trip to Gir National Park last week!', 'Replied')
ON DUPLICATE KEY UPDATE
name = VALUES(name),
status = VALUES(status);
