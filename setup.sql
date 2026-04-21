-- ============================================================
--  RAILWAY RESERVATION SYSTEM — MySQL Setup
--  3NF Normalized Schema + Seed Data
-- ============================================================

CREATE DATABASE IF NOT EXISTS railway_db;
USE railway_db;

DROP TABLE IF EXISTS booking_seats;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS seats;
DROP TABLE IF EXISTS routes;
DROP TABLE IF EXISTS stations;
DROP TABLE IF EXISTS trains;
DROP TABLE IF EXISTS users;

-- ============================================================
-- TABLE 1: USERS
-- ============================================================
-- UNIQUE on email also creates the lookup index used by login/auth flows.
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100)  NOT NULL,
  email         VARCHAR(150)  NOT NULL UNIQUE,
  phone         VARCHAR(15)   NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  role          ENUM('passenger','admin','station_manager') NOT NULL DEFAULT 'passenger',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE 2: TRAINS
-- ============================================================
CREATE TABLE trains (
  train_id     INT AUTO_INCREMENT PRIMARY KEY,
  train_name   VARCHAR(100) NOT NULL,
  train_number VARCHAR(10)  NOT NULL UNIQUE,
  total_seats  INT          NOT NULL,
  train_type   ENUM('Express','Superfast','Local','Rajdhani','Shatabdi') NOT NULL,
  operating_days SET('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')
    NOT NULL DEFAULT 'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'
);

-- ============================================================
-- TABLE 3: STATIONS
-- ============================================================
-- UNIQUE on station_code also creates the lookup index used by search flows.
CREATE TABLE stations (
  station_id   INT AUTO_INCREMENT PRIMARY KEY,
  station_name VARCHAR(100) NOT NULL,
  station_code VARCHAR(10)  NOT NULL UNIQUE,
  city         VARCHAR(100) NOT NULL,
  state        VARCHAR(100) NOT NULL
);

-- ============================================================
-- TABLE 4: ROUTES (one row per station stop per train)
-- ============================================================
-- uq_train_stop already provides the composite lookup index for train route ordering.
CREATE TABLE routes (
  route_id              INT AUTO_INCREMENT PRIMARY KEY,
  train_id              INT          NOT NULL,
  station_id            INT          NOT NULL,
  stop_number           INT          NOT NULL,
  arrival_time          TIME,
  departure_time        TIME,
  distance_from_origin  INT          NOT NULL DEFAULT 0,
  FOREIGN KEY (train_id)   REFERENCES trains(train_id)   ON DELETE CASCADE,
  FOREIGN KEY (station_id) REFERENCES stations(station_id) ON DELETE CASCADE,
  UNIQUE KEY uq_train_stop (train_id, stop_number),
  UNIQUE KEY uq_train_station (train_id, station_id)
);

-- ============================================================
-- TABLE 5: SEATS
-- ============================================================
CREATE TABLE seats (
  seat_id      INT AUTO_INCREMENT PRIMARY KEY,
  train_id     INT          NOT NULL,
  seat_number  VARCHAR(10)  NOT NULL,
  class        ENUM('Sleeper','3AC','2AC','1AC','General') NOT NULL,
  coach_number VARCHAR(10)  NOT NULL,
  FOREIGN KEY (train_id) REFERENCES trains(train_id) ON DELETE CASCADE,
  UNIQUE KEY uq_seat (train_id, seat_number)
);

-- ============================================================
-- TABLE 6: BOOKINGS
-- ============================================================
CREATE TABLE bookings (
  booking_id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id           INT          NOT NULL,
  train_id          INT          NOT NULL,
  source_station_id INT          NOT NULL,
  dest_station_id   INT          NOT NULL,
  journey_date      DATE         NOT NULL,
  booking_date      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  total_fare        DECIMAL(10,2) NOT NULL,
  status            ENUM('Confirmed','Waitlisted','Cancelled') NOT NULL DEFAULT 'Confirmed',
  payment_status    ENUM('Paid','Pending','Refunded') NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (user_id)           REFERENCES users(user_id),
  FOREIGN KEY (train_id)          REFERENCES trains(train_id),
  FOREIGN KEY (source_station_id) REFERENCES stations(station_id),
  FOREIGN KEY (dest_station_id)   REFERENCES stations(station_id),
  INDEX idx_bookings_user_date (user_id, booking_date),
  INDEX idx_booking_seat_lookup (train_id, journey_date, status)
);

-- ============================================================
-- TABLE 7: BOOKING_SEATS (many passengers per booking)
-- ============================================================
CREATE TABLE booking_seats (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  booking_id        INT         NOT NULL,
  seat_id           INT         NOT NULL,
  passenger_name    VARCHAR(100) NOT NULL,
  passenger_age     INT         NOT NULL,
  passenger_gender  ENUM('Male','Female','Other') NOT NULL,
  fare              DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
  FOREIGN KEY (seat_id)    REFERENCES seats(seat_id),
  INDEX idx_booking_seats_seat (seat_id)
);

-- ============================================================
-- SEED DATA
-- ============================================================

