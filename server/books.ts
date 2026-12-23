import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './db.ts';
import { HttpError } from './http.ts';

export const PAGE = 200;
export const LIMITS = { changes: 50, book: 200_000, rows: 20_000, cover: 1_500_000, coverBytes: 400_000_000 };
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export interface Item { id: string; rev: number; book: Record<string, unknown> | null }

export function createBooks(db: DatabaseSync, limits = LIMITS) {
  const head = (user: string) => (db.prepare('SELECT rev FROM users WHERE id = ?').get(user) as { rev: number }).rev;
  const hasCover = (user: string, hash: string) => Boolean(db.prepare('SELECT 1 FROM covers WHERE user_id = ? AND hash = ?').get(user, hash));

  return {
    /** Fiches changées depuis `since`, de la plus ancienne à la plus récente. */
    since(user: string, since: number): Item[] {
      return (db.prepare('SELECT id, rev, data FROM books WHERE user_id = ? AND rev > ? ORDER BY rev LIMIT ?').all(user, since, PAGE) as { id: string; rev: number; data: string | null }[])
        .map(({ id, rev, data }) => ({ id, rev, book: data ? JSON.parse(data) as Record<string, unknown> : null }));
    },
    head,
    /**
     * N'enregistre une fiche que si l'appareil en connaissait la dernière version.
     * Sinon rien n'est écrasé : l'appareil relit d'abord ce qui a changé.
     */
    save(user: string, input: unknown): { saved: { id: string; rev: number }[]; conflicts: string[]; missing: string[] } {
      if (!Array.isArray(input) || input.length > limits.changes) throw new HttpError(400, 'bad_request');
      const changes = input.map((raw: unknown) => {
        const { id, rev, book } = (raw ?? {}) as Partial<Item>;
        const data = book ? JSON.stringify(book) : null;
        const cover = book?.cover ?? null;
        if (typeof id !== 'string' || !id || id.length > 100 || !Number.isInteger(rev) || (book !== null && (typeof book !== 'object' || typeof book.title !== 'string'))
          || (cover !== null && (typeof cover !== 'string' || !/^[0-9a-f]{64}$/.test(cover)))) throw new HttpError(400, 'bad_request');
        if (data && data.length > limits.book) throw new HttpError(413, 'too_large');
        return { id, rev: rev!, data, cover };
      });
      return transaction(db, () => {
        const result = { saved: [] as { id: string; rev: number }[], conflicts: [] as string[], missing: [] as string[] };
        let rows = (db.prepare('SELECT count(*) AS n FROM books WHERE user_id = ?').get(user) as { n: number }).n;
        for (const { id, rev, data, cover } of changes) {
          const current = db.prepare('SELECT rev FROM books WHERE user_id = ? AND id = ?').get(user, id) as { rev: number } | undefined;
          if ((current?.rev ?? 0) !== rev) {
            result.conflicts.push(id);
            continue;
          }
          if (cover && !hasCover(user, cover)) {
            result.missing.push(id);
            continue;
          }
          if (!current && ++rows > limits.rows) throw new HttpError(507, 'full');
          const next = (db.prepare('UPDATE users SET rev = rev + 1 WHERE id = ? RETURNING rev').get(user) as { rev: number }).rev;
          db.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET rev = excluded.rev, data = excluded.data, cover = excluded.cover')
            .run(user, id, next, data, cover);
          result.saved.push({ id, rev: next });
        }
        return result;
      });
    },
    hasCover,
    saveCover(user: string, hash: string, type: string, bytes: Buffer) {
      if (!TYPES.includes(type) || createHash('sha256').update(bytes).digest('hex') !== hash) throw new HttpError(400, 'bad_request');
      if (hasCover(user, hash)) return;
      // Images remplacées ou jamais rattachées : un jour de marge pour un envoi en cours.
      db.prepare('DELETE FROM covers WHERE user_id = ? AND created_at < ? AND hash NOT IN (SELECT cover FROM books WHERE user_id = ? AND cover IS NOT NULL)')
        .run(user, Date.now() - 86_400_000, user);
      const { used } = db.prepare('SELECT coalesce(sum(length(bytes)), 0) AS used FROM covers WHERE user_id = ?').get(user) as { used: number };
      if (used + bytes.length > limits.coverBytes) throw new HttpError(507, 'full');
      db.prepare('INSERT INTO covers VALUES (?, ?, ?, ?, ?)').run(user, hash, type, bytes, Date.now());
    },
    cover: (user: string, hash: string) =>
      db.prepare('SELECT type, bytes FROM covers WHERE user_id = ? AND hash = ?').get(user, hash) as { type: string; bytes: Uint8Array } | undefined,
  };
}
