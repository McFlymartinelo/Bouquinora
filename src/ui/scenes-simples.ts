import { backToShelf, bookLink, burst, domino, fly, grow, middle, OUT, PETAL, type Piece, px, rand, range, ring, type Scenes, SPRING, sway } from './gestures';
import { all, box, inView, one, type Passage, play, put, shield, wait } from './motion';

/* Les scènes de Librairie, Étagères en bois, Page blanche et Lavande : leur page ne change pas, seuls les passages s'animent. */
const books = () => all('.home .covers > li').filter(inView);
const dots = (x: number, y: number, n: number, colors: string[], far: number, fall: number, duration: number) =>
  burst(x, y, n, (i) => ['fx-dot', { background: colors[i % colors.length]!, width: px(rand(4, 9)) }], far, fall, duration);
const fade = (el: Element) => play(el, [{ opacity: 1 }, { opacity: 0 }], 200);
/** Couvre l'écran, change de page, puis découvre : la même scène à l'aller et au retour. */
const curtain = (scene: (passage: Passage) => Promise<unknown>) => ({ open: scene, close: scene });

/* ---------- Librairie ---------- */
const board = (small = false) => put(small ? 'fx-board small' : 'fx-board', {}, '<div><svg viewBox="0 0 200 50"><path d="M30 50L100 6l70 44" stroke="#8F7A5E" stroke-width="3" fill="none"/><circle cx="100" cy="6" r="6" fill="#C4761B"/></svg><div class="fx-flip"><b>Fermé</b><b>Ouvert</b></div></div>');

