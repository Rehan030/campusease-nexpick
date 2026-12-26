CREATE DATABASE IF NOT EXISTS campusease_db;
USE campusease_db;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(15) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student', 'printshop', 'canteen', 'medical', 'admin') DEFAULT 'student',
    approval_status ENUM('Approved', 'Pending', 'Rejected') DEFAULT 'Approved',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS print_orders (
    print_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    pages INT NOT NULL DEFAULT 1,
    copies INT NOT NULL DEFAULT 1,
    color_mode ENUM('bw', 'color') NOT NULL DEFAULT 'bw',
    duplex ENUM('single', 'double') NOT NULL DEFAULT 'single',
    paper_size ENUM('A4', 'A3') NOT NULL DEFAULT 'A4',
    binding ENUM('none', 'spiral') NOT NULL DEFAULT 'none',
    total_cost DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('Pending', 'Verifying', 'Paid', 'Rejected') DEFAULT 'Pending',
    payment_id VARCHAR(100) DEFAULT NULL,
    pickup_token VARCHAR(6) DEFAULT NULL,
    status ENUM('Queued', 'Printing', 'Ready', 'Collected') DEFAULT 'Queued',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS canteen_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    is_available BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS food_orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    pickup_slot VARCHAR(50) NOT NULL,
    total_cost DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('Pending', 'Verifying', 'Paid', 'Rejected') DEFAULT 'Pending',
    payment_id VARCHAR(100) DEFAULT NULL,
    pickup_token VARCHAR(6) DEFAULT NULL,
    status ENUM('Queued', 'Preparing', 'Ready', 'Collected') DEFAULT 'Queued',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES canteen_items(item_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS emergency_alerts (
    alert_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    campus_location VARCHAR(150) NOT NULL,
    description VARCHAR(255) DEFAULT 'Urgent Medical Assistance Needed',
    status ENUM('Active', 'Dispatched', 'Resolved') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES users(user_id) ON DELETE CASCADE
);

INSERT INTO canteen_items (name, category, price, is_available) VALUES
('Masala Dosa', 'Breakfast', 45.00, TRUE),
('Idli Vada Combo', 'Breakfast', 35.00, TRUE),
('Veg Puff', 'Snacks', 20.00, TRUE),
('Paneer Grilled Sandwich', 'Snacks', 50.00, TRUE),
('Cold Coffee', 'Beverages', 40.00, TRUE);
