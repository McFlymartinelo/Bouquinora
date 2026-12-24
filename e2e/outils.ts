import fs from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

/** Catalogues simulés : les essais ne dépendent ni du réseau, ni des quotas. */
const field = (tag: string, codes: Record<string, string>) =>
  `<mxc:datafield tag="${tag}">${Object.entries(codes).map(([c, t]) => `<mxc:subfield code="${c}">${t}</mxc:subfield>`).join('')}</mxc:datafield>`;
const record = (isbn: string, title: string, first: string, last: string, pages: number, summary = '') =>
  `<srw:record><srw:recordData><mxc:record xmlns:mxc="info:lc/xmlns/marcxchange-v2" id="ark:/12148/${isbn}">${field('010', { a: isbn })}${field('101', { a: 'fre' })}${field('200', { a: title })}${field('210', { d: '2020' })}${field('215', { a: `1 vol. (${pages} p.)` })}${summary && field('330', { a: summary })}${field('686', { a: '803' })}${field('700', { a: last, b: first, 4: '070' })}</mxc:record></srw:recordData></srw:record>`;
const BOOKS: [string, string][] = [
  ['9782072895098', record('9782072895098', "L'anomalie", 'Hervé', 'Le Tellier', 332, 'En juin 2021, un événement insensé bouleverse les vies de centaines d’hommes et de femmes.')],
  ['9782226257017', record('9782226257017', 'Sapiens', 'Yuval Noah', 'Harari', 501)],
];
const JPEG = Buffer.from(fs.readFileSync('public/icones/bouquinora-icon-512.png'));

export async function catalogues(page: Page) {
  await page.route('https://catalogue.bnf.fr/**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('query')!.toLowerCase();
    const found = BOOKS.filter(([isbn, xml]) => query.includes(isbn) || (query.includes('bib.title') && /anomalie|sapiens|harari/.exec(query) && xml.toLowerCase().includes(/anomalie|sapiens|harari/.exec(query)![0])));
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' }, contentType: 'text/xml',
      body: `<?xml version="1.0" encoding="UTF-8"?><r xmlns:srw="http://www.loc.gov/zing/srw/">${found.map(([, xml]) => xml).join('')}</r>`,
    });
  });
  await page.route('https://openlibrary.org/**', (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { docs: [] } }));
  await page.route('https://openapi.bnf.fr/**', (route) => (route.request().url().includes('9782072895098')
    ? route.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: JPEG })
    : route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '' })));
  await page.route('https://covers.openlibrary.org/**', (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }));
}

export async function addByHand(page: Page, title: string, author: string, shelf: 'À lire' | 'En cours' | 'Lus') {
  await page.goto('./#/ajouter/manuel');
  await page.getByLabel('Titre').fill(title);
  await page.getByLabel(/^Auteur/).fill(author);
  await page.getByRole('button', { name: 'Choisir l’étagère' }).click();
  await page.getByRole('button', { name: new RegExp(`^${shelf}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name: title, includeHidden: true })).toBeVisible();
}

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Accessibilité, débordement horizontal et zones à toucher de 48 px. */
export async function audit(page: Page, label = '') {
  await page.evaluate(axe);
  const problems = await page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { target: unknown; failureSummary?: string }[] }[] }> } };
    const list = (await axe.run()).violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(', ')}`);
    const over = document.documentElement.scrollWidth - innerWidth;
    if (over > 0) list.push(`déborde de ${over} px`);
    const root = document.querySelector('dialog[open]') ?? document;
    for (const node of root.querySelectorAll<HTMLElement>('button, a, select, input, textarea')) {
      // L'aperçu de l'accueil, dans les réglages, est une image : rien ne s'y touche.
      if (node.closest('[inert]')) continue;
      const target = node.matches('input[type=radio]') ? node.closest('label')! : node;
      const box = target.getBoundingClientRect();
      // Les liens au fil d'une phrase sont exemptés.
      if (!box.width || node.closest('p')?.classList.contains('soft')) continue;
      if (box.width < 47.5 || box.height < 47.5) list.push(`trop petit (${Math.round(box.width)}×${Math.round(box.height)}) : ${node.textContent || node.ariaLabel}`);
      if (!node.matches('input') && target.scrollWidth > target.clientWidth + 2 && getComputedStyle(target).display !== 'inline') list.push(`texte coupé : ${node.textContent}`);
    }
    for (const node of root.querySelectorAll<HTMLElement>('body *'))
      if (node.childNodes.length && [...node.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && !node.closest('.cover, script, style, .hidden') && parseFloat(getComputedStyle(node).fontSize) < 16)
        list.push(`texte sous 16 px : ${node.textContent!.slice(0, 40)}`);
    return list;
  });
  expect.soft(problems, label).toEqual([]);
}

/** Donne à la page sa propre adresse IP : le serveur limite les inscriptions par visiteur. Seul notre serveur est visé : l'adresse de la BnF contient aussi /api/. */
export async function visitor(page: Page) {
  const ip = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;
  await page.route(/^http:\/\/localhost(:\d+)?\/api\//, (route) => route.continue({ headers: { ...route.request().headers(), 'cf-connecting-ip': ip } }));
}
export const PASSWORD = 'trois mots faciles';
export async function signUp(page: Page) {
  const email = `essai-${crypto.randomUUID()}@exemple.fr`;
  await page.goto('./#/reglages');
  await page.getByRole('link', { name: 'Créer un compte' }).click();
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Votre compte est créé.')).toBeVisible();
  await expect(page.getByText(/à l’abri|Votre compte est prêt/)).toBeVisible();
  return email;
}
export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('./#/compte/connexion');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}
