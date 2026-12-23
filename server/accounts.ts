import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './db.ts';

export const MIN_PASSWORD = 10;
export const SESSION_DAYS = 180;
const DAY = 86_400_000;
const RESET_TIME = 3_600_000;
const SCRYPT = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export interface Account { id: string; email: string }

const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) =>
  scrypt(password.normalize('NFKC'), salt, 32, SCRYPT, (error, key) => (error ? reject(error) : resolve(key))));
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64url')}$${(await derive(password, salt)).toString('base64url')}`;
}
async function matches(password: string, stored: string) {
  const [, salt, key] = stored.split('$');
  return timingSafeEqual(await derive(password, Buffer.from(salt!, 'base64url')), Buffer.from(key!, 'base64url'));
}
/** Seule l'empreinte des jetons est gardée : une copie de la base ne permet pas de se connecter. */
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export function createAccounts(db: DatabaseSync) {
  // Comparé quand l'adresse est inconnue : la réponse prend le même temps.
  const decoy = hashPassword(randomBytes(16).toString('hex'));
  const find = (email: string) => db.prepare('SELECT id, email, password FROM users WHERE email = ?').get(email) as (Account & { password: string }) | undefined;

  function openSession(userId: string) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), userId, Date.now() + SESSION_DAYS * DAY);
    return token;
  }

  return {
    count: () => (db.prepare('SELECT count(*) AS n FROM users').get() as { n: number }).n,
    exists: (email: string) => Boolean(find(email)),
    async signUp(email: string, password: string): Promise<Account | null> {
      const account = { id: randomUUID(), email };
      const { changes } = db.prepare('INSERT INTO users (id, email, password, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
        .run(account.id, email, await hashPassword(password), Date.now());
      return changes ? account : null;
    },
    async check(email: string, password: string): Promise<Account | null> {
      const user = find(email);
      const ok = await matches(password, user?.password ?? (await decoy));
      return user && ok ? { id: user.id, email: user.email } : null;
    },
    openSession,
    /** Prolonge la session au passage : un téléphone utilisé reste connecté. */
    fromSession(token: string): Account | null {
      const found = db.prepare('SELECT u.id, u.email, s.expires_at AS until FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?')
        .get(digest(token), Date.now()) as (Account & { until: number }) | undefined;
      if (!found) return null;
      const until = Date.now() + SESSION_DAYS * DAY;
      if (until - found.until > DAY) db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(until, digest(token));
      return { id: found.id, email: found.email };
    },
    closeSession: (token: string) => void db.prepare('DELETE FROM sessions WHERE token = ?').run(digest(token)),
    /** Ferme toutes les sessions : un appareil perdu n'a plus accès au compte. */
    async setPassword(userId: string, password: string) {
      const hash = await hashPassword(password);
      transaction(db, () => {
        db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, userId);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM resets WHERE user_id = ?').run(userId);
      });
    },
    createReset(email: string): string | null {
      const user = find(email);
      if (!user) return null;
      const token = randomBytes(32).toString('base64url');
      db.prepare('DELETE FROM resets WHERE user_id = ? OR expires_at <= ?').run(user.id, Date.now());
      db.prepare('INSERT INTO resets VALUES (?, ?, ?)').run(digest(token), user.id, Date.now() + RESET_TIME);
      return token;
    },
    /** Le lien ne sert qu'une fois : il est effacé avant de changer le mot de passe. */
    useReset(token: string): Account | null {
      const found = db.prepare('DELETE FROM resets WHERE token = ? AND expires_at > ? RETURNING user_id AS id').get(digest(token), Date.now()) as { id: string } | undefined;
      return found ? db.prepare('SELECT id, email FROM users WHERE id = ?').get(found.id) as unknown as Account : null;
    },
    remove: (userId: string) => void db.prepare('DELETE FROM users WHERE id = ?').run(userId),
  };
}
export type Accounts = ReturnType<typeof createAccounts>;
