-- Empêche la réutilisation d'un opId avec un contenu différent.
-- NULL conserve la compatibilité avec les opérations enregistrées avant cette migration.
ALTER TABLE applied_ops ADD COLUMN request_hash TEXT;
