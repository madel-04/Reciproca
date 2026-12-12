-- Talent Multiverse schema.
-- Written to run unchanged on SQLite (demo) and Postgres:
--   * text primary keys (no AUTOINCREMENT / SERIAL),
--   * BOOLEAN with TRUE/FALSE defaults, REAL for scores,
--   * timestamps as ISO-8601 TEXT,
--   * JSON payloads as TEXT (switch to JSONB on Postgres if wanted).

-- People ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS person (
  id                  TEXT PRIMARY KEY,          -- R001..R200
  name                TEXT NOT NULL,             -- nombre_ficticio
  city                TEXT,
  region              TEXT,                      -- comunidad_autonoma
  area                TEXT NOT NULL,             -- one of the 15 areas
  sector              TEXT,
  role                TEXT,                      -- rol_actual
  seniority           TEXT,                      -- Junior..C-level
  years_experience    INTEGER,
  org_type            TEXT,                      -- tipo_empresa
  education           TEXT,                      -- formacion
  trajectory          TEXT,                      -- trayectoria (evidence source)
  recent_changes      TEXT,                      -- cambios_recientes (evidence source)
  employment_status   TEXT,                      -- p01 (recruiter availability tag)
  challenge           TEXT,                      -- p09 reto profesional
  goals               TEXT,                      -- p10, ';'-separated
  seeking             TEXT,                      -- p11 conexiones que buscas
  network_satisfaction INTEGER,                  -- p14, 1-5
  can_help            TEXT,                      -- p22, ';'-separated
  mentoring_topic     TEXT,                      -- p22b (evidence source)
  hiring              TEXT,                      -- p23
  reply_trigger       TEXT,                      -- p25 que te hace contestar
  language            TEXT,                      -- es | en | ca
  is_recruiter        BOOLEAN NOT NULL DEFAULT FALSE,
  opt_in              BOOLEAN NOT NULL DEFAULT FALSE, -- only opted-in people are searchable
  survey_json         TEXT NOT NULL,             -- full original survey row
  imported_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_person_area ON person(area);
CREATE INDEX IF NOT EXISTS idx_person_opt_in ON person(opt_in);

CREATE TABLE IF NOT EXISTS company (
  id          TEXT PRIMARY KEY,                  -- E001..
  name        TEXT NOT NULL,
  description TEXT,
  area        TEXT,
  size        TEXT,
  city        TEXT,
  type        TEXT                               -- Privada | Pública | Tercer sector
);

CREATE TABLE IF NOT EXISTS job (
  id           TEXT PRIMARY KEY,                 -- <person_id>-<orden>
  person_id    TEXT NOT NULL REFERENCES person(id),
  seq          INTEGER NOT NULL,                 -- orden (1 = first)
  company_id   TEXT REFERENCES company(id),      -- NULL when self-employed
  company_name TEXT,
  description  TEXT,                             -- evidence source
  area         TEXT,
  city         TEXT,
  title        TEXT,                             -- puesto (evidence source)
  start_ym     TEXT,                             -- YYYY-MM
  end_ym       TEXT,                             -- YYYY-MM, NULL if current
  is_current   BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_job_person ON job(person_id);

-- Undirected: stored once, queried in both directions.
CREATE TABLE IF NOT EXISTS relation (
  id            TEXT PRIMARY KEY,                -- <persona_a>-<persona_b>
  person_a      TEXT NOT NULL REFERENCES person(id),
  person_b      TEXT NOT NULL REFERENCES person(id),
  type          TEXT,                            -- tipo_relacion
  context       TEXT,
  since_year    INTEGER,
  last_contact  TEXT,
  closeness     TEXT,                            -- Débil | Media | Fuerte
  trust         TEXT CHECK (trust IN ('Sí', 'Quizá', 'No')) -- confianza_para_pedir_ayuda
);
CREATE INDEX IF NOT EXISTS idx_relation_a ON relation(person_a);
CREATE INDEX IF NOT EXISTS idx_relation_b ON relation(person_b);

-- Capability taxonomy (seeded from config/capabilities.yaml) ------------------

CREATE TABLE IF NOT EXISTS capability (
  id          TEXT PRIMARY KEY,                  -- e.g. user_retention
  name        TEXT NOT NULL,                     -- Spanish label for the UI
  definition  TEXT NOT NULL,
  keywords    TEXT                               -- JSON array, used by the keyword baseline
);

-- Mapping hypothesis: capability -> area. prior_weight comes from the YAML seed;
-- evidence_count is recomputed from verified person_capability rows.
CREATE TABLE IF NOT EXISTS capability_industry (
  capability_id  TEXT NOT NULL REFERENCES capability(id),
  area           TEXT NOT NULL,
  prior_weight   REAL NOT NULL DEFAULT 0 CHECK (prior_weight >= 0 AND prior_weight <= 1),
  evidence_count INTEGER NOT NULL DEFAULT 0,
  is_seed        BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE when listed in the YAML
  PRIMARY KEY (capability_id, area)
);

-- Evidence index: one row per verified claim. Unverified claims are never stored here.
CREATE TABLE IF NOT EXISTS person_capability (
  id             TEXT PRIMARY KEY,
  person_id      TEXT NOT NULL REFERENCES person(id),
  capability_id  TEXT NOT NULL REFERENCES capability(id),
  evidence_quote TEXT NOT NULL,                  -- verbatim substring of source_field
  source_field   TEXT NOT NULL,                  -- trajectory | recent_changes | mentoring_topic | role | sector | job:<id>:title | job:<id>:description
  strength       TEXT NOT NULL CHECK (strength IN ('strong', 'medium', 'weak')),
  verified       BOOLEAN NOT NULL DEFAULT FALSE,
  model          TEXT,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pc_person ON person_capability(person_id);
CREATE INDEX IF NOT EXISTS idx_pc_capability ON person_capability(capability_id);

-- Bookkeeping for the resumable evidence-index build (milestone 2).
CREATE TABLE IF NOT EXISTS evidence_run (
  person_id       TEXT PRIMARY KEY REFERENCES person(id),
  status          TEXT NOT NULL CHECK (status IN ('done', 'failed')),
  claims_total    INTEGER NOT NULL DEFAULT 0,
  claims_verified INTEGER NOT NULL DEFAULT 0,
  rejections_json TEXT,                          -- [{capability_id, quote, reason}]
  model           TEXT,
  processed_at    TEXT NOT NULL
);

-- Activity ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS search (
  id                 TEXT PRIMARY KEY,
  mode               TEXT NOT NULL CHECK (mode IN ('recruiter', 'event')),
  searcher_id        TEXT REFERENCES person(id), -- NULL for an external recruiter
  request            TEXT NOT NULL,
  filters_json       TEXT,                       -- seniority, location
  decomposition_json TEXT,                       -- stage 1 output
  results_json       TEXT,                       -- stages 2-4 output
  offline            BOOLEAN NOT NULL DEFAULT FALSE, -- served from demo cache
  created_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intro (
  id             TEXT PRIMARY KEY,
  search_id      TEXT REFERENCES search(id),
  from_person_id TEXT REFERENCES person(id),
  to_person_id   TEXT NOT NULL REFERENCES person(id),
  via_person_id  TEXT REFERENCES person(id),     -- the single intermediary, if any
  path_json      TEXT,
  message        TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('drafted', 'sent', 'accepted', 'declined', 'contacts_shared')),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intro_search ON intro(search_id);
