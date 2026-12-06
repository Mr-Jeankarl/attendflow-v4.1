-- Super Administrateur propriétaire : promotion volontaire après déploiement,
-- protégée par un secret de bootstrap et une ligne singleton atomique.
INSERT INTO roles (id, name, rank) VALUES ('superadmin', 'Super Administrateur', 100)
ON CONFLICT(id) DO NOTHING;
INSERT OR IGNORE INTO role_permissions (role_id, permission)
SELECT 'superadmin', permission FROM role_permissions;

CREATE TABLE IF NOT EXISTS system_owner (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  claimed_at TEXT NOT NULL
);

-- Le statut propriétaire est irréversible depuis les routes ordinaires de gestion.
CREATE TRIGGER IF NOT EXISTS protect_superadmin_role_delete
BEFORE DELETE ON user_roles
WHEN OLD.role_id = 'superadmin'
BEGIN SELECT RAISE(ABORT, 'superadmin_protected'); END;

CREATE TRIGGER IF NOT EXISTS protect_superadmin_role_update
BEFORE UPDATE ON user_roles
WHEN OLD.role_id = 'superadmin'
BEGIN SELECT RAISE(ABORT, 'superadmin_protected'); END;

CREATE TRIGGER IF NOT EXISTS protect_superadmin_user_disable
BEFORE UPDATE OF status ON users
WHEN NEW.status <> 'active'
 AND EXISTS (SELECT 1 FROM user_roles WHERE user_id = OLD.id AND role_id = 'superadmin')
BEGIN SELECT RAISE(ABORT, 'superadmin_protected'); END;

CREATE TRIGGER IF NOT EXISTS protect_superadmin_user_delete
BEFORE DELETE ON users
WHEN EXISTS (SELECT 1 FROM user_roles WHERE user_id = OLD.id AND role_id = 'superadmin')
BEGIN SELECT RAISE(ABORT, 'superadmin_protected'); END;

-- État de lecture des alertes par compte (partagé entre appareils).
CREATE TABLE IF NOT EXISTS alert_reads (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_id TEXT NOT NULL,
  read_at TEXT NOT NULL,
  PRIMARY KEY (user_id, alert_id)
);
CREATE INDEX IF NOT EXISTS alert_reads_user ON alert_reads(user_id, read_at);
