-- Invariants de sécurité que les contrôles applicatifs seuls ne peuvent pas
-- garantir en présence de deux requêtes d'administration concurrentes.

-- Il doit toujours rester au moins un responsable actif.
CREATE TRIGGER IF NOT EXISTS prevent_last_active_resp_role_removal
BEFORE DELETE ON user_roles
WHEN OLD.role_id = 'resp'
  AND EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id AND status = 'active')
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.role_id = 'resp' AND u.status = 'active' AND u.id <> OLD.user_id
  )
BEGIN
  SELECT RAISE(ABORT, 'last_active_responsible');
END;

CREATE TRIGGER IF NOT EXISTS prevent_last_active_resp_disable
BEFORE UPDATE OF status ON users
WHEN OLD.status = 'active' AND NEW.status <> 'active'
  AND EXISTS (SELECT 1 FROM user_roles WHERE user_id = OLD.id AND role_id = 'resp')
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.role_id = 'resp' AND u.status = 'active' AND u.id <> OLD.id
  )
BEGIN
  SELECT RAISE(ABORT, 'last_active_responsible');
END;
