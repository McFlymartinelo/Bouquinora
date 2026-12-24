import { type Box, box, flat, hide, inView, one, type Passage, play, put, show, wait } from './motion';

/* Gestes communs aux scènes. */
export interface Scenes {
  /** L'accueil s'installe, une fois par ouverture de l'application. */
  arrive: () => Promise<unknown>;
  open: (passage: Passage) => Promise<unknown>;
  close: (passage: Passage) => Promise<unknown>;
  /** Le livre vient d'être terminé, et le panneau de la note est refermé. */
  finish: () => Promise<unknown>;
  touch: (el: Element, x: number, y: number) => Promise<unknown>;
}
export const SPRING = 'cubic-bezier(.3, 1.5, .5, 1)';
export const OUT = 'cubic-bezier(.2, .8, .3, 1)';
export const px = (n: number) => `${n}px`;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const bookLink = (page: Element, id: string) => page.querySelector<HTMLElement>(`a[href$="/livre/${id}"]`);
export const heroCover = () => one('.hero .cover');
export const page = () => document.getElementById('root')!;

export type Piece = [className: string, style: Record<string, string>, html?: string];
/** Des morceaux partent d'un point, puis retombent. */
export const burst = (x: number, y: number, n: number, piece: (i: number) => Piece, far = 170, fall = 120, duration = 1100) =>
  Promise.all(range(n).map((i) => {
    const angle = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    const reach = rand(far * 0.5, far);
    const [className, style, html] = piece(i);
    const el = put(className, { ...style, left: px(x), top: px(y) }, html);
    const at = (k: number, dy: number, turn: number, scale: number) =>
      `translate(calc(-50% + ${Math.cos(angle) * reach * k}px), calc(-50% + ${Math.sin(angle) * reach + dy}px)) rotate(${turn}deg) scale(${scale})`;
    return play(el, [{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 1 }, { transform: at(1, 0, rand(-200, 200), 1), opacity: 1, offset: 0.45 },
      { transform: at(1.15, fall, rand(-360, 360), 0.8), opacity: 0 }], duration * rand(0.8, 1.1), 0, { easing: OUT });
  }));
/** Un petit dessin traverse l'écran en passant par des points. */
export const fly = (html: string, size: number, points: [number, number][], duration: number, delay = 0) =>
  play(put('fx-fly', { width: px(size) }, html), points.map(([x, y], i) => ({ transform: `translate(${x}px, ${y}px) rotate(${i % 2 ? 12 : -12}deg)`, easing: 'ease-in-out' })), duration, delay);

/** L'image de la couverture sort du stockage : on lui laisse un instant pour arriver. */
export async function coverReady() {
  for (let i = 0; i < 15; i++) {
    const cover = heroCover();
    if (!cover?.hasAttribute('data-image') || cover.querySelector<HTMLImageElement>('img')?.complete) return;
    await wait(20);
  }
}

export const middle = ({ x, y, w, h }: Box) => [x + w / 2, y + h / 2] as const;

