-- Un chef de pupitre ne reçoit pas le droit de gestion des séances : la création
-- et la suppression restent réservées aux responsables/bureau/maître de chœur.
-- Son droit de pointage, distinct, est défini par 0014_section_scoped_attendance.
DELETE FROM role_permissions WHERE role_id = 'chef' AND permission = 'sessions.edit';
