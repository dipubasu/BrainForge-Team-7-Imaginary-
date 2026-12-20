CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  ward_coverage TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_bn TEXT,
  icon TEXT,
  color TEXT NOT NULL DEFAULT '#666666',
  severity_default INTEGER NOT NULL DEFAULT 3,
  severity_base INTEGER,
  keywords TEXT,
  sla_hours INTEGER NOT NULL DEFAULT 72,
  responsible_department_id TEXT REFERENCES departments(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('citizen', 'admin', 'department')),
  department_id TEXT REFERENCES departments(id),
  points INTEGER NOT NULL DEFAULT 0,
  badges TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wards (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  polygon TEXT NOT NULL,
  boundary_geojson TEXT,
  cleanliness_score INTEGER,
  centroid_lat REAL NOT NULL,
  centroid_lng REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id),
  category_id TEXT NOT NULL REFERENCES categories(id),
  department_id TEXT REFERENCES departments(id),
  title TEXT,
  description TEXT NOT NULL,
  photo_url TEXT,
  photo_after_url TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  address TEXT,
  ward TEXT,
  landmark TEXT,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','verified','assigned','in_progress','resolved','citizen_confirmed','reopened')),
  severity INTEGER NOT NULL DEFAULT 3 CHECK (severity BETWEEN 1 AND 5),
  sensitive_location INTEGER NOT NULL DEFAULT 0,
  priority_score INTEGER NOT NULL DEFAULT 0,
  score_severity INTEGER NOT NULL DEFAULT 0,
  score_support INTEGER NOT NULL DEFAULT 0,
  score_age INTEGER NOT NULL DEFAULT 0,
  score_sensitive INTEGER NOT NULL DEFAULT 0,
  score_repeat INTEGER NOT NULL DEFAULT 0,
  priority_breakdown TEXT NOT NULL DEFAULT '{}',
  support_count INTEGER NOT NULL DEFAULT 0,
  recurrence_count INTEGER NOT NULL DEFAULT 0,
  suggested_department_id TEXT REFERENCES departments(id),
  suggestion_reason TEXT,
  is_simulated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  resolved_at TEXT,
  citizen_confirmed_at TEXT,
  reopen_count INTEGER NOT NULL DEFAULT 0,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  sla_due_at TEXT
);

