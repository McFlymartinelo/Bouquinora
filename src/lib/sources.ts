import type { BookInfo } from './book';
import { parseIsbn, toIsbn10 } from './isbn';
import { fold, sameWork } from './search';

/** Livre proposé par un catalogue. `covers` : adresses à essayer, de la meilleure à la moins bonne. */
export interface Candidate extends BookInfo {
  year: string;
  thumb: string | null;
  covers: string[];
}
/** Aucun catalogue n'a répondu : on ne peut pas dire que le livre n'existe pas. */
export class NetworkError extends Error {}

const TIMEOUT = 9000;
const PATIENCE = 2500;
const get = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};

// --- Bibliothèque nationale de France : https://api.bnf.fr/fr/api-sru-catalogue-general

const bnfCover = (query: string) => `https://openapi.bnf.fr/couverture/image/image/recupererImage?${query}&couverture=1`;
const LARGE = '&taille=originale&largeur=500&hauteur=750';

async function askBnf(query: string, max: number): Promise<Candidate[]> {
  const url = 'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange'
    + `&maximumRecords=${max}&query=${encodeURIComponent(query)}`;
  return parseBnf(await (await get(url)).text());
}

const GENRE_FORM: [RegExp, string][] = [
  [/bandes? dessin|manga/i, 'Bande dessinée'], [/policier/i, 'Policier'], [/science-fiction/i, 'Science-fiction'], [/fantas/i, 'Fantastique'],
  [/th[ée][âa]tre/i, 'Théâtre'], [/po[ée]si/i, 'Poésie'], [/nouvelles/i, 'Nouvelles'], [/biographi/i, 'Biographie'], [/roman/i, 'Roman'],
];
/** Classement de la Bibliographie nationale française, zone 686. */
const GENRE_CLASS: [RegExp, string][] = [
  [/^801/, 'Poésie'], [/^802/, 'Théâtre'], [/^803/, 'Roman'], [/^805/, 'Bande dessinée'], [/^809/, 'Jeunesse'],
  [/^64/, 'Cuisine'], [/^92/, 'Biographie'], [/^9/, 'Histoire'],
];
// Auteur, scénariste, dessinateur, illustrateur ; pas les traducteurs ni les préfaciers.
const AUTHOR_ROLES = new Set(['070', '690', '440', '']);

export function parseBnf(xml: string): Candidate[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const all = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS('*', name)];
  if (all(doc, 'parsererror').length || all(doc, 'diagnostic').length) throw new Error('Réponse BnF illisible');
  return all(doc, 'record').filter((record) => record.namespaceURI?.includes('marcxchange')).flatMap((record) => {
    const fields = all(record, 'datafield');
    const zone = (tag: string) => fields.filter((field) => field.getAttribute('tag') === tag);
    const values = (field: Element | undefined, code: string) =>
      field ? [...field.children].filter((s) => s.getAttribute('code') === code).map((s) => clean(s.textContent ?? '')) : [];
    const first = (tag: string, code: string) => values(zone(tag)[0], code)[0] ?? '';

    const languages = values(zone('101')[0], 'a');
    if (languages.length && !languages.includes('fre')) return [];
    const base = first('200', 'a').replace(/^\[(.*)\]$/, '$1');
    if (!base) return [];
    const part = [first('200', 'h'), first('200', 'i')].filter(Boolean).join(' : ');

    const names = (tag: string) => zone(tag)
      .filter((field) => (tag === '700' || tag === '701' ? AUTHOR_ROLES.has(values(field, '4')[0] ?? '') : values(field, '4').includes('070')))
      .map((field) => [values(field, 'b')[0], values(field, 'a')[0]].filter(Boolean).join(' '));
    const isbn = [...zone('010'), ...zone('073')].flatMap((field) => values(field, 'a')).map(parseIsbn).find((code) => code) ?? null;
    const pages = Number(first('215', 'a').match(/(\d+)\s*(?:p\b|pages)/)?.[1]) || null;
    const forms = zone('608').flatMap((field) => values(field, 'a')).join(' ');
    const genre = GENRE_FORM.find(([test]) => test.test(forms))?.[1]
      ?? GENRE_CLASS.find(([test]) => test.test(first('686', 'a')))?.[1];
    const ark = record.getAttribute('id');
    const covers = [isbn && `EAN=${isbn}`, ark && `idArk=${ark}`].filter((q) => q) as string[];
    return [{
      isbn, title: part ? `${base}, ${part}` : base, authors: [...new Set(['700', '701', '702'].flatMap(names))].slice(0, 4),
      summary: zone('330').flatMap((field) => values(field, 'a')).join('\n\n').replace(/^["«]\s*|\s*["»]$/g, ''),
      pages, genres: genre ? [genre] : [],
      year: (first('214', 'd') || first('210', 'd')).match(/\d{4}/)?.[0] ?? '',
      thumb: covers[0] ? bnfCover(covers[0]) : null, covers: covers.map((q) => bnfCover(q) + LARGE),
    }];
  });
}
/** Retire les marques invisibles de classement et les espaces en trop. */
const clean = (text: string) => text.replace(/[\u0080-\u009f]/g, '').replace(/\s+/g, ' ').trim();

