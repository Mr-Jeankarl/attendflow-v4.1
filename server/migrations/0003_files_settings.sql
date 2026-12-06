-- Fichiers (R2) : type de partition (pdf ou image) et logo du chœur.
ALTER TABLE songs ADD COLUMN score_type TEXT CHECK (score_type IN ('pdf', 'image'));
INSERT OR IGNORE INTO settings (key, value) VALUES ('choir_logo', '');
UPDATE settings SET value = 'Grand Chœur Polyphonique' WHERE key = 'choir_name';
-- Droit de modifier le nom et le logo du chœur.
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES ('resp', 'settings.edit'), ('bureau', 'settings.edit');
