-- Versionner les paramètres du chœur pour appliquer la même règle de conflit
-- que les autres enregistrements : première écriture acceptée par le serveur.
ALTER TABLE settings ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE settings ADD COLUMN updated_at TEXT;
ALTER TABLE settings ADD COLUMN updated_by TEXT;
