-- Liens temporaires de lecture des fichiers R2.
-- Le jeton de session ne doit jamais apparaître dans une URL : les tickets sont
-- aléatoires, limités à un fichier et expirent rapidement.
CREATE TABLE IF NOT EXISTS file_access_tickets (
  ticket_hash TEXT PRIMARY KEY,
  file_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS file_access_tickets_expiry
  ON file_access_tickets(expires_at);
CREATE INDEX IF NOT EXISTS file_access_tickets_user
  ON file_access_tickets(user_id, expires_at);