// --- Open Library : https://openlibrary.org/developers/api (une requête par seconde)

const olCover = (path: string, size: 'M' | 'L') => `https://covers.openlibrary.org/b/${path}-${size}.jpg?default=false`;
const OL_GENRES: [RegExp, string][] = [
  [/comic|graphic novel|bande dessin/i, 'Bande dessinée'], [/biograph/i, 'Biographie'], [/poetry|poésie/i, 'Poésie'], [/^cook/i, 'Cuisine'],
];
/** Les sujets mélangent toutes les éditions et adaptations : dans le doute, pas de genre plutôt qu'un genre faux. */
function olGenre(subjects: string[] = []): string | undefined {
  const genres = new Set(subjects.flatMap((s) => OL_GENRES.find(([test]) => test.test(s))?.[1] ?? []));
  if (OL_GENRES[0]![0].test(subjects[0] ?? '')) return 'Bande dessinée';
  if (subjects.some((s) => /^(fiction|roman)\b/i.test(s))) return 'Roman';
  return genres.size === 1 ? [...genres][0] : undefined;
}

interface OlDoc {
  title?: string; author_name?: string[]; cover_i?: number; number_of_pages_median?: number; subject?: string[]; first_publish_year?: number;
  editions?: { docs?: { title?: string; cover_i?: number; isbn?: string[]; language?: string[] }[] };
}
export function parseOpenLibrary(data: { docs?: OlDoc[] }, asked: string | null): Candidate[] {
  return (data.docs ?? []).flatMap((doc) => {
    const edition = doc.editions?.docs?.[0];
    const title = edition?.title ?? doc.title;
    if (!title) return [];
    const isbn = asked ?? edition?.isbn?.map(parseIsbn).find((code) => code) ?? null;
    const id = edition?.cover_i ?? doc.cover_i;
    const genre = olGenre(doc.subject);
    return [{
      isbn, title: clean(title), authors: (doc.author_name ?? []).map(clean).filter((name) => /\p{Script=Latin}/u.test(name)).slice(0, 4),
      // Résumés presque toujours en anglais : non repris.
      summary: '', pages: doc.number_of_pages_median ?? null, genres: genre ? [genre] : [],
      year: String(doc.first_publish_year ?? ''),
      thumb: id ? olCover(`id/${id}`, 'M') : null,
      covers: [...(id ? [olCover(`id/${id}`, 'L')] : []), ...(isbn ? [olCover(`isbn/${isbn}`, 'L')] : [])],
    }];
  });
}
const OL_FIELDS = 'title,author_name,cover_i,number_of_pages_median,subject,first_publish_year,editions,editions.title,editions.cover_i,editions.isbn,editions.language';
const askOpenLibrary = async (params: string, isbn: string | null) =>
  parseOpenLibrary(await (await get(`https://openlibrary.org/search.json?${params}&lang=fr&fields=${OL_FIELDS}`)).json(), isbn);

// --- Les deux ensemble

/** Garde les informations de `a` et comble ses manques avec `b`. */
export const merge = (a: Candidate, b: Candidate): Candidate => ({
  isbn: a.isbn ?? b.isbn, title: a.title, authors: a.authors.length ? a.authors : b.authors, summary: a.summary || b.summary,
  pages: a.pages ?? b.pages, genres: a.genres.length ? a.genres : b.genres, year: a.year || b.year,
  thumb: a.thumb ?? b.thumb, covers: [...new Set([...a.covers, ...b.covers])],
});

async function both(bnf: Promise<Candidate[]>, ol: Promise<Candidate[]>) {
  const result: Record<'bnf' | 'ol', Candidate[]> = { bnf: [], ol: [] };
  let failed = false;
  const follow = (name: 'bnf' | 'ol', answer: Promise<Candidate[]>) => answer.then((items) => {
    result[name] = items;
  }, (error) => {
    console.warn(error);
    failed = true;
  });
  const all = [follow('bnf', bnf), follow('ol', ol)];
  await Promise.race(all);
  // Dès qu'un catalogue a trouvé, l'autre n'a plus que quelques secondes pour compléter.
  if (result.bnf.length || result.ol.length) await Promise.race([Promise.all(all), new Promise((resolve) => setTimeout(resolve, PATIENCE))]);
  else await Promise.all(all);
  // Un catalogue en panne et l'autre vide : on ne peut pas conclure « introuvable ».
  if (!result.bnf.length && !result.ol.length && failed) throw new NetworkError();
  return { ...result };
}

