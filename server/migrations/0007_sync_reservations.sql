-- Lie atomiquement chaque version réservée à l'opération qui la produit.
-- Le pull retient son curseur tant qu'une opération n'a pas terminé ses écritures.
ALTER TABLE applied_ops ADD COLUMN reserved_version INTEGER;
ALTER TABLE applied_ops ADD COLUMN pull_blocker INTEGER NOT NULL DEFAULT 0;

-- Les anciennes opérations en cours n'ont pas de version réservée traçable.
-- Le bloqueur force temporairement un rattrapage complet sans réutiliser une version.
UPDATE applied_ops
SET pull_blocker = 1
WHERE json_extract(result, '$.status') IN ('processing', 'retryable');

CREATE INDEX applied_ops_pending_version
ON applied_ops(reserved_version)
WHERE reserved_version IS NOT NULL;
