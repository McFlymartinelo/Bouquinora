import { afterEach, expect, test, vi } from 'vitest';
import { findByIsbn, NetworkError, parseBnf, parseOpenLibrary, rank } from '../src/lib/sources';

const field = (tag: string, codes: Record<string, string>) =>
  `<mxc:datafield tag="${tag}">${Object.entries(codes).map(([code, text]) => `<mxc:subfield code="${code}">${text}</mxc:subfield>`).join('')}</mxc:datafield>`;
const answer = (...records: string[]) => `<?xml version="1.0"?><srw:searchRetrieveResponse xmlns:srw="http://www.loc.gov/zing/srw/"><srw:records>${records.map((r) =>
  `<srw:record><srw:recordData><mxc:record xmlns:mxc="info:lc/xmlns/marcxchange-v2" id="ark:/12148/cb1">${r}</mxc:record></srw:recordData></srw:record>`).join('')}</srw:records></srw:searchRetrieveResponse>`;
const sapiens = field('010', { a: '978-2-226-25701-7' }) + field('101', { a: 'fre', c: 'heb' }) + field('200', { a: '\u0098Sapiens\u009c', e: 'une brève histoire', f: 'Harari' })
  + field('210', { d: 'DL 2015' }) + field('215', { a: '1 vol. (501 p.)' }) + field('686', { a: '900' })
  + field('700', { a: 'Harari', b: 'Yuval Noah', 4: '070' }) + field('702', { a: 'Dauzat', b: 'Pierre-Emmanuel', 4: '730' });

test('lit une notice de la BnF, sans prendre le traducteur pour un auteur', () => {
  expect(parseBnf(answer(sapiens))).toMatchObject([{ isbn: '9782226257017', title: 'Sapiens', authors: ['Yuval Noah Harari'], pages: 501, genres: ['Histoire'], year: '2015' }]);
  expect(parseBnf(answer(field('101', { a: 'ita' }) + field('200', { a: 'Il cacciatore' })))).toEqual([]);
  expect(parseBnf(answer(field('200', { a: 'Dune', h: 'Tome 2' })))[0]).toMatchObject({ title: 'Dune, Tome 2', authors: [], pages: null });
  expect(() => parseBnf('<html>panne')).toThrow();
});
test('lit Open Library', () => {
  expect(parseOpenLibrary({ docs: [{ title: 'Dune', author_name: ['Frank Herbert', '横槍'], cover_i: 1, subject: ['Fiction', 'Comic books'], editions: { docs: [{ title: 'Dune - tome 1', cover_i: 2 }] } }] }, '9782266320481'))
    .toMatchObject([{ isbn: '9782266320481', title: 'Dune - tome 1', authors: ['Frank Herbert'], genres: ['Roman'] }]);
});
test('regroupe les éditions et comble les manques', () => {
  const [bnf] = parseBnf(answer(sapiens));
  const ol = parseOpenLibrary({ docs: [{ title: 'Sapiens', author_name: ['Yuval Noah Harari'], cover_i: 7 }] }, null);
  const list = rank('sapiens', [{ ...bnf!, isbn: null, title: 'Homo sapiens et ses outils', authors: ['Paul Dupont'] }, bnf!, { ...bnf!, summary: 'Résumé' }], ol);
  expect(list.map((item) => item.title)).toEqual(['Sapiens', 'Homo sapiens et ses outils']);
  expect(list[0]!.summary).toBe('Résumé');
  expect(list[0]!.covers.at(-1)).toContain('covers.openlibrary.org/b/id/7');
});

test('classe le livre avant les études sur le livre', () => {
  const item = parseBnf(answer(sapiens))[0]!;
  const list = rank('camus étranger', [{ ...item, title: 'Albert Camus et « L’Étranger »', authors: ['Paul Dupont'] }, { ...item, title: 'L’Étranger', authors: ['Albert Camus'] }], []);
  expect(list[0]!.title).toBe('L’Étranger');
});

afterEach(() => vi.unstubAllGlobals());
const serve = (bnf: string | null, ol: object | null) => vi.stubGlobal('fetch', async (url: string) => {
  const body = url.includes('bnf.fr') ? bnf : ol && JSON.stringify(ol);
  if (body === null) throw new TypeError('réseau');
  return new Response(body);
});
test('ne dit « introuvable » que si les deux catalogues ont répondu', async () => {
  serve(answer(), { docs: [] });
  expect(await findByIsbn('9782226257017')).toBeNull();
  serve(answer(), null);
  await expect(findByIsbn('9782226257017')).rejects.toBeInstanceOf(NetworkError);
  serve(answer(sapiens), null);
  expect(await findByIsbn('9782226257017')).toMatchObject({ title: 'Sapiens' });
  serve(null, { docs: [{ title: 'Sapiens' }] });
  expect(await findByIsbn('9782226257017')).toMatchObject({ title: 'Sapiens', isbn: '9782226257017' });
});
