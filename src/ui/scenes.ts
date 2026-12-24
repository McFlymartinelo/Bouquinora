import type { Theme } from '../theme';
import { backToShelf, burst, coverReady, fly, grow, heroCover, middle, OUT, page, PETAL, type Piece, px, rand, range, ring, type Scenes, source, SPRING, sway, volume, bookLink } from './gestures';
import { all, box, flat, hide, inPassage, inView, isCalm, one, type Passage, perform, play, put, shield, show, takePassage, tidyHome, wait } from './motion';
import { bois, lavande, librairie, page as blanche } from './scenes-simples';

/* Les scènes du salon, de Grand format, du fichier et du jardin. 
   Celles des thèmes simples sont dans scenes-simples.ts, celles de Noël en CSS, dans ambiances.css. */
/* ---------- Le salon : le livre sort du rayon et pivote ---------- */
async function cat(stretch = false) {
  const svg = one('.on-top svg:first-child');
  if (!svg) return;
  const [body, tail] = [...svg.querySelectorAll('path')];
  const from = { transformBox: 'fill-box', transformOrigin: '0 100%' } as Keyframe;
  void play(tail, [0, -16, 8, -10, 0].map((turn) => ({ ...from, transform: `rotate(${turn}deg)` })), 1300);
  if (!stretch) return play(body, [{ ...from, transform: 'none' }, { ...from, transform: 'scaleY(1.06)' }, { ...from, transform: 'none' }], 1300);
  const { x, y } = box(svg);
  void play(put('fx-bubble', { left: px(x + 6), top: px(y - 34) }, 'Miaou'), [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translateY(-8px)', opacity: 0 }], 1300);
  return play(svg, ['none', 'scale(1.12, .84)', 'scale(.97, 1.08)', 'none'].map((transform) => ({ transform, transformOrigin: '50% 100%' })), 1100);
}
/** La pièce dans le noir, sauf autour de la lampe. */
const dark = (near: string, far: string) => {
  const { x, y, w, h } = box(one('.on-top svg:last-child')!);
  return put('fx-full', { background: `radial-gradient(circle at ${x + w / 2}px ${y + h / 2}px, ${near} 0, ${far} 34%)` });
};
const steam = () => {
  const mug = one('.mug');
  if (!mug) return;
  const { x, y } = box(mug);
  for (const i of range(5)) void play(put('fx-steam', { left: px(x + 12 + i * 5), top: px(y + 4) }), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'translateY(-30px)', opacity: 0.5 }, { transform: 'translateY(-70px) scale(1.8)', opacity: 0 }], 900, i * 90);
};
const salon: Scenes = {
  async arrive() {
    const books = all('.home .covers > li').filter(inView);
    books.forEach((el, i) => void play(el, [{ transform: 'translateY(-26px)' }, { transform: 'none' }], 380, 750 + i * 45, { easing: 'cubic-bezier(.5, 0, .7, 1.6)' }));
    await play(dark('#0009', '#000E'), [[1, 0], [0.35, 0.32], [0.95, 0.38], [0.2, 0.5], [0.75, 0.56], [0, 1]].map(([opacity, offset]) => ({ opacity, offset })), 1400);
    await cat();
  },
  async open({ copy, id, reveal }) {
    await coverReady();
    const cover = heroCover();
    const link = bookLink(copy, id);
    if (!cover || !link) return play(copy, [{ opacity: 1 }, { opacity: 0 }], 200);
    const { spine, el, at } = source(link);
    const flight = volume(at, flat(cover), cover, spine, false, 1100);
    hide(cover);
    el.style.visibility = 'hidden';
    await play(copy, [{ opacity: 1 }, { opacity: 0 }], 380, 280);
    reveal();
    await flight;
  },
  close: backToShelf,
  async finish() {
    steam();
    await wait(650);
    tidyHome();
    await wait(700);
  },
  async touch(el, x, y) {
    const [animal, lamp] = all('.on-top svg');
    if (animal?.contains(el)) return cat(true);
    if (!lamp?.contains(el)) return ring(x, y, '#F0C76E');
    const night = dark('#0008', '#000D');
    await play(night, [{ opacity: 0 }, { opacity: 1 }], 90);
    await wait(700);
    await play(night, [1, 0.3, 0.8, 0].map((opacity) => ({ opacity })), 420);
  },
};