CREATE TABLE IF NOT EXISTS supports (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  UNIQUE (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS follows (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  UNIQUE (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS status_history (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id TEXT REFERENCES users(id),
  department_id TEXT REFERENCES departments(id),
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  issue_id TEXT REFERENCES issues(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  target TEXT NOT NULL,
  sql_text TEXT NOT NULL,
  params_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  processed_at TEXT
);

-- Tables merged from team schema (Untitled.sql), types adapted to portable TEXT/REAL/INTEGER.
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  created_by TEXT REFERENCES users(id),
  ward TEXT, title TEXT NOT NULL, message TEXT NOT NULL,
  latitude REAL, longitude REAL, starts_at TEXT, ends_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS area_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  ward TEXT, latitude REAL, longitude REAL,
  radius_m INTEGER NOT NULL DEFAULT 1000, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS badges (
  id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, description TEXT, points_required INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS user_badges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  badge_id TEXT NOT NULL REFERENCES badges(id),
  earned_at TEXT NOT NULL, UNIQUE (user_id, badge_id)
);
CREATE TABLE IF NOT EXISTS qr_locations (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  latitude REAL NOT NULL, longitude REAL NOT NULL, ward TEXT,
  qr_code TEXT UNIQUE, created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT REFERENCES users(id),
  action TEXT NOT NULL, table_name TEXT, row_id TEXT, details TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY, key TEXT UNIQUE NOT NULL, value TEXT,
  updated_by TEXT REFERENCES users(id), updated_at TEXT
);
CREATE TABLE IF NOT EXISTS issue_photos (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  uploaded_by TEXT REFERENCES users(id),
  photo_webp TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'before', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS community_verifications (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  still_there INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL,
  UNIQUE (issue_id, user_id)
);
CREATE TABLE IF NOT EXISTS issue_flags (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id),
  user_id TEXT REFERENCES users(id),
  reason TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS voice_notes (
  id TEXT PRIMARY KEY,
  issue_id TEXT REFERENCES issues(id),
  user_id TEXT REFERENCES users(id),
  audio_url TEXT, transcript TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES departments(id),
  assigned_to TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'planned', planned_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trip_stops (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id),
  issue_id TEXT NOT NULL REFERENCES issues(id),
  stop_order INTEGER, arrived_at TEXT, completed_at TEXT
);
CREATE TABLE IF NOT EXISTS maintenance_schedules (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES departments(id),
  ward TEXT, title TEXT NOT NULL, description TEXT,
  starts_at TEXT, ends_at TEXT, created_by TEXT REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS emergency_alerts (
  id TEXT PRIMARY KEY,
  created_by TEXT REFERENCES users(id),
  title TEXT NOT NULL, message TEXT NOT NULL, ward TEXT, severity TEXT,
  starts_at TEXT, ends_at TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  issue_id TEXT REFERENCES issues(id),
  rating INTEGER, message TEXT, created_at TEXT NOT NULL
);
-- Reserved tables from team schema (schema migrated to both DBs; API added when the feature is built)
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), token_hash TEXT, expires_at TEXT, revoked_at TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS otp_codes (
  id TEXT PRIMARY KEY, phone_or_email TEXT, code_hash TEXT, purpose TEXT, expires_at TEXT, used_at TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS push_devices (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), device_token TEXT UNIQUE, platform TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS staff_shifts (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), department_id TEXT REFERENCES departments(id), starts_at TEXT, ends_at TEXT
);
CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY, department_id TEXT REFERENCES departments(id), name TEXT, plate_number TEXT UNIQUE, status TEXT
);
CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY, department_id TEXT REFERENCES departments(id), name TEXT, quantity INTEGER, unit TEXT
);
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY, department_id TEXT REFERENCES departments(id), ward TEXT,
  category_id TEXT REFERENCES categories(id), amount REAL, spent REAL, period TEXT
);
CREATE TABLE IF NOT EXISTS sla_policies (
  id TEXT PRIMARY KEY, category_id TEXT REFERENCES categories(id), target_hours INTEGER,
  escalation_hours INTEGER, escalation_department_id TEXT REFERENCES departments(id)
);
CREATE TABLE IF NOT EXISTS volunteers (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), ward TEXT, skills TEXT, is_available INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS volunteer_assignments (
  id TEXT PRIMARY KEY, volunteer_id TEXT REFERENCES volunteers(id), issue_id TEXT REFERENCES issues(id),
  status TEXT, assigned_at TEXT, completed_at TEXT
);
CREATE TABLE IF NOT EXISTS sensors (
  id TEXT PRIMARY KEY, name TEXT, type TEXT, latitude REAL, longitude REAL, ward TEXT, status TEXT
);
CREATE TABLE IF NOT EXISTS sensor_readings (
  id TEXT PRIMARY KEY, sensor_id TEXT REFERENCES sensors(id), value REAL, unit TEXT, recorded_at TEXT
);
CREATE TABLE IF NOT EXISTS weather_snapshots (
  id TEXT PRIMARY KEY, ward TEXT, condition TEXT, rainfall_mm REAL, temperature_c REAL, recorded_at TEXT
);
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY, owner_name TEXT, key_hash TEXT UNIQUE, scopes TEXT, is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT, last_used_at TEXT
);
CREATE TABLE IF NOT EXISTS exports (
  id TEXT PRIMARY KEY, requested_by TEXT REFERENCES users(id), export_type TEXT, file_url TEXT, status TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY, database_name TEXT, file_url TEXT, size_bytes INTEGER, status TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY, key TEXT NOT NULL, language TEXT NOT NULL, value TEXT, UNIQUE (key, language)
);

CREATE TABLE IF NOT EXISTS geo_locations (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  name_bn TEXT,
  level TEXT NOT NULL CHECK (level IN ('division', 'district', 'upazila', 'thana', 'union', 'post_office')),
  parent_id TEXT REFERENCES geo_locations(id),
  centroid_lat REAL,
  centroid_lng REAL,
  boundary_geojson TEXT,
  postcode TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_geo_parent ON geo_locations(parent_id, level);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_category ON issues(category_id);
CREATE INDEX IF NOT EXISTS idx_issues_ward ON issues(ward);
CREATE INDEX IF NOT EXISTS idx_issues_department ON issues(department_id);
CREATE INDEX IF NOT EXISTS idx_issues_lat_lng ON issues(lat, lng);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_history_issue ON status_history(issue_id, created_at);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status);
