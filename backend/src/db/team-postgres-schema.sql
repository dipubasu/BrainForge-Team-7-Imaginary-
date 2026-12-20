CREATE TABLE "users" (
  "id" uuid PRIMARY KEY,
  "name" varchar,
  "phone_or_email" varchar UNIQUE,
  "password_hash" varchar,
  "role" varchar,
  "department_id" uuid,
  "points" int DEFAULT 0,
  "created_at" timestamp
);

CREATE TABLE "categories" (
  "id" uuid PRIMARY KEY,
  "name" varchar UNIQUE,
  "severity_base" int,
  "sla_hours" int,
  "department_id" uuid
);

CREATE TABLE "departments" (
  "id" uuid PRIMARY KEY,
  "name" varchar UNIQUE,
  "ward_coverage" varchar
);

CREATE TABLE "issues" (
  "id" uuid PRIMARY KEY,
  "reporter_id" uuid,
  "category_id" uuid,
  "department_id" uuid,
  "title" varchar,
  "description" text,
  "photo_before_webp" text,
  "photo_after_webp" text,
  "latitude" float,
  "longitude" float,
  "ward" varchar,
  "address_text" varchar,
  "status" varchar,
  "priority_score" int,
  "score_severity" int,
  "score_support" int,
  "score_age" int,
  "score_sensitive" int,
  "score_repeat" int,
  "support_count" int DEFAULT 0,
  "sla_deadline" timestamp,
  "created_at" timestamp,
  "updated_at" timestamp,
  "resolved_at" timestamp
);

CREATE TABLE "supports" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "created_at" timestamp
);

CREATE TABLE "status_history" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "changed_by" uuid,
  "from_status" varchar,
  "to_status" varchar,
  "note" text,
  "created_at" timestamp
);

CREATE TABLE "notifications" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "issue_id" uuid,
  "message" text,
  "is_read" boolean DEFAULT false,
  "created_at" timestamp
);

CREATE TABLE "outbox" (
  "id" uuid PRIMARY KEY,
  "table_name" varchar,
  "row_id" uuid,
  "operation" varchar,
  "payload_json" text,
  "created_at" timestamp,
  "replayed_at" timestamp
);

CREATE TABLE "wards" (
  "id" uuid PRIMARY KEY,
  "name" varchar UNIQUE,
  "boundary_geojson" text,
  "cleanliness_score" int
);

CREATE TABLE "announcements" (
  "id" uuid PRIMARY KEY,
  "created_by" uuid,
  "ward" varchar,
  "title" varchar,
  "message" text,
  "latitude" float,
  "longitude" float,
  "starts_at" timestamp,
  "ends_at" timestamp,
  "created_at" timestamp
);

CREATE TABLE "comments" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "message" text,
  "is_hidden" boolean DEFAULT false,
  "created_at" timestamp
);

CREATE TABLE "follows" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "created_at" timestamp
);

CREATE TABLE "area_subscriptions" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "ward" varchar,
  "latitude" float,
  "longitude" float,
  "radius_m" int DEFAULT 1000,
  "created_at" timestamp
);

CREATE TABLE "badges" (
  "id" uuid PRIMARY KEY,
  "name" varchar UNIQUE,
  "description" varchar,
  "points_required" int
);

CREATE TABLE "user_badges" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "badge_id" uuid,
  "earned_at" timestamp
);

CREATE TABLE "qr_locations" (
  "id" uuid PRIMARY KEY,
  "name" varchar,
  "latitude" float,
  "longitude" float,
  "ward" varchar,
  "qr_code" varchar UNIQUE,
  "created_by" uuid,
  "created_at" timestamp
);

CREATE TABLE "audit_logs" (
  "id" uuid PRIMARY KEY,
  "admin_id" uuid,
  "action" varchar,
  "table_name" varchar,
  "row_id" uuid,
  "details" text,
  "created_at" timestamp
);

CREATE TABLE "settings" (
  "id" uuid PRIMARY KEY,
  "key" varchar UNIQUE,
  "value" text,
  "updated_by" uuid,
  "updated_at" timestamp
);

