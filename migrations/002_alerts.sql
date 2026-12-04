CREATE TABLE alerts (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  incident_id bigint NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  monitor_id  uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('down', 'up')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  attempts    integer NOT NULL DEFAULT 0,
  last_error  text,
  UNIQUE (incident_id, kind)
);

-- only the unsent rows get indexed, so the pending lookup stays tiny
CREATE INDEX idx_alerts_pending ON alerts (created_at) WHERE sent_at IS NULL;