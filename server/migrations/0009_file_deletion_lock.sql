-- Verrouillage atomique du nettoyage R2.
-- Une clé en état deleting ne peut plus être rattachée à une nouvelle ressource.
-- deleting_at sert de bail pour reprendre un nettoyage interrompu.
DROP INDEX IF EXISTS file_objects_gc;
ALTER TABLE file_objects RENAME TO file_objects_v8;

CREATE TABLE file_objects (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('score', 'audio', 'logo', 'photo')),
  state TEXT NOT NULL CHECK (state IN ('pending', 'active', 'retired', 'deleting')),
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  retired_at TEXT,
  delete_after TEXT,
  deleting_at TEXT
);

INSERT INTO file_objects (key, kind, state, uploaded_by, created_at, retired_at, delete_after, deleting_at)
SELECT key, kind, state, uploaded_by, created_at, retired_at, delete_after, NULL
FROM file_objects_v8;

DROP TABLE file_objects_v8;
CREATE INDEX file_objects_gc
  ON file_objects(state, delete_after, deleting_at)
  WHERE state IN ('retired', 'deleting');
