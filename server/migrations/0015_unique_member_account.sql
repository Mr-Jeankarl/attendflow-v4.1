-- Une fiche membre ne peut être associée qu'à un seul compte, y compris lors
-- de deux validations simultanées. Les comptes sans fiche restent autorisés.
CREATE UNIQUE INDEX IF NOT EXISTS users_member_unique
  ON users(member_id) WHERE member_id IS NOT NULL;