CREATE TABLE "issue_photos" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "uploaded_by" uuid,
  "photo_webp" text,
  "kind" varchar,
  "created_at" timestamp
);

CREATE TABLE "community_verifications" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "still_there" boolean,
  "created_at" timestamp
);

CREATE TABLE "refresh_tokens" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "token_hash" varchar,
  "expires_at" timestamp,
  "revoked_at" timestamp,
  "created_at" timestamp
);

CREATE TABLE "otp_codes" (
  "id" uuid PRIMARY KEY,
  "phone_or_email" varchar,
  "code_hash" varchar,
  "purpose" varchar,
  "expires_at" timestamp,
  "used_at" timestamp,
  "created_at" timestamp
);

CREATE TABLE "push_devices" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "device_token" varchar UNIQUE,
  "platform" varchar,
  "created_at" timestamp
);

CREATE TABLE "voice_notes" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "audio_url" text,
  "transcript" text,
  "created_at" timestamp
);

CREATE TABLE "issue_flags" (
  "id" uuid PRIMARY KEY,
  "issue_id" uuid,
  "user_id" uuid,
  "reason" varchar,
  "status" varchar,
  "created_at" timestamp
);

CREATE TABLE "trips" (
  "id" uuid PRIMARY KEY,
  "department_id" uuid,
  "assigned_to" uuid,
  "status" varchar,
  "planned_at" timestamp,
  "created_at" timestamp
);

CREATE TABLE "trip_stops" (
  "id" uuid PRIMARY KEY,
  "trip_id" uuid,
  "issue_id" uuid,
  "stop_order" int,
  "arrived_at" timestamp,
  "completed_at" timestamp
);

CREATE TABLE "maintenance_schedules" (
  "id" uuid PRIMARY KEY,
  "department_id" uuid,
  "ward" varchar,
  "title" varchar,
  "description" text,
  "starts_at" timestamp,
  "ends_at" timestamp,
  "created_by" uuid
);

CREATE TABLE "staff_shifts" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "department_id" uuid,
  "starts_at" timestamp,
  "ends_at" timestamp
);

CREATE TABLE "vehicles" (
  "id" uuid PRIMARY KEY,
  "department_id" uuid,
  "name" varchar,
  "plate_number" varchar UNIQUE,
  "status" varchar
);

CREATE TABLE "resources" (
  "id" uuid PRIMARY KEY,
  "department_id" uuid,
  "name" varchar,
  "quantity" int,
  "unit" varchar
);

CREATE TABLE "budgets" (
  "id" uuid PRIMARY KEY,
  "department_id" uuid,
  "ward" varchar,
  "category_id" uuid,
  "amount" float,
  "spent" float,
  "period" varchar
);

CREATE TABLE "sla_policies" (
  "id" uuid PRIMARY KEY,
  "category_id" uuid,
  "target_hours" int,
  "escalation_hours" int,
  "escalation_department_id" uuid
);

CREATE TABLE "volunteers" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "ward" varchar,
  "skills" text,
  "is_available" boolean DEFAULT true
);

CREATE TABLE "volunteer_assignments" (
  "id" uuid PRIMARY KEY,
  "volunteer_id" uuid,
  "issue_id" uuid,
  "status" varchar,
  "assigned_at" timestamp,
  "completed_at" timestamp
);

CREATE TABLE "emergency_alerts" (
  "id" uuid PRIMARY KEY,
  "created_by" uuid,
  "title" varchar,
  "message" text,
  "ward" varchar,
  "severity" varchar,
  "starts_at" timestamp,
  "ends_at" timestamp,
  "created_at" timestamp
);

CREATE TABLE "sensors" (
  "id" uuid PRIMARY KEY,
  "name" varchar,
  "type" varchar,
  "latitude" float,
  "longitude" float,
  "ward" varchar,
  "status" varchar
);

CREATE TABLE "sensor_readings" (
  "id" uuid PRIMARY KEY,
  "sensor_id" uuid,
  "value" float,
  "unit" varchar,
  "recorded_at" timestamp
);