export const PETAL = (fill: string) => `<svg viewBox="0 0 20 28"><path d="M10 0c13 10 12 22 0 28C-2 22-3 10 10 0z" fill="${fill}"/></svg>`;
export const ring = (x: number, y: number, color: string) => Promise.all([0, 140].map((delay) =>
  play(put('fx-ring', { left: px(x), top: px(y), 'border-color': color }), [{ transform: 'translate(-50%, -50%) scale(0)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], 700, delay, { easing: OUT })));


export const grow = (els: Element[], start: number) => els.forEach((el, i) => void play(el, [{ transform: 'scale(.3, 0)', offset: 0 }, { transform: 'scale(1.04, 1.1)', offset: 0.7 }, { transform: 'none', offset: 1 }].map((frame) => ({ ...frame, transformOrigin: '50% 100%' })), 620, start + i * 90));
export const sway = (els: Element[], strength: number, delay: (el: Element, i: number) => number) => Promise.all(els.map((el, i) =>
  play(el, [0, strength, -strength * 0.6, strength * 0.4, 0].map((turn) => ({ transform: `rotate(${turn}deg)`, transformOrigin: '50% 100%', easing: 'ease-in-out' })), 1500, delay(el, i))));

/** Les livres d'un rayon se bousculent, à partir de l'un d'eux. */
export const domino = (row: Element[], from: number) => Promise.all(row.map((el, i) =>
  play(el, ['none', 'rotate(8deg)', 'rotate(-4deg)', 'none'].map((transform) => ({ transform, transformOrigin: '50% 100%' })), 580, Math.abs(i - from) * 75)));

/** Un livre en volume, du dos rangé (`spine`) à la couverture de la fiche. */
export function volume(from: Box, face: Box, cover: HTMLElement, spine: HTMLElement | null, reverse: boolean, duration: number) {
  const k = from.h / face.h;
  const depth = spine ? from.w / k : 14;
  const el = put('fx-volume', { left: px(face.x), top: px(face.y), width: px(face.w), height: px(face.h) }, '<div class="fx-face"></div><div class="fx-spine"></div><div class="fx-pages"></div>');
  const [front, back, pages] = [...el.children] as [HTMLElement, HTMLElement, HTMLElement];
  const copy = cover.cloneNode(true) as HTMLElement;
  copy.style.removeProperty('visibility');
  front.append(copy);
  front.style.transform = `translateZ(${depth / 2}px)`;
  Object.assign(back.style, { width: px(depth), left: px((face.w - depth) / 2), transform: `rotateY(-90deg) translateZ(${face.w / 2}px)` });
  Object.assign(pages.style, { width: px(depth), left: px((face.w - depth) / 2), transform: `rotateY(90deg) translateZ(${face.w / 2}px)` });
  if (spine) {
    const own = spine.cloneNode(true) as HTMLElement;
    own.style.removeProperty('visibility');
    own.removeAttribute('href');
    Object.assign(own.style, { position: 'absolute', margin: '0', width: px(from.w), height: px(from.h), transform: `scale(${1 / k})`, transformOrigin: '0 0' });
    const holder = document.createElement('div');
    holder.className = 'covers';
    holder.append(own);
    back.append(holder);
  }
  const dx = from.x + from.w / 2 - face.x - face.w / 2;
  const dy = from.y + from.h / 2 - face.y - face.h / 2;
  const turn = spine ? 90 : 0;
  const sunk = -(spine ? face.w : depth) / 2;
  const at = (x: number, y: number, scale: number, rotate: number, z: number, tilt = 0) =>
    ({ transform: `translate(${x}px, ${y}px) perspective(1100px) scale(${scale}) translateZ(${z}px) rotateX(${tilt}deg) rotateY(${rotate}deg)` });
  return play(el, [{ ...at(dx, dy, k, turn, sunk), offset: 0 }, { ...at(dx, dy - 26, k * 1.1, turn, sunk, spine ? -9 : 0), offset: 0.24 },
    { ...at(dx * 0.35, dy * 0.4 - 30, (k + 1) / 1.8, spine ? 32 : 38, sunk), offset: 0.66 }, { ...at(0, 0, 1, 0, -depth / 2), offset: 1 }], duration, 0, { direction: reverse ? 'reverse' : 'normal' });
}
/** Le dos du salon, ou la couverture partout ailleurs. */
export const source = (link: HTMLElement) => {
  const spine = link.classList.contains('spine') ? link : null;
  const el = spine ?? link.querySelector<HTMLElement>('.cover') ?? link;
  return { spine, el, at: box(el) };
};
/** Amène le livre à l'écran, dans la page puis dans son rayon. */
export function bringIntoView(link: HTMLElement) {
  const { y, h } = box(link);
  if (y < 60 || y + h > innerHeight - 100) scrollBy({ top: y - (innerHeight - h) / 2.4, behavior: 'instant' });
  const row = link.closest('.covers');
  if (!row) return;
  const [own, frame] = [box(link), box(row)];
  if (own.x < frame.x || own.x + own.w > frame.x + frame.w) row.scrollLeft += own.x - frame.x - 24;
}

/** La couverture revient de la fiche à sa place. */
export async function backToShelf({ copy, id, tidy, reveal }: Passage) {
  const link = bookLink(page(), id);
  const cover = copy.querySelector<HTMLElement>('.hero .cover');
  if (link && tidy) bringIntoView(link);
  if (!link || !cover || !inView(link)) return play(copy, [{ opacity: 1 }, { opacity: 0 }], 200);
  const { spine, el, at } = source(link);
  const duration = tidy ? 1500 : 900;
  const flight = volume(at, flat(cover), cover, spine, true, duration);
  hide(el);
  cover.style.visibility = 'hidden';
  const row = [...(link.closest('.covers')?.children ?? [])];
  const place = row.indexOf(link.closest('li')!);
  // Ses voisins de droite se poussent pour lui laisser la place.
  if (spine) row.slice(place + 1).forEach((next) => void play(next, [{ transform: `translateX(${-at.w - 3}px)` }, { transform: 'none' }], duration * 0.35, duration * 0.5, { easing: SPRING }));
  await play(copy, [{ opacity: 1 }, { opacity: 0 }], duration * 0.35);
  reveal();
  await flight;
  show(el);
  if (!tidy) return;
  void burst(at.x + at.w / 2, at.y + at.h, 7, () => ['fx-dot', { background: '#F0C76E', width: px(rand(4, 9)) }], 34, 4, 500);
  await domino(row, place);
}
