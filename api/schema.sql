-- Tables of the online leaderboard (also created automatically on the first request).
CREATE TABLE IF NOT EXISTS sp_runs (
  id CHAR(32) NOT NULL PRIMARY KEY,
  started DOUBLE NOT NULL,
  last_report DOUBLE NOT NULL,
  next_level TINYINT NOT NULL DEFAULT 1,
  total INT NOT NULL DEFAULT 0,
  status VARCHAR(10) NOT NULL DEFAULT 'active',
  reason VARCHAR(120) NULL,
  ip_hash CHAR(64) NOT NULL,
  KEY ip_started (ip_hash, started)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sp_run_levels (
  run_id CHAR(32) NOT NULL,
  level TINYINT NOT NULL,
  score INT NOT NULL,
  seconds DOUBLE NOT NULL,
  stats TEXT NOT NULL,
  PRIMARY KEY (run_id, level)
) DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sp_scores (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  run_id CHAR(32) NOT NULL,
  name VARCHAR(40) NOT NULL,
  score INT NOT NULL,
  level TINYINT NOT NULL,
  victory TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  UNIQUE KEY run (run_id),
  KEY score (score)
) DEFAULT CHARSET=utf8mb4;
