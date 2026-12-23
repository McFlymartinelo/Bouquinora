import { DatabaseSync } from 'node:sqlite';

/**
 * Une étape par version, jouées dans l'ordre. Ne jamais modifier une étape publiée : en ajouter une à la fin.
 * Chaque étape est écrite en entier ou pas du tout.
 */
const MIGRATIONS = [`
  CREATE TABLE users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created_at INTEGER NOT NULL,
    -- Compteur de changements du compte : chaque fiche porte le numéro de sa dernière version.
    rev INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE sessions (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX sessions_user ON sessions (user_id);
  CREATE TABLE resets (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires_at INTEGER NOT NULL
  ) STRICT;
  -- data est vide pour un livre supprimé : les autres appareils doivent l'apprendre.
  CREATE TABLE books (
    user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT, cover TEXT,
    PRIMARY KEY (user_id, id)
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX books_rev ON books (user_id, rev);
  CREATE TABLE covers (
    user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, hash TEXT NOT NULL, type TEXT NOT NULL, bytes BLOB NOT NULL, created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, hash)
  ) STRICT;
`];

export function openDatabase(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = FULL;');
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (version > MIGRATIONS.length) throw new Error('Cette base vient d’une version plus récente de Bouquinora.');
  for (let i = version; i < MIGRATIONS.length; i++)
    transaction(db, () => db.exec(`${MIGRATIONS[i]}; PRAGMA user_version = ${i + 1};`));
  return db;
}

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
