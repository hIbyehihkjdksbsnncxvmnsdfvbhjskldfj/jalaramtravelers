-- ==================================================
-- JALARAM TRAVELERS - DATABASE SCHEMA
-- "Your Trusted Travel Partner"
-- Compatible with MySQL 5.7+, MySQL 8.0+, MariaDB, MySQL Workbench
-- ==================================================

CREATE DATABASE IF NOT EXISTS jalaram_travelers
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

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
  return_time TIME NULL,
  booking_time TIME NOT NULL,
  pickup_location VARCHAR(255) NOT NULL,
  drop_location VARCHAR(255) NOT NULL,
  trip_type ENUM('One Way','Round Trip') NOT NULL,
  passengers INT NOT NULL,
  distance_km DECIMAL(10,2) NULL DEFAULT 0.00,
  rate_per_km DECIMAL(10,2) NULL DEFAULT NULL,
  chargeable_days INT NULL DEFAULT 1,
  driver_allowance DECIMAL(10,2) NULL DEFAULT 0.00,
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
