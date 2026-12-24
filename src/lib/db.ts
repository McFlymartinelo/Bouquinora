import { type DBSchema, type IDBPDatabase, type IDBPTransaction, openDB } from 'idb';
import type { Book } from './book';
import type { RemoteBook } from './merge';

/** Dernière version commune au téléphone et au compte. `coverAt` : date de la couverture à ce moment-là. */
export interface SyncRecord { id: string; rev: number; base: RemoteBook | null; coverAt: number | null }
/** Compte dont les livres sont sur ce téléphone. `cursor` : dernier changement reçu. */
export interface LocalAccount { id: string; email: string; cursor: number; syncedAt: number }

export interface Schema extends DBSchema {
  books: { key: string; value: Book };
  covers: { key: string; value: Blob };
  /** changedAt : dernier changement ; backupAt : dernière sauvegarde ; reminderAt : rappel reporté jusque-là ; reminderOff : 1 si le rappel est coupé. */
  meta: { key: string; value: number };
  sync: { key: string; value: SyncRecord };
  account: { key: 'me'; value: LocalAccount };
}
type Upgrade = (db: IDBPDatabase<Schema>, tx: IDBPTransaction<Schema, ('books' | 'covers' | 'meta' | 'sync' | 'account')[], 'versionchange'>) => void | Promise<void>;

/**
 * Une étape par version, jouées dans l'ordre depuis la version du téléphone.
 * Ne jamais modifier ni retirer une étape publiée : en ajouter une à la fin.
 * Si une étape échoue, tout est annulé et les données restent comme avant.
 */
export const UPGRADES: Upgrade[] = [
  (db) => {
    db.createObjectStore('books', { keyPath: 'id' });
    db.createObjectStore('covers');
    db.createObjectStore('meta');
  },
  (db) => {
    db.createObjectStore('sync', { keyPath: 'id' });
    db.createObjectStore('account');
  },
];

export const openLibrary = (name = 'bouquinora', upgrades = UPGRADES) =>
  openDB<Schema>(name, upgrades.length, {
    async upgrade(db, from, _to, tx) {
      try {
        for (const step of upgrades.slice(from)) await step(db, tx);
      } catch (error) {
        // Sans cette annulation, une étape à moitié faite serait enregistrée.
        console.error(error);
        tx.done.catch(() => {});
        tx.abort();
      }
    },
    // Une version plus récente s'ouvre ailleurs : on lui laisse la place.
    blocking: (_current, _blocked, event) => (event.target as IDBDatabase).close(),
  });
export type Library = IDBPDatabase<Schema>;
