CREATE DATABASE IF NOT EXISTS job_automation;
USE job_automation;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) DEFAULT '',
  email VARCHAR(255) UNIQUE,
  password VARCHAR(255),
  avatar VARCHAR(255) DEFAULT '',
  bio TEXT,
  headline VARCHAR(255),
  phone VARCHAR(20),
  linkedin VARCHAR(255),
  github VARCHAR(255),
  portfolio VARCHAR(255),
  role_preferences TEXT,
  skills TEXT,
  experience INT,
  salary_range VARCHAR(255),
  location VARCHAR(255),
  resume_file VARCHAR(500),
  resume_uploaded_at TIMESTAMP NULL DEFAULT NULL,
  provider VARCHAR(50) DEFAULT 'local',
  google_id VARCHAR(255) DEFAULT NULL,
  github_id VARCHAR(255) DEFAULT NULL,
  reset_token VARCHAR(255) DEFAULT NULL,
  reset_expires DATETIME DEFAULT NULL,
  timezone VARCHAR(50) DEFAULT 'UTC',
  notification_preferences TEXT,
  theme_preference VARCHAR(20) DEFAULT 'light',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255),
  company VARCHAR(255),
  location VARCHAR(255),
  salary VARCHAR(255),
  experience VARCHAR(255),
  skills TEXT,
  job_description TEXT,
  source VARCHAR(255),
  apply_link TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS job_sources (
  source_key VARCHAR(50) PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  description TEXT,
  enabled TINYINT(1) DEFAULT 1,
  sort_order INT DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS job_source_health (
  source_key VARCHAR(50) PRIMARY KEY,
  last_status VARCHAR(20) DEFAULT 'idle',
  last_success_at DATETIME NULL,
  last_failure_at DATETIME NULL,
  last_fetched_count INT DEFAULT 0,
  last_inserted_count INT DEFAULT 0,
  last_error_count INT DEFAULT 0,
  last_error_message TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO job_sources (source_key, display_name, description, enabled, sort_order)
VALUES
  ('greenhouse', 'Greenhouse', 'Public ATS boards from leading companies.', 1, 1),
  ('remotive', 'Remotive', 'Remote-first jobs from a live public API.', 1, 2),
  ('remoteok', 'RemoteOK', 'Remote job feed with broad coverage.', 1, 3),
  ('arbeitnow', 'Arbeitnow', 'Curated public job board with remote-friendly listings.', 1, 4),
  ('indeed', 'Indeed (legacy demo)', 'Legacy adapter kept for compatibility with demo data.', 0, 5),
  ('lever', 'Lever (legacy demo)', 'Legacy adapter kept for compatibility with demo data.', 0, 6)
ON DUPLICATE KEY UPDATE
  display_name = VALUES(display_name),
  description = VALUES(description),
  sort_order = VALUES(sort_order);

INSERT INTO job_source_health (source_key)
VALUES
  ('greenhouse'),
  ('remotive'),
  ('remoteok'),
  ('arbeitnow'),
  ('indeed'),
  ('lever')
ON DUPLICATE KEY UPDATE source_key = VALUES(source_key);

CREATE TABLE IF NOT EXISTS companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255),
  rating FLOAT,
  work_life_balance FLOAT,
  description TEXT
);

CREATE TABLE IF NOT EXISTS applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  job_id INT,
  company VARCHAR(255),
  role VARCHAR(255),
  date_applied DATE,
  status VARCHAR(255),
  CONSTRAINT fk_applications_job
    FOREIGN KEY (job_id) REFERENCES jobs(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);
