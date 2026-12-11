-- Campus Placement Analytics & Prediction System
-- Normalized MySQL Database Schema (5 Core Entities + Dataset Uploads + Prediction Logs)

CREATE DATABASE IF NOT EXISTS campus_placement_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campus_placement_db;

DROP TABLE IF EXISTS salary_details;
DROP TABLE IF EXISTS placement_details;
DROP TABLE IF EXISTS skills;
DROP TABLE IF EXISTS academic_performance;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS students_placement;
DROP TABLE IF EXISTS dataset_uploads;
DROP TABLE IF EXISTS prediction_logs;

CREATE TABLE dataset_uploads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    raw_row_count INT NOT NULL DEFAULT 0,
    processed_row_count INT NOT NULL DEFAULT 0,
    duplicate_count INT NOT NULL DEFAULT 0,
    columns_count INT NOT NULL DEFAULT 0,
    column_mapping_json LONGTEXT NOT NULL,
    missing_values_json LONGTEXT NOT NULL,
    validation_report_json LONGTEXT NOT NULL,
    statistics_json LONGTEXT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1. Students
CREATE TABLE students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dataset_id INT NULL,
    student_code VARCHAR(64) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    degree_type VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_students_dataset (dataset_id),
    INDEX idx_students_spec (specialization),
    INDEX idx_students_code (student_code),
    CONSTRAINT fk_students_dataset
      FOREIGN KEY (dataset_id) REFERENCES dataset_uploads(id)
      ON DELETE CASCADE
);

-- 2. Academic Performance
CREATE TABLE academic_performance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    ssc_percentage DECIMAL(5, 2) NOT NULL,
    ssc_board VARCHAR(50) NULL,
    hsc_percentage DECIMAL(5, 2) NOT NULL,
    hsc_board VARCHAR(50) NULL,
    hsc_stream VARCHAR(50) NULL,
    degree_percentage DECIMAL(5, 2) NOT NULL,
    mba_percentage DECIMAL(5, 2) NOT NULL,
    cgpa DECIMAL(4, 2) NOT NULL,
    INDEX idx_acad_cgpa (cgpa),
    INDEX idx_acad_degree (degree_percentage),
    CONSTRAINT fk_academic_student
      FOREIGN KEY (student_id) REFERENCES students(id)
      ON DELETE CASCADE
);

-- 3. Skills & Experience
CREATE TABLE skills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    work_experience VARCHAR(16) NOT NULL DEFAULT 'No',
    work_experience_months INT NOT NULL DEFAULT 0,
    employability_test_percentage DECIMAL(5, 2) NOT NULL,
    internships_count INT NULL DEFAULT 0,
    technical_skills_score DECIMAL(5, 2) NULL,
    communication_skills_score DECIMAL(5, 2) NULL,
    INDEX idx_skills_workex (work_experience),
    CONSTRAINT fk_skills_student
      FOREIGN KEY (student_id) REFERENCES students(id)
      ON DELETE CASCADE
);

-- 4. Placement Details
CREATE TABLE placement_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    placement_status ENUM('Placed', 'Not Placed') NOT NULL,
    company_tier VARCHAR(50) NULL,
    placement_year INT NULL,
    INDEX idx_placement_status (placement_status),
    CONSTRAINT fk_placement_student
      FOREIGN KEY (student_id) REFERENCES students(id)
      ON DELETE CASCADE
);

-- 5. Salary Details
CREATE TABLE salary_details (
    id INT AUTO_INCREMENT PRIMARY KEY,
    placement_id INT NOT NULL UNIQUE,
    student_id INT NOT NULL UNIQUE,
    salary DECIMAL(12, 2) NULL,
    salary_package_lpa DECIMAL(8, 2) NULL,
    INDEX idx_salary_lpa (salary_package_lpa),
    CONSTRAINT fk_salary_placement
      FOREIGN KEY (placement_id) REFERENCES placement_details(id)
      ON DELETE CASCADE,
    CONSTRAINT fk_salary_student
      FOREIGN KEY (student_id) REFERENCES students(id)
      ON DELETE CASCADE
);

-- ML Prediction History
CREATE TABLE prediction_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ssc_percentage DECIMAL(5, 2) NOT NULL,
    hsc_percentage DECIMAL(5, 2) NOT NULL,
    degree_percentage DECIMAL(5, 2) NOT NULL,
    work_experience VARCHAR(16) NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    mba_percentage DECIMAL(5, 2) NOT NULL,
    employability_test_percentage DECIMAL(5, 2) NOT NULL,
    predicted_status ENUM('Placed', 'Not Placed') NOT NULL,
    placement_probability DECIMAL(5, 4) NOT NULL,
    model_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
