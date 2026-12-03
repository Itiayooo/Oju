CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,32}$'),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE monitors (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             text NOT NULL,
  url              text NOT NULL,
  interval_seconds integer NOT NULL DEFAULT 60 CHECK (interval_seconds >= 30),
  expected_status  integer NOT NULL DEFAULT 200,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_monitors_user ON monitors (user_id);


CREATE TABLE checks (
  id          bigint GENERATED ALWAYS AS IDENTITY,
  monitor_id  uuid NOT NULL,
  checked_at  timestamptz NOT NULL DEFAULT now(),
  status_code integer,
  response_ms integer,
  is_up       boolean NOT NULL,
  error       text,
  PRIMARY KEY (id, checked_at)
) PARTITION BY RANGE (checked_at);

CREATE INDEX idx_checks_monitor_time ON checks (monitor_id, checked_at DESC);

CREATE TABLE checks_2026_12 PARTITION OF checks
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
CREATE TABLE checks_2027_01 PARTITION OF checks
  FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');

CREATE TABLE incidents (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  monitor_id  uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  started_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK (resolved_at IS NULL OR resolved_at >= started_at)
);


CREATE UNIQUE INDEX idx_one_open_incident
  ON incidents (monitor_id) WHERE resolved_at IS NULL;

CREATE INDEX idx_incidents_monitor_time ON incidents (monitor_id, started_at DESC);