-- one row per monitor per day, so the 90-day bar reads 90 rows instead of ~130k checks
CREATE TABLE daily_stats (
  monitor_id uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  day        date NOT NULL,
  total      integer NOT NULL,
  up         integer NOT NULL,
  avg_ms     integer,
  PRIMARY KEY (monitor_id, day),
  CHECK (up <= total)
);