export async function findByIsbn(isbn: string): Promise<Candidate | null> {
  if (!navigator.onLine) throw new NetworkError();
  const old = toIsbn10(isbn);
  const { bnf, ol } = await both(
    // Les notices anciennes ne répondent qu'à l'ISBN à 10 caractères.
    askBnf(`bib.isbn all "${isbn}"${old ? ` or bib.isbn all "${old}"` : ''}`, 3), askOpenLibrary(`isbn=${isbn}&limit=1`, isbn));
  const found = [...bnf.sort((a, b) => Number(!!b.summary) - Number(!!a.summary)), ...ol];
  return found.length ? { ...found.reduce(merge), isbn } : null;
}

export async function findByText(text: string): Promise<Candidate[]> {
  if (!navigator.onLine) throw new NetworkError();
  const words = fold(text).split(' ').filter((word) => word.length > 1).slice(0, 8);
  if (!words.length) return [];
  const query = words.map((word) => `(bib.title all "${word}" or bib.author all "${word}")`).join(' and ');
  const { bnf, ol } = await both(askBnf(`${query} and bib.doctype any "a"`, 40), askOpenLibrary(`q=${encodeURIComponent(`${words.join(' ')} language:fre`)}&limit=15`, null));
  return rank(text, bnf, ol);
}

/** Une ligne par œuvre, les livres dont le titre correspond le mieux d'abord. */
export function rank(text: string, bnf: Candidate[], ol: Candidate[]): Candidate[] {
  const works: { item: Candidate; score: number }[] = [];
  const query = fold(text);
  const words = query.split(' ');
  const score = (item: Candidate, position: number, known: boolean) => {
    const title = fold(item.title);
    const all = `${title} ${fold(item.authors.join(' '))}`;
    const hits = words.filter((word) => all.includes(word)).length / words.length;
    // « L'Étranger » de Camus passe avant une étude dont le titre cite les deux.
    const own = title.split(' ').filter((word) => word.length > 2);
    const focus = own.filter((word) => query.includes(word)).length / (own.length || 1);
    const byAuthor = item.authors.some((name) => fold(name).split(' ').some((word) => word.length > 2 && words.includes(word)));
    return hits * 10 + focus * 4 + (byAuthor ? 4 : 0) + (title === query ? 6 : title.startsWith(query) ? 2 : 0) + (item.isbn ? 2 : 0) + (item.summary ? 2 : 0)
      + (item.authors.length ? 1 : 0) + (known ? 3 : 0) - position / 10;
  };
  const add = (items: Candidate[], known: boolean) => items.forEach((item, position) => {
    const twin = works.find((work) => sameWork(work.item, item));
    const points = score(item, position, known);
    if (!twin) works.push({ item, score: points });
    else {
      // L'édition la plus complète porte la ligne ; les autres comblent ses manques.
      twin.item = Number(!!item.isbn) + Number(!!item.summary) > Number(!!twin.item.isbn) + Number(!!twin.item.summary)
        ? merge(item, twin.item) : merge(twin.item, item);
      twin.score = Math.max(twin.score, points) + (known ? 3 : 0);
    }
  });
  add(bnf, false);
  // Présent aussi dans Open Library : livre courant, plutôt qu'une étude ou une archive.
  add(ol, true);
  return works.sort((a, b) => b.score - a.score).slice(0, 20).map((work) => work.item);
}

/** Première image réellement disponible, réduite pour le téléphone. */
export async function fetchCover(candidate: Pick<Candidate, 'covers'>): Promise<Blob | null> {
  for (const url of candidate.covers) {
    try {
      const blob = await (await get(url)).blob();
      if (blob.type.startsWith('image/') && blob.size > 1000) return await shrinkImage(blob);
    } catch {
      // Pas de couverture à cette adresse : on essaie la suivante.
    }
  }
  return null;
}

export async function shrinkImage(blob: Blob, maxWidth = 600, maxHeight = 900): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const ratio = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
  if (ratio === 1 && blob.size < 150_000) return blob;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((out) => (out ? resolve(out) : reject(new Error('Image illisible'))), 'image/jpeg', 0.84));
}
