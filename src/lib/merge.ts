import type { Book } from './book';

/** Une fiche telle que le serveur la garde : la couverture y est désignée par l'empreinte de l'image. */
export type RemoteBook = Omit<Book, 'coverAt'> & { cover: string | null };

export const FIELDS = ['isbn', 'title', 'authors', 'summary', 'pages', 'genres', 'shelf', 'format', 'finishedOn', 'rating', 'comment', 'lent', 'fromCatalogue', 'addedAt'] as const;
type Fields = Pick<Book, (typeof FIELDS)[number] | 'updatedAt'>;

/** Un champ absent vaut un champ vide : les anciennes fiches n'ont pas tous les champs. */
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const sameFields = (a: Fields, b: Fields) => FIELDS.every((key) => same(a[key], b[key]));
const isEmpty = (value: unknown) => value === null || value === '' || (Array.isArray(value) && !value.length);

/**
 * Réunit deux versions d'une fiche. `base` est la dernière version commune : seul ce qui a changé depuis compte.
 * Si le même champ a changé des deux côtés, le plus récent gagne, sauf le commentaire où les deux textes sont gardés.
 */
export function mergeFields<T extends Fields>(base: Fields | null, local: T, remote: Fields): T {
  const result = { ...local, updatedAt: Math.max(local.updatedAt, remote.updatedAt) };
  const set = (key: (typeof FIELDS)[number], value: unknown) => Object.assign(result, { [key]: value });
  for (const key of FIELDS) {
    // Fiche envoyée par une version qui ne connaît pas les prêts : elle ne dit pas que le livre est rendu.
    if (key === 'lent' && remote.lent === undefined) continue;
    if (same(local[key], remote[key]) || (base && same(remote[key], base[key]))) continue;
    if (base && same(local[key], base[key])) set(key, remote[key]);
    else if (key === 'addedAt') set(key, Math.min(local[key], remote[key]));
    else if (!base && isEmpty(remote[key])) continue;
    else if (!base && isEmpty(local[key])) set(key, remote[key]);
    else if (key === 'comment') set(key, bothTexts(remote[key], local[key]));
    else if (remote.updatedAt > local.updatedAt) set(key, remote[key]);
  }
  return result;
}
const bothTexts = (a: string, b: string) => (a.includes(b) ? a : b.includes(a) ? b : `${a}\n\n${b}`);
