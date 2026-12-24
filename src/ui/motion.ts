import type { createHashRouter } from 'react-router';

/* Joue les scènes des ambiances : tout se passe dans `.fx`, au-dessus de l'écran, puis disparaît.
   L'application n'attend jamais une scène. Un appui la coupe, et l'écran montre alors son état final. */

export type Box = { x: number; y: number; w: number; h: number };
let layer: HTMLElement | null = null;
let passage: Passage | null = null;
let turn = 0;
let running: Animation[] = [];
const hidden = new Set<HTMLElement>();

export const isCalm = () => document.documentElement.hasAttribute('data-calme') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function stop() {
  turn++;
  passage = null;
  running.forEach((animation) => animation.cancel());
  running = [];
  hidden.forEach((el) => el.style.removeProperty('visibility'));
  hidden.clear();
  layer?.remove();
  layer = null;
}
function open() {
  stop();
  layer = document.createElement('div');
  layer.className = 'fx';
  layer.ariaHidden = 'true';
  document.body.append(layer);
  return layer;
}
/** Retient les appuis tant qu'un décor cache l'écran ; rend de quoi les laisser passer. */
export function shield() {
  const own = layer;
  own?.classList.add('shield');
  return () => own?.classList.remove('shield');
}
/** `start` à false : la scène se joue dans la couche déjà ouverte par un changement d'écran. */
export async function perform(scene: () => Promise<unknown>, start = true) {
  if (start) open();
  const mine = turn;
  try {
    await scene();
  } catch (error) {
    // Un décor en panne ne doit jamais cacher les livres.
    console.error(error);
  }
  if (mine === turn) stop();
}

/** Interrompue, une étape ne se termine jamais : la suite de la scène ne se joue donc pas. */
export function play(el: Element | null | undefined, frames: Keyframe[], duration: number, delay = 0, options: KeyframeAnimationOptions = {}) {
  if (!el) return Promise.resolve();
  const animation = el.animate(frames, { duration, delay, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: layer?.contains(el) ? 'both' : 'backwards', ...options });
  running.push(animation);
  return new Promise<void>((done) => {
    animation.onfinish = () => done();
  });
}
export function wait(ms: number) {
  const mine = turn;
  return new Promise<void>((done) => setTimeout(() => mine === turn && done(), ms));
}
export function hide(el: HTMLElement | null | undefined) {
  if (!el) return;
  hidden.add(el);
  el.style.visibility = 'hidden';
}
export function show(el: HTMLElement | null | undefined) {
  if (!el) return;
  hidden.delete(el);
  el.style.removeProperty('visibility');
}
/** Pose un élément sur la scène. `html` ne contient que nos dessins, jamais un titre. */
export function put(className: string, style: Record<string, string> = {}, html = '') {
  const el = document.createElement('div');
  el.className = className;
  el.innerHTML = html;
  for (const [name, value] of Object.entries(style)) el.style.setProperty(name, value);
  layer!.append(el);
  return el;
}
export const box = (el: Element): Box => {
  const { left: x, top: y, width: w, height: h } = el.getBoundingClientRect();
  return { x, y, w, h };
};
/** Place d'un élément sans sa rotation. */
export const flat = (el: HTMLElement): Box => {
  const { x, y, w, h } = box(el);
  return { x: x + (w - el.offsetWidth) / 2, y: y + (h - el.offsetHeight) / 2, w: el.offsetWidth, h: el.offsetHeight };
};
export const inView = (el: Element) => {
  const { x, y, w, h } = box(el);
  return y < innerHeight && y + h > 0 && x < innerWidth && x + w > 0;
};
const app = () => document.getElementById('root')!;
export const all = (selector: string) => [...app().querySelectorAll<HTMLElement>(selector)];
export const one = (selector: string) => app().querySelector<HTMLElement>(selector);

