-- Les identifiants d'opération sont uniques par utilisateur, pas globalement.
-- L'index initial pouvait empêcher deux comptes distincts d'auditer un opId identique.
DROP INDEX IF EXISTS audit_events_op_id_unique;
CREATE UNIQUE INDEX audit_events_user_op_id_unique
  ON audit_events(user_id, op_id)
  WHERE op_id IS NOT NULL;