export const librairie: Scenes = {
  async arrive() {
    const free = shield();
    const shown = books();
    const blind = put('fx-blind', {}, '<div class="fx-cloth"></div><div class="fx-hem"></div>');
    const sign = board();
    await wait(400);
    await play(sign.querySelector('.fx-flip'), [{ transform: 'rotateY(0)' }, { transform: 'rotateY(180deg)' }], 480, 0, { easing: SPRING });
    await wait(200);
    free();
    void play(sign, [{ transform: 'none' }, { transform: 'translateY(-100vh)' }], 600);
    shown.forEach((el, i) => void play(el, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 260 + i * 40));
    await play(blind, [{ transform: 'none' }, { transform: 'translateY(-106%)' }], 720);
  },
  async open({ copy, id, reveal }) {
    const cover = bookLink(copy, id)?.querySelector<HTMLElement>('.cover');
    if (!cover) return fade(copy);
    const from = box(cover);
    const w = Math.min(210, innerWidth * 0.54);
    const h = w * 1.5;
    const [x, y] = [(innerWidth - w) / 2, (innerHeight - h) / 2 - 20];
    const book = put('fx-book', { left: px(x), top: px(y), width: px(w), height: px(h) }, '<div class="fx-leaflet"></div><div class="fx-lid"><div></div><div class="fx-lining"></div></div>');
    const lid = book.querySelector('.fx-lid')!;
    lid.firstElementChild!.append(cover.cloneNode(true));
    cover.style.visibility = 'hidden';
    void play(copy, [{ opacity: 1 }, { opacity: 0.12 }], 400);
    // Sous la copie qui pâlit, la fiche ne doit pas encore se voir.
    const paper = put('fx-full', { background: 'var(--bg)' });
    copy.before(paper);
    const [cx, cy] = middle(from);
    await play(book, [{ transform: `translate(${cx - x - w / 2}px, ${cy - y - h / 2}px) scale(${from.w / w})` }, { transform: 'none' }], 420);
    void play(book, [{ transform: 'none' }, { transform: 'translateX(26%)' }], 520);
    await play(lid, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-168deg)' }], 540);
    void play(lid, [{ opacity: 1 }, { opacity: 0 }], 240);
    await play(book, [{ transform: 'translateX(26%)' }, { transform: `translateY(20px) scale(${Math.max(innerWidth / w, innerHeight / h) * 1.35})` }], 340, 0, { easing: 'cubic-bezier(.5, 0, .8, .5)' });
    paper.remove();
    reveal();
    await play(book, [{ opacity: 1 }, { opacity: 0 }], 240);
  },
  close: backToShelf,
  async finish() {
    const band = one('.sign.band');
    if (!band) return;
    scrollTo({ top: 0, behavior: 'instant' });
    await play(band, [{ clipPath: 'inset(-4px 104% -4px -4px)' }, { clipPath: 'inset(-4px)' }], 560, 200);
    await play(one('.hero .signed'), [{ transform: 'none' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 260);
    const [x, y] = middle(box(band));
    await dots(x, y, 12, ['#C4761B', '#1D4A3C'], 100, 40, 700);
  },
  async touch() {
    const hung = one('.shop-sign');
    if (hung && inView(hung)) return play(hung, [0, 22, -17, 11, -6, 0].map((turn) => ({ transform: `rotate(${turn}deg)`, easing: 'ease-in-out' })), 1700);
    const sign = board(true);
    await play(sign, [{ transform: 'translateY(-260px)' }, { transform: 'none' }], 480, 0, { easing: SPRING });
    await play(sign.firstElementChild, [0, 13, -10, 6, -3, 0].map((turn) => ({ transform: `rotate(${turn}deg)`, easing: 'ease-in-out' })), 1400);
    await play(sign, [{ transform: 'none' }, { transform: 'translateY(-260px)' }], 340);
  },
};

/* ---------- Étagères en bois ---------- */
async function doors({ reveal }: Passage) {
  const cupboard = put('fx-doors', {}, '<div><i></i></div><div><i></i></div>');
  const [left, right] = [...cupboard.children];
  const shut: KeyframeAnimationOptions = { easing: 'cubic-bezier(.5, 0, .9, .6)' };
  await Promise.all([play(left, [{ transform: 'rotateY(-105deg)' }, { transform: 'rotateY(0)' }], 420, 0, shut), play(right, [{ transform: 'rotateY(105deg)' }, { transform: 'rotateY(0)' }], 420, 40, shut)]);
  reveal();
  await play(cupboard, [{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }], 140);
  await Promise.all([play(left, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-108deg)' }], 580), play(right, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(108deg)' }], 580, 50)]);
}
export const bois: Scenes = {
  async arrive() {
    await Promise.all(all('.home .shelf').map(async (shelf, row) => {
      const fallen = [...shelf.querySelectorAll('.covers > li')].filter(inView);
      if (!fallen.length) return;
      const falls = fallen.map((el, i) => play(el, [{ transform: 'translateY(-150px) rotate(-5deg)', opacity: 0, easing: 'cubic-bezier(.5, 0, 1, .7)' }, { transform: 'none', opacity: 1, offset: 0.6 },
        { transform: 'translateY(-9px) rotate(1.5deg)', opacity: 1, offset: 0.78 }, { transform: 'none', opacity: 1 }], 560, row * 220 + i * 90));
      await wait(row * 220 + 336);
      void play(shelf.querySelector('.plank'), ['none', 'translateY(5px)', 'translateY(-2px)', 'none'].map((transform) => ({ transform })), 340);
      const { x, y, w } = box(shelf.querySelector('.plank')!);
      void dots(x + Math.min(w / 2, fallen.length * 56), y, 12, ['#D9B98A'], 90, 4, 500);
      await Promise.all(falls);
    }));
  },
  ...curtain(doors),
  async finish() {
    const plaque = one('.sign.plaque');
    if (!plaque) return;
    scrollTo({ top: 0, behavior: 'instant' });
    const { x, y, w } = box(plaque);
    void play(plaque.querySelector('b'), [{ clipPath: 'inset(-10% 100% -10% 0)' }, { clipPath: 'inset(-10% 0 -10% 0)' }], 700, 700);
    for (const i of range(6)) void play(put('fx-steam', { left: px(x + w / 2 - 34 + i * 8), top: px(y + 126) }), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'translateY(-26px)', opacity: 0.55 }, { transform: 'translateY(-64px) scale(1.7)', opacity: 0 }], 1000, 740 + i * 100);
    await play(plaque, [{ transform: 'translateY(-420px)' }, { transform: 'none' }], 440, 100, { easing: 'cubic-bezier(.5, 0, .8, 1.3)' });
    await play(plaque, [0, 9, -7, 4, -2, 0].map((turn) => ({ transform: `rotate(${turn}deg)`, transformOrigin: '50% 80px', easing: 'ease-in-out' })), 1700);
  },
  async touch(el, x) {
    const row = [...(el.closest('.shelf')?.querySelectorAll('.covers > li') ?? [])];
    const away = row.map((item) => Math.abs(middle(box(item))[0] - x));
    await domino(row, away.indexOf(Math.min(...away)));
  },
};

