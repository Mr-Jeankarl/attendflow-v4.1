-- Suivi prudent du cycle de vie des objets R2.
-- Les uploads non encore rattachés restent en attente : ils ne sont jamais collectés
-- automatiquement, car un appareil peut être hors ligne longtemps.
CREATE TABLE IF NOT EXISTS file_objects (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('score', 'audio', 'logo', 'photo')),
  state TEXT NOT NULL CHECK (state IN ('pending', 'active', 'retired')),
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  retired_at TEXT,
  delete_after TEXT
);
CREATE INDEX IF NOT EXISTS file_objects_gc
  ON file_objects(state, delete_after)
  WHERE state = 'retired';
