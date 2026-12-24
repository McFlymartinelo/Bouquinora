export const SHELVES = ['en-cours', 'a-lire', 'lus'] as const;
export type Shelf = (typeof SHELVES)[number];
export type Format = 'papier' | 'liseuse';

/** Informations sur un livre, telles qu'elles arrivent des catalogues ou d'un formulaire. */
export interface BookInfo {
  /** Toujours à 13 chiffres. */
  isbn: string | null;
  title: string;
  authors: string[];
  summary: string;
  pages: number | null;
  genres: string[];
}

/** `to` : la personne qui a le livre ; `since` : AAAA-MM-JJ. */
export interface Loan { to: string; since: string }

export interface Book extends BookInfo {
  id: string;
  shelf: Shelf;
  format: Format;
  /** AAAA-MM-JJ */
  finishedOn: string | null;
  /** De 1 à 5. */
  rating: number | null;
  comment: string;
  /** null : rendu. Absent : jamais prêté, ou fiche écrite par une version qui ne connaît pas les prêts. */
  lent?: Loan | null;
  /** Date de la couverture enregistrée, ou null sans couverture. L'image est rangée à part. */
  coverAt: number | null;
  /** Fiche venue des catalogues : leur nom et la date sont affichés, comme le demande leur licence. */
  fromCatalogue: boolean;
  addedAt: number;
  updatedAt: number;
}

export const SHELF_LABEL: Record<Shelf, string> = { 'en-cours': 'En cours', 'a-lire': 'À lire', lus: 'Lus' };
export const STATUS_LABEL: Record<Shelf, string> = { 'en-cours': 'En cours', 'a-lire': 'À lire', lus: 'Lu' };

export const newBook = (info: BookInfo, shelf: Shelf, fromCatalogue = false, now = Date.now()): Book => ({
  ...info, id: crypto.randomUUID(), shelf, format: 'papier', finishedOn: null, rating: null, comment: '',
  coverAt: null, fromCatalogue, addedAt: now, updatedAt: now,
});

export const splitList = (text: string) => text.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
export const plural = (n: number, word: string) => `${n}\u00a0${word}${n > 1 ? 's' : ''}`;

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export const formatDay = (day: string) => longDate.format(new Date(`${day}T12:00:00`));
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
/** L'année n'est écrite que si elle est demandée ou différente de l'année en cours. */
export const formatShort = (day: string, year = false) =>
  shortDate.format(new Date(`${day}T12:00:00`)) + (year || !day.startsWith(today().slice(0, 4)) ? ` ${day.slice(0, 4)}` : '');
export const formatTime = (time: number) => longDate.format(new Date(time));