/* ---------- Page blanche ---------- */
/** L'écran quitté se tourne comme une page, vers la gauche à l'aller, vers la droite au retour. */
async function turnPage({ copy, kind, reveal }: Passage) {
  const back = kind === 'close';
  const side = back ? 1 : -1;
  const stage = put(back ? 'fx-turn to-right' : 'fx-turn', {}, '<div><div class="fx-shade"></div></div>');
  const sheet = stage.firstElementChild as HTMLElement;
  sheet.style.transformOrigin = back ? '100% 50%' : '0 50%';
  sheet.prepend(copy);
  void play(sheet.querySelector('.fx-shade'), [{ opacity: 0 }, { opacity: 1 }], 700);
  await play(sheet, [{ transform: 'rotateY(0) skewY(0)' }, { transform: `rotateY(${side * 70}deg) skewY(${side * 5}deg)`, offset: 0.7 }, { transform: `rotateY(${side * 95}deg) skewY(0)` }], 700);
  reveal();
}
export const page: Scenes = {
  async arrive() {
    const shown = books();
    all('.home .shelf-head h2').forEach((el, i) => void play(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 460, i * 160));
    all('.home .plank').forEach((el, i) => void play(el, ['scaleX(0)', 'none'].map((transform) => ({ transform, transformOrigin: '0 50%' })), 640, 180 + i * 160));
    await Promise.all(shown.map((el, i) => play(el, [{ clipPath: 'inset(100% 0 0)' }, { clipPath: 'inset(0)' }], 380, 480 + i * 60, { easing: OUT })));
    await wait(200);
  },
  ...curtain(turnPage),
  async finish() {
    const [loop, tick] = all('.sign.ink path');
    scrollTo({ top: 0, behavior: 'instant' });
    void play(loop, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 700, 150);
    await play(tick, [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.9, opacity: 1, offset: 0.1 }, { strokeDashoffset: 0, opacity: 1 }], 260, 880);
  },
  touch: (_, x, y) => Promise.all([ring(x, y, 'var(--ink)'),
    play(put('fx-drop', { left: px(x), top: px(y) }), [{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 0.8 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], 800)]),
};

/* ---------- Lavande ---------- */
const MAUVES = ['#8E6BD6', '#C3AAF5', '#7A55C7'];
const BEE = '<svg viewBox="-20 -16 40 32"><g class="fx-wing"><ellipse cx="-3" cy="-9" rx="6" ry="8" fill="#fff" stroke="#8F7FAD"/><ellipse cx="6" cy="-9" rx="6" ry="8" fill="#fff" stroke="#8F7FAD"/></g><ellipse cx="1" cy="2" rx="13" ry="8.5" fill="#F7C531"/><path d="M-4-5V9M3-6V10" stroke="#2A1B45" stroke-width="4"/><circle cx="11" cy="0" r="1.6" fill="#2A1B45"/></svg>';
const petal = (i: number): Piece => ['fx-petal', {}, PETAL(MAUVES[i % 3]!)];
const shiver = () => sway(all('.bouquet .sprig'), 9, (_, i) => i * 70);

async function waves({ reveal }: Passage) {
  const all3 = ['#CDB8F7', '#A98AE8', '#7A55C7'].map((color) => put('fx-wave', { '--mauve': color }));
  range(12).forEach((i) => void fly(PETAL(MAUVES[i % 3]!), rand(10, 18), [[rand(0, innerWidth), innerHeight + 40], [rand(0, innerWidth), innerHeight * 0.5], [rand(0, innerWidth), -60]], 1100, i * 45));
  await Promise.all(all3.map((el, i) => play(el, [{ transform: 'translateY(112%)' }, { transform: 'none' }], 420, i * 80)));
  reveal();
  await Promise.all(all3.reverse().map((el, i) => play(el, [{ transform: 'none' }, { transform: 'translateY(-112%)' }], 460, i * 80)));
}
export const lavande: Scenes = {
  async arrive() {
    const sprigs = all('.bouquet .sprig');
    grow(sprigs, 0);
    for (const sprig of sprigs) sprig.querySelectorAll('.bud').forEach((bud, i) => void play(bud, [{ opacity: 0 }, { opacity: 1 }], 200, 420 + i * 60));
    books().forEach((el, i) => void play(el, [{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 200 + i * 50));
    const { x, y } = box(one('.bouquet')!);
    const visit = fly(BEE, 30, [[-40, 260], [innerWidth * 0.23, 170], [innerWidth * 0.41, 230], [x + 20, y + 6], [x + 26, y + 2], [x + 20, y + 8], [innerWidth + 40, -40]], 3600, 300);
    await wait(1300);
    void shiver();
    await visit;
  },
  ...curtain(waves),
  async finish() {
    const sprig = one('.sign.mark .sprig');
    if (!sprig) return;
    scrollTo({ top: 0, behavior: 'instant' });
    sprig.querySelectorAll('.bud').forEach((bud, i) => void play(bud, [{ opacity: 0 }, { opacity: 1 }], 220, 560 + i * 90));
    await play(sprig, [{ transform: 'translateY(-150px)' }, { transform: 'none' }], 520, 150, { easing: OUT });
    await wait(750);
    const { x, y, w } = box(sprig);
    await burst(x + w / 2, y + 40, 16, petal, 150, 130, 1300);
  },
  touch: (_, x, y) => Promise.all([shiver(), burst(x, y, 13, petal, 130, -90, 1300)]),
};