/* ---------- Grand format : la couleur du livre avale l'écran ---------- */
const SHAPES = ['#FFC93C', '#FFB9CF', '#FF7A59', '#2340C7', '#FFFFFF', '#0A6A77'];
const shape = (i: number): Piece => ['fx-shape', { background: SHAPES[i % 6]!, width: px(rand(18, 46)), 'border-radius': ['50%', '0', '999px 999px 0 0'][i % 3]!, 'aspect-ratio': i % 3 === 2 ? '2' : '1' }];
const DEEP = 'hsl(var(--teinte) 60% 21%)';
const circle = (r: number, x: number, y: number) => ({ clipPath: `circle(${r}px at ${x}px ${y}px)` });
const reach = (x: number, y: number) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 10;
const format: Scenes = {
  async arrive() {
    const books = all('.home .covers > li').filter(inView);
    all('.home .shelf').forEach((el, i) => void play(el, [{ transform: `translateX(${i % 2 ? -100 : 100}%)` }, { transform: 'none' }], 480, i * 150, { easing: 'cubic-bezier(.2, 1.15, .4, 1)' }));
    all('.home .shelf-head h2').forEach((el, i) => void play(el, [{ transform: 'translateY(110%)', clipPath: 'inset(0 0 100%)' }, { transform: 'none', clipPath: 'inset(-20% 0 -20%)' }], 420, 330 + i * 150, { easing: OUT }));
    await Promise.all(books.map((el, i) => play(el, [{ transform: 'scale(0) rotate(-20deg)' }, { transform: 'none' }], 480, 520 + i * 65, { easing: SPRING })));
    await wait(200);
  },
  async open({ copy, id, reveal }) {
    await coverReady();
    const sheet = one('.fiche');
    const cover = heroCover();
    const link = bookLink(copy, id);
    if (!sheet || !cover || !link) return play(copy, [{ opacity: 1 }, { opacity: 0 }], 200);
    const [x, y] = middle(box(link.querySelector('.cover') ?? link));
    const hue = () => ({ '--teinte': sheet.style.getPropertyValue('--teinte') });
    const disc = (background: string, delay: number) => {
      const el = put('fx-full', { ...hue(), background });
      return { el, grown: play(el, [circle(0, x, y), circle(reach(x, y), x, y)], 420, delay) };
    };
    const discs = [disc('#FFC93C', 0), disc('hsl(var(--teinte) 55% 48%)', 100), disc(DEEP, 210)];
    await discs[2]!.grown;
    copy.remove();
    discs[0]!.el.remove();
    discs[1]!.el.remove();
    // La couleur de l'image a pu arriver entre-temps.
    discs[2]!.el.style.setProperty('--teinte', hue()['--teinte']);
    const words = (one('.hero h1')?.textContent ?? '').split(/\s+/).filter(Boolean);
    const poster = put('fx-poster');
    const lines = words.slice(0, 4).map((word, i) => {
      const line = document.createElement('b');
      line.textContent = i === 3 && words.length > 4 ? `${word}…` : word;
      line.style.fontSize = px(Math.min(170, (innerWidth * 0.86) / (line.textContent.length * 0.46)));
      poster.append(line);
      return play(line, [{ transform: `translateX(${i % 2 ? 120 : -120}vw) rotate(${i % 2 ? 8 : -8}deg)` }, { transform: 'none' }], 280, i * 90, { easing: 'cubic-bezier(.2, 1.1, .4, 1)' });
    });
    await Promise.all(lines);
    await wait(220);
    reveal();
    const [cx, cy] = middle(flat(cover));
    void play(cover, [{ transform: 'scale(.2) rotate(-25deg)' }, { transform: 'none' }], 480, 100, { easing: SPRING });
    void play(one('.hero > div:last-child'), [{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 160);
    void play(poster, [{ transform: 'none', opacity: 1 }, { transform: `translate(${cx - innerWidth / 2}px, ${cy - innerHeight / 2}px) scale(.2)`, opacity: 0 }], 300);
    await play(discs[2]!.el, [{ opacity: 1 }, { opacity: 0 }], 280);
    await wait(320);
  },
  async close({ copy, id, reveal }) {
    const cover = copy.querySelector<HTMLElement>('.hero .cover');
    const link = bookLink(page(), id);
    const [x, y] = cover && inView(cover) ? middle(flat(cover)) : [innerWidth / 2, innerHeight / 2];
    const [toX, toY] = link && inView(link) ? middle(box(link)) : [x, y];
    const full = put('fx-full', { '--teinte': copy.querySelector<HTMLElement>('.fiche')?.style.getPropertyValue('--teinte') ?? '230', background: DEEP });
    await play(full, [circle(0, x, y), circle(reach(x, y), x, y)], 260);
    reveal();
    await play(full, [circle(reach(toX, toY), toX, toY), circle(0, toX, toY)], 460);
  },
  async finish() {
    // Le jaune cache la fiche : un appui ne doit pas la traverser.
    const free = shield();
    const back = put('fx-full', { background: '#FFC93C' });
    const word = put('fx-read', {}, '<b>L</b><b>U</b>');
    void play(back, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 300, 0, { easing: OUT });
    [...word.children].forEach((letter, i) => void play(letter, [{ transform: `translateY(${i ? -100 : 100}vh)` }, { transform: 'none' }], 460, 180 + i * 100, { easing: 'cubic-bezier(.2, 1.15, .4, 1)' }));
    await wait(480);
    void burst(innerWidth / 2, innerHeight / 2, 26, shape, 330, 220, 1500);
    await wait(850);
    free();
    void play(word, [{ transform: 'none' }, { transform: 'translateY(-110%)' }], 380);
    await play(back, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], 420);
    await wait(400);
  },
  touch: (_, x, y) => burst(x, y, 11, shape, 130, 90, 900),
};

/* ---------- Le fichier : la fiche est tirée du tiroir ---------- */
/** Le titre se tape lettre à lettre, en une seconde au plus. */
async function typewrite(title: HTMLElement) {
  const { x, y, w } = box(title);
  const text = [...title.textContent];
  const copy = title.cloneNode() as HTMLElement;
  const letters = text.map((letter) => {
    const span = document.createElement('span');
    span.textContent = letter;
    span.style.opacity = '0';
    return span;
  });
  copy.append(...letters);
  put('fx-typed', { left: px(x), top: px(y), width: px(w), color: getComputedStyle(title).color }).append(copy);
  hide(title);
  const start = performance.now();
  const pace = Math.min(42, 1000 / text.length);
  for (let done = 0; done < letters.length;) {
    await wait(pace);
    const due = Math.min(letters.length, Math.ceil((performance.now() - start) / pace));
    letters[done - 1]?.classList.remove('fx-caret');
    for (; done < due; done++) letters[done]!.style.opacity = '1';
    letters[done - 1]!.classList.add('fx-caret');
  }
  show(title);
  copy.parentElement!.remove();
}
const fichier: Scenes = {
  async arrive() {
    const shelves = all('.home .shelf');
    const stamps = all('.home .card-line .stamp').filter(inView);
    shelves.forEach((el, i) => void play(el, [{ transform: 'translateY(70vh)' }, { transform: 'translateY(-14px)', offset: 0.75 }, { transform: 'none' }], 560, i * 130));
    stamps.forEach(hide);
    await wait(820);
    for (const stamp of stamps) {
      show(stamp);
      void play(stamp, [{ transform: 'rotate(-20deg) scale(3.2)', opacity: 0 }, { transform: 'rotate(-4deg) scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-4deg)', opacity: 1 }], 260);
      await wait(150);
    }
    await wait(200);
  },
  async open({ copy, id, reveal }) {
    const link = bookLink(copy, id);
    const paper = one('.sheet-of-paper');
    const title = one('.hero h1');
    if (!link || !paper || !title) return play(copy, [{ opacity: 1 }, { opacity: 0 }], 200);
    const from = box(link);
    const to = box(paper);
    const card = put('fx-card', { left: px(to.x), top: px(from.y - 6), width: px(to.w), height: '100vh', '--onglet': getComputedStyle(paper).getPropertyValue('--onglet') }, '<div><b></b><span></span></div>');
    card.querySelector('b')!.textContent = title.textContent;
    card.querySelector('span')!.textContent = one('.hero .soft')?.textContent ?? '';
    link.style.visibility = 'hidden';
    const cut = (visible: number) => `inset(0 0 calc(100vh - ${visible}px))`;
    await play(card, [{ transform: 'none', clipPath: cut(64) }, { transform: 'translateY(-70px) rotate(-2.5deg)', clipPath: cut(150) }], 320, 0, { easing: OUT });
    await play(card, [{ transform: 'translateY(-70px) rotate(-2.5deg)', clipPath: cut(150) }, { transform: `translateY(${to.y - from.y + 6}px)`, clipPath: 'inset(0)' }], 380);
    reveal();
    const photo = heroCover();
    hide(photo);
    const typed = typewrite(title);
    await play(card, [{ opacity: 1 }, { opacity: 0 }], 160);
    await typed;
    show(photo);
    await play(photo, [{ transform: 'translateY(-60px) rotate(14deg) scale(1.3)', opacity: 0 }, { transform: 'rotate(-3deg) scale(.97)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-2deg)', opacity: 1 }], 360);
  },
  async close({ copy, reveal }) {
    // Seule la feuille reste, et retombe dans le tiroir.
    const paper = copy.querySelector<HTMLElement>('.sheet-of-paper');
    if (!paper) return;
    copy.style.background = 'none';
    copy.style.visibility = 'hidden';
    paper.style.visibility = 'visible';
    await play(paper, [{ transform: 'none' }, { transform: `translateY(${innerHeight + scrollY}px) rotate(3deg)` }], 420, 0, { easing: 'cubic-bezier(.5, 0, .9, .5)' });
    reveal();
  },
  async finish() {
    const stamp = one('.stamp.big');
    if (!stamp) return;
    scrollTo({ top: 0, behavior: 'instant' });
    hide(stamp);
    await wait(300);
    show(stamp);
    await play(stamp, [{ transform: 'rotate(-32deg) scale(5)', opacity: 0 }, { transform: 'rotate(-6deg) scale(.88)', opacity: 1 }], 240, 0, { easing: 'cubic-bezier(.6, 0, 1, .7)' });
    const [x, y] = middle(box(stamp));
    void burst(x, y, 14, () => ['fx-dot', { background: 'var(--tampon)', width: px(rand(3, 9)) }], 95, 14, 600);
    void play(one('.sheet-of-paper'), [[0, 0], [7, 0.7], [-5, -0.5], [3, 0.2], [0, 0]].map(([down, turn]) => ({ transform: `translateY(${down}px) rotate(${turn}deg)` })), 320);
    await play(stamp, [{ transform: 'rotate(-6deg) scale(.88)' }, { transform: 'rotate(-6deg)' }], 200, 0, { easing: SPRING });
    await wait(400);
  },
  touch: (el) => Promise.all([...(el.closest('.shelf')?.querySelectorAll('.card-line') ?? [])].map((line, i) =>
    play(line, ['rotateX(0)', 'translateY(-12px) rotateX(58deg)', 'rotateX(0)'].map((move) => ({ transform: `perspective(500px) ${move}`, transformOrigin: '50% 100%' })), 460, i * 90))),
};

/* ---------- Le jardin : un feuillage se referme, puis s'écarte ---------- */
const GREENS = ['#2E8B4E', '#1F6B3D', '#4E9F4A', '#3A7F45'];
const BRIGHT = ['#D93A2B', '#F48FB1', '#F2A81D', '#6E4BC4'];
const LEAF = (fill: string) => `<svg viewBox="0 0 200 120"><path d="M0 60C40-10 140-20 200 60 140 140 40 130 0 60z" fill="${fill}"/><path d="M4 60H190M50 60l26-30M50 60l26 30M90 60l28-32M90 60l28 32M130 60l22-22M130 60l22 22" stroke="#0002" stroke-width="4" fill="none"/></svg>`;
const BUTTERFLY = (fill: string) => `<svg viewBox="-30 -24 60 48"><g class="fx-wing"><path d="M0 0C-8-26-32-22-26-4-24 4-8 4 0 0zM0 0C-20 2-22 20-10 20-4 19 0 8 0 0z" fill="${fill}"/></g><g class="fx-wing"><path d="M0 0C8-26 32-22 26-4 24 4 8 4 0 0zM0 0C20 2 22 20 10 20 4 19 0 8 0 0z" fill="${fill}"/></g><path d="M0-10V12" stroke="#14352A" stroke-width="3.5" stroke-linecap="round"/></svg>`;
const petal = (i: number): Piece => ['fx-petal', {}, PETAL(BRIGHT[i % 4]!)];

async function foliage({ reveal }: Passage) {
  const wide = Math.max(innerWidth * 0.95, innerHeight * 0.3);
  const back = put('fx-full', { background: '#1F6B3D', opacity: '0' });
  const leaves = range(24).map((i) => {
    const left = i % 2 === 0;
    const row = Math.floor(i / 2);
    const el = put('fx-leaf', { top: px((row / 11) * innerHeight - wide * 0.3), [left ? 'left' : 'right']: px(-wide * 0.24), width: px(wide) }, LEAF(GREENS[(i * 3) % 4]!));
    const side = left ? 1 : -1;
    const turn = rand(-16, 16) + (left ? 0 : 180);
    return { el, delay: Math.abs(6 - row) * 20, out: { transform: `translateX(${-side * innerWidth}px) rotate(${turn - side * 55}deg)` }, over: { transform: `translateX(0) rotate(${turn}deg)` } };
  });
  void play(back, [{ opacity: 0 }, { opacity: 1 }], 160, 340);
  await Promise.all(leaves.map(({ el, delay, out, over }) => play(el, [out, over], 400, delay, { easing: OUT })));
  back.remove();
  reveal();
  void burst(innerWidth / 2, innerHeight * 0.4, 12, petal, 190, 160, 1000);
  await Promise.all(leaves.map(({ el, delay, out, over }) => play(el, [over, out], 480, 40 + delay, { easing: 'cubic-bezier(.6, 0, .8, .3)' })));
}
const jardin: Scenes = {
  async arrive() {
    const flowers = all('.home .on-lus .covers svg').filter(inView);
    void play(one('.on-lus .meadow'), [{ transform: 'translateY(170px)' }, { transform: 'translateY(-20px)' }, { transform: 'none' }], 1100, 0, { pseudoElement: '::before' });
    grow(flowers, 300);
    grow(all('.home .meadow .tiny'), 500);
    grow(all('.home .on-en-cours .covers svg').filter(inView), 700);
    if (document.documentElement.hasAttribute('data-nuit'))
      return Promise.all(range(14).map((i) => play(put('fx-firefly', { left: px(rand(20, innerWidth - 20)), top: px(rand(150, 480)) }),
        range(6).map((k) => ({ transform: `translate(${rand(-40, 40)}px, ${rand(-40, 40)}px)`, opacity: k % 5 === 0 ? 0 : k % 2 ? 1 : 0.25 })), 3600, 500 + i * 60, { easing: 'ease-in-out' })));
    const flight = fly(BUTTERFLY('#6E4BC4'), 34, [[-50, 330], [innerWidth * 0.2, 230], [innerWidth * 0.45, 300], [innerWidth * 0.7, 190], [innerWidth + 50, 240]], 3400, 700);
    await wait(1500);
    void sway(flowers, 4, (_, i) => i * 70);
    await flight;
  },
  open: foliage,
  close: foliage,
  async finish() {
    const flower = one('.big-flower');
    if (!flower) return;
    scrollTo({ top: 0, behavior: 'instant' });
    const [stem, leaves] = [...flower.querySelectorAll(':scope > path')];
    const petals = [...flower.querySelectorAll('ellipse')];
    void play(stem, [{ clipPath: 'inset(100% -20px 0)' }, { clipPath: 'inset(0 -20px 0)' }], 600);
    void play(leaves, ['scale(0)', 'none'].map((transform) => ({ transform, transformBox: 'fill-box', transformOrigin: '50% 100%' }) as Keyframe), 460, 400, { easing: SPRING });
    void play(flower.querySelector('circle'), [{ transform: 'scale(0)' }, { transform: 'none' }], 360, 600, { easing: SPRING });
    await Promise.all(petals.map((el, i) => {
      const turn = (360 / petals.length) * i;
      return play(el, [{ transform: `rotate(${turn - 70}deg) scale(0)` }, { transform: `rotate(${turn}deg) scale(1)` }], 480, 720 + i * 150, { easing: SPRING });
    }));
    const { x, y, w, h } = box(flower);
    const seat: [number, number] = [x + w / 2 - 16, y + 34];
    const visit = fly(BUTTERFLY('#F2A81D'), 32, [[-40, 60], [innerWidth * 0.3, 130], seat, seat, [innerWidth + 40, -40]], 2600);
    void burst(x + w / 2, y + h * 0.35, 16, petal, 180, 260, 1900);
    await visit;
  },
  async touch(_, _x, y) {
    void sway(all('.home :is(.on-lus .covers svg, .meadow .tiny, .on-en-cours .covers svg)').filter(inView), 17, (el) => Math.max(0, box(el).x) * 1.4);
    await Promise.all(range(16).map((i) => fly(PETAL([...BRIGHT, '#FFFFFF'][i % 5]!), rand(9, 17),
      [[-30, y + rand(-130, 60)], [innerWidth * 0.35, y + rand(-150, 90)], [innerWidth * 0.7, y + rand(-170, 90)], [innerWidth + 40, y + rand(-210, 40)]], rand(1000, 1700), i * 40)));
  },
};

/* ---------- Appelées par les écrans ---------- */
const SCENES: Partial<Record<Theme, Scenes>> = { salon, format, fichier, jardin, librairie, bois, page: blanche, lavande };
const current = () => SCENES[document.documentElement.dataset.theme as Theme];
export const hasScenes = () => current() !== undefined;
/** Vrai quand une fête attend la fermeture du panneau « Livre terminé ! ». */
export const willCelebrate = () => hasScenes() && !isCalm();

/** Le nouvel écran est en place, sous la copie de l'ancien. */
export function playPassage() {
  const passage = takePassage();
  const scenes = current();
  if (passage && scenes) void perform(() => scenes[passage.kind](passage), false);
}
let welcomed: string | undefined;
export function welcome() {
  const { theme } = document.documentElement.dataset;
  const scenes = current();
  if (theme === welcomed || !one('.home .shelves')) return;
  welcomed = theme;
  // Le retour d'une fiche a déjà sa scène.
  if (scenes && !isCalm() && !inPassage()) void perform(scenes.arrive);
}
export function celebrate() {
  const scenes = current();
  if (scenes && !isCalm()) void perform(scenes.finish);
}
/** Un appui à côté des livres et des boutons. */
export function touchDecor(el: Element, x: number, y: number) {
  const scenes = current();
  if (scenes && !isCalm() && !el.closest('a, button, input, .search, .reminder, .list')) void perform(() => scenes.touch(el, x, y));
}