/* ---------- D'un écran à l'autre ---------- */
export interface Passage {
  /** `open` : d'une étagère à la fiche. `close` : le retour. */
  kind: 'open' | 'close';
  id: string;
  /** Copie de l'écran quitté, posée exactement au-dessus du nouveau. */
  copy: HTMLElement;
  /** Le livre vient d'être terminé : il va se ranger. */
  tidy: boolean;
  /** Retire la copie et rend l'écran au doigt. */
  reveal: () => void;
}
type Router = ReturnType<typeof createHashRouter>;
let router: Router | undefined;
let tidying = false;
const paths: string[] = [];
const depth = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

export function moveBetween(from: string, to: string): Pick<Passage, 'kind' | 'id'> | null {
  const book = (path: string) => /^\/livre\/([^/]+)$/.exec(path)?.[1];
  const shelf = (path: string) => path === '/' || path.startsWith('/etagere/');
  if (shelf(from) && book(to)) return { kind: 'open', id: book(to)! };
  return shelf(to) && book(from) ? { kind: 'close', id: book(from)! } : null;
}

function copyScreen() {
  const copy = document.createElement('div');
  copy.className = 'fx-screen';
  // Sur la copie seulement : une couche inerte laisserait passer les appuis.
  copy.inert = true;
  Object.assign(copy.style, { top: `${-scrollY}px`, width: `${document.documentElement.clientWidth}px`, background: getComputedStyle(document.documentElement).backgroundColor });
  copy.append(...[...app().children].map((node) => node.cloneNode(true)));
  // Un bouton radio copié décocherait celui de la fiche, et deux `id` pareils gêneraient les libellés.
  for (const node of copy.querySelectorAll('[name], [id], [loading]')) for (const name of ['name', 'id', 'loading']) node.removeAttribute(name);
  open().append(copy);
  layer!.classList.add('shield');
  // Le décor vivant de la copie reprend au même instant, sans saut.
  const living = (root: Element) => root.getAnimations({ subtree: true }).filter((animation) => animation instanceof CSSAnimation);
  const [before, after] = [living(app()), living(copy)];
  if (before.length === after.length) after.forEach((animation, i) => (animation.currentTime = before[i]!.currentTime));
  const rows = all('.covers');
  copy.querySelectorAll('.covers').forEach((row, i) => {
    row.scrollLeft = rows[i]!.scrollLeft;
  });
  return copy;
}

/** À appeler avant l'affichage : prévenu avant React, on peut encore copier l'écran quitté, même avec le bouton retour du téléphone. */
export function watch(next: Router, animated: () => boolean) {
  router = next;
  let { pathname } = next.state.location;
  paths[depth()] = pathname;
  next.subscribe(({ location }) => {
    if (location.pathname === pathname) return;
    const move = moveBetween(pathname, location.pathname);
    ({ pathname } = location);
    paths[depth()] = pathname;
    stop();
    const tidy = tidying;
    tidying = false;
    if (!move || !animated() || isCalm()) return;
    const copy = copyScreen();
    passage = { ...move, copy, tidy, reveal: () => {
      copy.remove();
      layer?.classList.remove('shield');
    } };
    // Si le nouvel écran ne s'affiche pas, la copie ne doit pas rester.
    setTimeout(() => passage?.copy === copy && stop(), 1500);
  });
  // Un premier appui passe la scène sans rien toucher d'autre : l'écran dessous n'est pas encore visible.
  const skip = () => {
    if (!layer) return;
    if (!layer.classList.contains('shield')) return stop();
    stop();
    const guard = open();
    guard.classList.add('shield');
    setTimeout(() => layer === guard && stop(), 350);
  };
  addEventListener('pointerdown', skip, true);
  addEventListener('wheel', () => layer && !layer.classList.contains('shield') && stop(), { passive: true });
  addEventListener('keydown', () => layer && stop(), true);
}
export const inPassage = () => passage !== null;
export function takePassage() {
  const taken = passage;
  passage = null;
  return taken;
}
/** Ramène à l'accueil, si l'on en vient, pour y ranger le livre. */
export function tidyHome() {
  if (paths[depth() - 1] !== '/') return;
  tidying = true;
  void router?.navigate(-1);
}
