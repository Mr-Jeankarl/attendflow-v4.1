-- MyChord — schéma initial D1 (SQLite).
-- Conventions :
--  * identifiants TEXT (UUID générés par le client ou le serveur, stables hors ligne) ;
--  * chaque table synchronisée porte `version` (compteur global croissant, voir sync_seq)
--    et `deleted_at` (tombstone : on ne supprime jamais une ligne synchronisée) ;
--  * dates en texte ISO 8601 UTC.

PRAGMA foreign_keys = ON;

-- Compteur global de versions : chaque écriture synchronisée prend le suivant.
CREATE TABLE sync_seq (id INTEGER PRIMARY KEY CHECK (id = 1), value INTEGER NOT NULL);
INSERT INTO sync_seq (id, value) VALUES (1, 0);

CREATE TABLE sections (
  id TEXT PRIMARY KEY,               -- 'bobo', 'ouaga'
  name TEXT NOT NULL
);
INSERT INTO sections (id, name) VALUES ('bobo', 'Bobo-Dioulasso'), ('ouaga', 'Ouagadougou');

CREATE TABLE pupitres (
  id TEXT PRIMARY KEY,               -- 'soprano', 'alto', ...
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
INSERT INTO pupitres (id, name, sort) VALUES
  ('soprano', 'Soprano', 1), ('alto', 'Alto', 2), ('tenor', 'Ténor', 3), ('basse', 'Basse', 4),
  ('instrumentistes', 'Instrumentistes', 5), ('maitre', 'Maître de chœur', 6);

-- Rôles et droits : la matrice est en base pour pouvoir être ajustée sans redéployer.
CREATE TABLE roles (
  id TEXT PRIMARY KEY,               -- 'resp', 'bureau', 'maitre', 'chef', 'membre'
  name TEXT NOT NULL,
  rank INTEGER NOT NULL              -- plus grand = plus de pouvoir (pour attribuer des rôles)
);
INSERT INTO roles (id, name, rank) VALUES
  ('resp', 'Responsable', 50), ('bureau', 'Bureau', 40), ('maitre', 'Maître de chœur', 30),
  ('chef', 'Chef de pupitre', 20), ('membre', 'Membre', 10);

CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id),
  permission TEXT NOT NULL,
  PRIMARY KEY (role_id, permission)
);

-- Comptes de connexion (distincts des fiches membres : un compte peut ne pas encore être relié).
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT,                -- PBKDF2-SHA256, format 'pbkdf2$iter$sel$hash'
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected', 'disabled')),
  requested_pupitre TEXT REFERENCES pupitres(id),
  requested_section TEXT REFERENCES sections(id),
  member_id TEXT REFERENCES members(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users(id),
  role_id TEXT NOT NULL REFERENCES roles(id),
  section_id TEXT REFERENCES sections(id),   -- NULL = tout le chœur
  pupitre_id TEXT REFERENCES pupitres(id),   -- pour 'chef' : le pupitre concerné
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,       -- SHA-256 du jeton ; le jeton en clair n'est jamais stocké
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT
);
CREATE INDEX auth_sessions_user ON auth_sessions(user_id);

-- ===== Données synchronisées =====

CREATE TABLE members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pupitre_id TEXT REFERENCES pupitres(id),
  section_id TEXT REFERENCES sections(id),
  role_label TEXT,                   -- rôle au bureau, affiché dans la liste (trésorier…)
  phone TEXT,
  email TEXT,
  birthday TEXT,                     -- 'JJ/MM'
  address TEXT,                      -- quartier
  joined_at TEXT,                    -- date d'intégration
  active INTEGER NOT NULL DEFAULT 1, -- inactif : exclu du pointage courant, historique conservé
  photo_key TEXT,                    -- clé R2
  notes TEXT,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT
);
CREATE INDEX members_version ON members(version);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  activity TEXT NOT NULL,
  date TEXT NOT NULL,                -- 'AAAA-MM-JJ'
  start_time TEXT NOT NULL,          -- 'HH:MM'
  end_time TEXT,
  location TEXT NOT NULL,
  section_id TEXT REFERENCES sections(id),  -- NULL = séance commune
  observation TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT
);
CREATE INDEX sessions_version ON sessions(version);
CREATE INDEX sessions_date ON sessions(date);

-- Un enregistrement par (séance, membre) : les conflits se règlent membre par membre.
CREATE TABLE attendance (
  session_id TEXT NOT NULL REFERENCES sessions(id),
  member_id TEXT NOT NULL REFERENCES members(id),
  status TEXT CHECK (status IN ('present', 'justified', 'unjustified')),  -- NULL = effacé
  punctuality TEXT CHECK (punctuality IN ('on_time', 'late')),
  comment TEXT,
  client_updated_at TEXT NOT NULL,   -- horodatage informatif de la saisie ; ne départage jamais les conflits
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  PRIMARY KEY (session_id, member_id)
);
CREATE INDEX attendance_version ON attendance(version);

CREATE TABLE songs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT,
  composer TEXT,
  musical_key TEXT,
  pdf_key TEXT,                      -- clés R2
  audio_key TEXT,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT
);
CREATE INDEX songs_version ON songs(version);

CREATE TABLE song_tracks (
  song_id TEXT NOT NULL REFERENCES songs(id),
  voice TEXT NOT NULL,               -- 'Soprano', 'Alto', ... ou groupe personnalisé
  audio_key TEXT NOT NULL,
  PRIMARY KEY (song_id, voice)
);

CREATE TABLE information_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('annonces', 'organisation', 'documents', 'vie')),
  title TEXT NOT NULL,
  body TEXT,
  file_key TEXT,
  published_at TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT
);
CREATE INDEX information_version ON information_items(version);

-- Opérations déjà appliquées : rend le push idempotent (un renvoi après coupure ne double rien).
CREATE TABLE applied_ops (
  user_id TEXT NOT NULL,
  op_id TEXT NOT NULL,               -- généré par l'appareil ; unique par utilisateur
  applied_at TEXT NOT NULL,
  result TEXT NOT NULL,              -- JSON renvoyé au client
  PRIMARY KEY (user_id, op_id)
);

-- Journal restreint des changements sensibles.
CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  user_id TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT                        -- JSON : ancienne et nouvelle valeur
);
CREATE INDEX audit_entity ON audit_events(entity, entity_id);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO settings (key, value) VALUES
  ('choir_name', 'Grand Chœur Polyphonique de Bobo-Dioulasso'),
  ('conflict_policy', 'last_write_per_member');