CREATE TABLE "weather_snapshots" (
  "id" uuid PRIMARY KEY,
  "ward" varchar,
  "condition" varchar,
  "rainfall_mm" float,
  "temperature_c" float,
  "recorded_at" timestamp
);

CREATE TABLE "feedback" (
  "id" uuid PRIMARY KEY,
  "user_id" uuid,
  "issue_id" uuid,
  "rating" int,
  "message" text,
  "created_at" timestamp
);

CREATE TABLE "api_keys" (
  "id" uuid PRIMARY KEY,
  "owner_name" varchar,
  "key_hash" varchar UNIQUE,
  "scopes" varchar,
  "is_active" boolean DEFAULT true,
  "created_at" timestamp,
  "last_used_at" timestamp
);

CREATE TABLE "exports" (
  "id" uuid PRIMARY KEY,
  "requested_by" uuid,
  "export_type" varchar,
  "file_url" text,
  "status" varchar,
  "created_at" timestamp
);

CREATE TABLE "backups" (
  "id" uuid PRIMARY KEY,
  "database_name" varchar,
  "file_url" text,
  "size_bytes" int,
  "status" varchar,
  "created_at" timestamp
);

CREATE TABLE "translations" (
  "id" uuid PRIMARY KEY,
  "key" varchar,
  "language" varchar,
  "value" text
);

CREATE UNIQUE INDEX ON "supports" ("issue_id", "user_id");

CREATE UNIQUE INDEX ON "follows" ("issue_id", "user_id");

CREATE UNIQUE INDEX ON "user_badges" ("user_id", "badge_id");

CREATE UNIQUE INDEX ON "community_verifications" ("issue_id", "user_id");

CREATE UNIQUE INDEX ON "translations" ("key", "language");

ALTER TABLE "users" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "categories" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issues" ADD FOREIGN KEY ("reporter_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issues" ADD FOREIGN KEY ("category_id") REFERENCES "categories" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issues" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "supports" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "supports" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "status_history" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "status_history" ADD FOREIGN KEY ("changed_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "notifications" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "notifications" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "announcements" ADD FOREIGN KEY ("created_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "comments" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "comments" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "follows" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "follows" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "area_subscriptions" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "user_badges" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "user_badges" ADD FOREIGN KEY ("badge_id") REFERENCES "badges" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "qr_locations" ADD FOREIGN KEY ("created_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "audit_logs" ADD FOREIGN KEY ("admin_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "settings" ADD FOREIGN KEY ("updated_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issue_photos" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issue_photos" ADD FOREIGN KEY ("uploaded_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "community_verifications" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "community_verifications" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "refresh_tokens" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "push_devices" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "voice_notes" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "voice_notes" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issue_flags" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "issue_flags" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "trips" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "trips" ADD FOREIGN KEY ("assigned_to") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "trip_stops" ADD FOREIGN KEY ("trip_id") REFERENCES "trips" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "trip_stops" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "maintenance_schedules" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "maintenance_schedules" ADD FOREIGN KEY ("created_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "staff_shifts" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "staff_shifts" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "vehicles" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "resources" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "budgets" ADD FOREIGN KEY ("department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "budgets" ADD FOREIGN KEY ("category_id") REFERENCES "categories" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "sla_policies" ADD FOREIGN KEY ("category_id") REFERENCES "categories" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "sla_policies" ADD FOREIGN KEY ("escalation_department_id") REFERENCES "departments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "volunteers" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "volunteer_assignments" ADD FOREIGN KEY ("volunteer_id") REFERENCES "volunteers" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "volunteer_assignments" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "emergency_alerts" ADD FOREIGN KEY ("created_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "sensor_readings" ADD FOREIGN KEY ("sensor_id") REFERENCES "sensors" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "feedback" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "feedback" ADD FOREIGN KEY ("issue_id") REFERENCES "issues" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "exports" ADD FOREIGN KEY ("requested_by") REFERENCES "users" ("id") DEFERRABLE INITIALLY IMMEDIATE;
