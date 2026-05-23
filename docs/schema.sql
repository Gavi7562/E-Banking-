CREATE TABLE banking_user (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  password VARCHAR(128) NOT NULL,
  last_login DATETIME NULL,
  is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
  username VARCHAR(150) NOT NULL UNIQUE,
  first_name VARCHAR(150) NOT NULL DEFAULT '',
  last_name VARCHAR(150) NOT NULL DEFAULT '',
  email VARCHAR(254) NOT NULL UNIQUE,
  is_staff BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  date_joined DATETIME NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER',
  phone VARCHAR(20) NOT NULL DEFAULT '',
  address LONGTEXT NOT NULL,
  INDEX idx_user_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_account (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  user_id BIGINT NOT NULL UNIQUE,
  account_number VARCHAR(18) NOT NULL UNIQUE,
  ifsc VARCHAR(11) NOT NULL,
  balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING_KYC',
  daily_transaction_limit DECIMAL(12,2) NOT NULL DEFAULT 50000.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_account_user FOREIGN KEY (user_id) REFERENCES banking_user(id),
  INDEX idx_account_number (account_number),
  INDEX idx_account_ifsc (ifsc),
  INDEX idx_account_status (status),
  INDEX idx_account_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_kycdetail (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  user_id BIGINT NOT NULL UNIQUE,
  id_type VARCHAR(50) NOT NULL DEFAULT '',
  id_number VARCHAR(80) NOT NULL DEFAULT '',
  document VARCHAR(100) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'NOT_SUBMITTED',
  rejection_reason LONGTEXT NOT NULL,
  reviewed_by_id BIGINT NULL,
  reviewed_at DATETIME NULL,
  CONSTRAINT fk_kyc_user FOREIGN KEY (user_id) REFERENCES banking_user(id),
  CONSTRAINT fk_kyc_reviewer FOREIGN KEY (reviewed_by_id) REFERENCES banking_user(id),
  INDEX idx_kyc_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_transaction (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  reference VARCHAR(36) NOT NULL UNIQUE,
  from_account_id BIGINT NULL,
  to_account_id BIGINT NULL,
  transaction_type VARCHAR(20) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
  description VARCHAR(255) NOT NULL DEFAULT '',
  is_suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  flagged_reason LONGTEXT NOT NULL,
  CONSTRAINT fk_tx_from_account FOREIGN KEY (from_account_id) REFERENCES banking_account(id),
  CONSTRAINT fk_tx_to_account FOREIGN KEY (to_account_id) REFERENCES banking_account(id),
  INDEX idx_tx_reference (reference),
  INDEX idx_tx_created (created_at),
  INDEX idx_tx_type_status (transaction_type, status),
  INDEX idx_tx_suspicious_created (is_suspicious, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_loan (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  user_id BIGINT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  tenure_months INT UNSIGNED NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  annual_income DECIMAL(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  rejection_reason LONGTEXT NOT NULL,
  reviewed_by_id BIGINT NULL,
  reviewed_at DATETIME NULL,
  CONSTRAINT fk_loan_user FOREIGN KEY (user_id) REFERENCES banking_user(id),
  CONSTRAINT fk_loan_reviewer FOREIGN KEY (reviewed_by_id) REFERENCES banking_user(id),
  INDEX idx_loan_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_complaint (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  user_id BIGINT NOT NULL,
  subject VARCHAR(160) NOT NULL,
  description LONGTEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  resolution_notes LONGTEXT NOT NULL,
  handled_by_id BIGINT NULL,
  resolved_at DATETIME NULL,
  CONSTRAINT fk_complaint_user FOREIGN KEY (user_id) REFERENCES banking_user(id),
  CONSTRAINT fk_complaint_handler FOREIGN KEY (handled_by_id) REFERENCES banking_user(id),
  INDEX idx_complaint_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE banking_auditlog (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  actor_id BIGINT NULL,
  action VARCHAR(80) NOT NULL,
  entity VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NOT NULL,
  metadata JSON NOT NULL,
  ip_address VARCHAR(39) NULL,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES banking_user(id),
  INDEX idx_audit_action_created (action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
