-- Matrice de droits par défaut (proposée dans le formulaire, ajustable ensuite).
-- Suffixe ':pupitre' = limité au pupitre de l'utilisateur.
-- Décisions du 1er décembre 2026 : qui crée une séance la pointe en entier (pas de pointage réservé à un pupitre),
-- le chef de pupitre crée donc des séances et voit les présences qu'il pointe ; seul le responsable valide les inscriptions
-- (un chef peut recevoir en plus le rôle de responsable).
-- Tout le monde voit la liste complète des membres des deux sections (nom, pupitre, section) ; aucun droit n'est
-- limité au pupitre. Le téléphone, l'email et le quartier restent réservés aux rôles cochés dans le formulaire.
INSERT INTO role_permissions (role_id, permission) VALUES
  ('resp', 'sessions.edit'), ('bureau', 'sessions.edit'), ('maitre', 'sessions.edit'), ('chef', 'sessions.edit'),
  ('resp', 'attendance.read'), ('bureau', 'attendance.read'), ('maitre', 'attendance.read'), ('chef', 'attendance.read'),
  ('resp', 'members.edit'), ('bureau', 'members.edit'),
  ('resp', 'contacts.read'), ('bureau', 'contacts.read'), ('maitre', 'contacts.read'), ('chef', 'contacts.read'),
  ('resp', 'repertoire.edit'), ('bureau', 'repertoire.edit'), ('maitre', 'repertoire.edit'),
  ('resp', 'information.publish'), ('bureau', 'information.publish'),
  ('resp', 'users.approve'),
  ('resp', 'roles.edit'),
  ('resp', 'audit.read');
