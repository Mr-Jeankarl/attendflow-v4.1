-- Identifiant de la dernière opération ayant modifié chaque enregistrement.
-- Permet de reprendre une opération interrompue après l'écriture principale,
-- sans rejouer cette écriture ni perdre ses étapes secondaires.
ALTER TABLE members ADD COLUMN last_op_id TEXT;
ALTER TABLE sessions ADD COLUMN last_op_id TEXT;
ALTER TABLE attendance ADD COLUMN last_op_id TEXT;
ALTER TABLE songs ADD COLUMN last_op_id TEXT;
ALTER TABLE information_items ADD COLUMN last_op_id TEXT;
ALTER TABLE settings ADD COLUMN last_op_id TEXT;

-- Évite de dupliquer les événements d'audit lors d'une reprise avec le même opId.
ALTER TABLE audit_events ADD COLUMN op_id TEXT;
CREATE UNIQUE INDEX audit_events_op_id_unique ON audit_events(op_id) WHERE op_id IS NOT NULL;
