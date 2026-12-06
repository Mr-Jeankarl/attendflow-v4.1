-- Le pointage d'un chef est limité à sa section. Les autres responsables
-- conservent la visibilité et la gestion globales du pointage.
DELETE FROM role_permissions WHERE role_id = 'chef' AND permission = 'attendance.read';
INSERT OR IGNORE INTO role_permissions (role_id, permission) VALUES
  ('chef', 'attendance.read:section'),
  ('chef', 'attendance.edit:section'),
  ('resp', 'attendance.edit'),
  ('bureau', 'attendance.edit'),
  ('maitre', 'attendance.edit');
