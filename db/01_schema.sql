CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE plans (
  name TEXT PRIMARY KEY,
  monthly_scan_limit INT NOT NULL
);

CREATE TABLE organizations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  plan TEXT NOT NULL REFERENCES plans(name),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  org_id INT NOT NULL REFERENCES organizations(id),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE projects (
  id SERIAL PRIMARY KEY,
  org_id INT NOT NULL REFERENCES organizations(id),
  name TEXT NOT NULL,
  created_by INT REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE scans (
  id SERIAL PRIMARY KEY,
  org_id INT NOT NULL REFERENCES organizations(id),
  project_id INT NOT NULL REFERENCES projects(id),
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('pending','running','completed','failed')),
  package_count INT DEFAULT 0,
  created_by INT REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE findings (
  id SERIAL PRIMARY KEY,
  scan_id INT NOT NULL REFERENCES scans(id),
  org_id INT NOT NULL REFERENCES organizations(id),
  package_name TEXT NOT NULL,
  version TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('critical','high','medium','low')),
  reason TEXT NOT NULL
);

CREATE TABLE usage (
  id SERIAL PRIMARY KEY,
  org_id INT NOT NULL REFERENCES organizations(id),
  month TEXT NOT NULL,            -- e.g. '2026-11'
  scans_used INT NOT NULL DEFAULT 0,
  UNIQUE (org_id, month)
);

CREATE TABLE threat_db (
  id SERIAL PRIMARY KEY,
  package_name TEXT NOT NULL,
  version TEXT NOT NULL,
  severity TEXT NOT NULL,
  reason TEXT NOT NULL,
  UNIQUE (package_name, version)
);