-- Users (password = "password123" hashed with bcrypt)
INSERT INTO users (name, email, phone, password_hash, role) VALUES
('Admin User',       'admin@railway.com',   '9000000001', '$2a$10$LXDp7xNzo8gATieMX9bjQOc4L2OqBCDotznE3cGRt96/Q8lqGXVXC', 'admin'),
('Rajesh Kumar',     'rajesh@gmail.com',    '9876543210', '$2a$10$LXDp7xNzo8gATieMX9bjQOc4L2OqBCDotznE3cGRt96/Q8lqGXVXC', 'passenger'),
('Priya Sharma',     'priya@gmail.com',     '9123456780', '$2a$10$LXDp7xNzo8gATieMX9bjQOc4L2OqBCDotznE3cGRt96/Q8lqGXVXC', 'passenger'),
('Station Manager',  'manager@railway.com', '9000000002', '$2a$10$LXDp7xNzo8gATieMX9bjQOc4L2OqBCDotznE3cGRt96/Q8lqGXVXC', 'station_manager'),
('Amit Singh',       'amit@gmail.com',      '9988776655', '$2a$10$LXDp7xNzo8gATieMX9bjQOc4L2OqBCDotznE3cGRt96/Q8lqGXVXC', 'passenger');

-- Trains
INSERT INTO trains (train_name, train_number, total_seats, train_type, operating_days) VALUES
('Rajdhani Express',     '12301', 600, 'Rajdhani',  'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'),
('Shatabdi Express',     '12002', 400, 'Shatabdi',  'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday'),
('Mumbai Mail',          '11401', 800, 'Express',   'Monday,Wednesday,Friday,Sunday'),
('Deccan Queen',         '12123', 350, 'Superfast', 'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday'),
('Howrah Duronto',       '12259', 500, 'Superfast', 'Tuesday,Thursday,Saturday');

-- Stations
INSERT INTO stations (station_name, station_code, city, state) VALUES
('New Delhi Railway Station',    'NDLS', 'New Delhi',  'Delhi'),
('Mumbai Central',               'BCT',  'Mumbai',     'Maharashtra'),
('Howrah Junction',              'HWH',  'Kolkata',    'West Bengal'),
('Chennai Central',              'MAS',  'Chennai',    'Tamil Nadu'),
('Bengaluru City Junction',      'SBC',  'Bengaluru',  'Karnataka'),
('Pune Junction',                'PUNE', 'Pune',       'Maharashtra'),
('Jaipur Junction',              'JP',   'Jaipur',     'Rajasthan'),
('Hyderabad Deccan',             'HYB',  'Hyderabad',  'Telangana');

-- Routes for Train 1 (Rajdhani: Delhi → Mumbai)
INSERT INTO routes (train_id, station_id, stop_number, arrival_time, departure_time, distance_from_origin) VALUES
(1, 1, 1, NULL,       '16:00:00', 0),
(1, 7, 2, '19:30:00', '19:45:00', 268),
(1, 2, 3, '08:00:00', NULL,       1384);

-- Routes for Train 2 (Shatabdi: Delhi → Jaipur)
INSERT INTO routes (train_id, station_id, stop_number, arrival_time, departure_time, distance_from_origin) VALUES
(2, 1, 1, NULL,       '06:05:00', 0),
(2, 7, 2, '10:25:00', NULL,       268);

-- Routes for Train 3 (Mumbai Mail: Mumbai → Howrah)
INSERT INTO routes (train_id, station_id, stop_number, arrival_time, departure_time, distance_from_origin) VALUES
(3, 2, 1, NULL,       '23:00:00', 0),
(3, 8, 2, '14:30:00', '14:45:00', 711),
(3, 3, 3, '06:00:00', NULL,       1968);

-- Seats for Train 1
INSERT INTO seats (train_id, seat_number, class, coach_number) VALUES
(1, 'S1-01', 'Sleeper', 'S1'), (1, 'S1-02', 'Sleeper', 'S1'),
(1, 'A1-01', '3AC',     'A1'), (1, 'A1-02', '3AC',     'A1'),
(1, 'H1-01', '2AC',     'H1'), (1, 'H1-02', '2AC',     'H1'),
(1, 'E1-01', '1AC',     'E1'), (1, 'G1-01', 'General', 'G1');

-- Seats for Train 2
INSERT INTO seats (train_id, seat_number, class, coach_number) VALUES
(2, 'S1-01', 'Sleeper', 'S1'), (2, 'S1-02', 'Sleeper', 'S1'),
(2, 'A1-01', '3AC',     'A1'), (2, 'A1-02', '3AC',     'A1'),
(2, 'G1-01', 'General', 'G1');

-- Seats for Train 3
INSERT INTO seats (train_id, seat_number, class, coach_number) VALUES
(3, 'S1-01', 'Sleeper', 'S1'), (3, 'S1-02', 'Sleeper', 'S1'),
(3, 'A1-01', '3AC',     'A1'), (3, 'H1-01', '2AC',     'H1'),
(3, 'G1-01', 'General', 'G1');

-- Sample Bookings
INSERT INTO bookings (user_id, train_id, source_station_id, dest_station_id, journey_date, total_fare, status, payment_status) VALUES
(2, 1, 1, 2, '2026-05-10', 2400.00, 'Confirmed', 'Paid'),
(3, 2, 1, 7, '2026-05-12', 850.00,  'Confirmed', 'Paid'),
(5, 3, 2, 3, '2026-05-15', 1750.00, 'Waitlisted','Pending');

-- Sample Booking Seats
INSERT INTO booking_seats (booking_id, seat_id, passenger_name, passenger_age, passenger_gender, fare) VALUES
(1, 5, 'Rajesh Kumar',  34, 'Male',   2400.00),
(2, 11, 'Priya Sharma', 28, 'Female', 850.00),
(3, 14, 'Amit Singh',   45, 'Male',   1750.00);
