import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  author     TEXT NOT NULL,
  topic      TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS slides (
  id              TEXT NOT NULL,
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('title', 'content')),
  layout          TEXT CHECK (layout IN ('text-only', 'image-only', 'text-and-image')),
  title           TEXT NOT NULL,
  text            TEXT NOT NULL,
  image_url       TEXT,
  image_transform TEXT,
  position        INTEGER NOT NULL,
  PRIMARY KEY (project_id, id)
);
`;

/** Abre (y crea si hace falta) la base SQLite. Usa ':memory:' en los tests. */
export function openDb(file = ':memory:') {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON'); // SQLite lo trae desactivado por defecto
  db.exec(SCHEMA);
  const cols = db.prepare('PRAGMA table_info(slides)').all();
  if (!cols.some((c) => c.name === 'image_transform')) {
    db.exec('ALTER TABLE slides ADD COLUMN image_transform TEXT');
  }
  return db;
}
