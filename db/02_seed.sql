INSERT INTO plans VALUES ('Starter', 10), ('Pro', 100);

INSERT INTO organizations (name, plan) VALUES
  ('TechNova Solutions', 'Starter'),     -- Tenant A, id 1
  ('DevSecure Technologies', 'Pro');     -- Tenant B, id 2

-- Test accounts (password for both: password123)
INSERT INTO users (org_id, email, password_hash) VALUES
  (1, 'alice@technova.test',  crypt('password123', gen_salt('bf'))),
  (2, 'bob@devsecure.test',   crypt('password123', gen_salt('bf')));

-- Synthetic threat data
INSERT INTO threat_db (package_name, version, severity, reason) VALUES
  ('expresss',        '1.0.0',   'critical', 'Typosquat of express; steals environment variables'),
  ('color-utils-pro', '2.1.3',   'high',     'Postinstall script downloads remote code'),
  ('lodash',          '4.17.15', 'medium',   'Known prototype pollution vulnerability'),
  ('event-streamer',  '3.3.6',   'critical', 'Injected payload targeting crypto wallets'),
  ('minimist',        '1.2.0',   'low',      'Prototype pollution in argument parsing');