import { useSyncExternalStore } from 'react';

/** Les couleurs de chaque thème, claires et sombres, sont dans themes.css. */
export const THEMES = [
  { id: 'librairie', label: 'Librairie', hint: 'Crème et vert' },
  { id: 'bois', label: 'Étagères en bois', hint: 'Chaud, comme un meuble' },
  { id: 'page', label: 'Page blanche', hint: 'Simple et net' },
  { id: 'lavande', label: 'Lavande', hint: 'Doux et arrondi' },
] as const;
/** Ambiances : en plus des couleurs, elles changent les formes et la façon de montrer les livres. */
export const SCENES = [
  { id: 'salon', label: 'Le salon', hint: 'Une vraie bibliothèque' },
  { id: 'format', label: 'Grand format', hint: 'De grandes couleurs' },
  { id: 'fichier', label: 'Le fichier', hint: 'Fiches et tampons' },
  { id: 'jardin', label: 'Le jardin', hint: 'Une fleur par livre lu' },
  { id: 'noel', label: 'Noël', hint: 'Un sapin décoré de vos livres' },
] as const;
export type Scene = (typeof SCENES)[number]['id'];
export type Theme = (typeof THEMES)[number]['id'] | Scene;
export const isScene = (theme: Theme): theme is Scene => SCENES.some(({ id }) => id === theme);

/** Clair ou sombre : comme le téléphone, ou toujours pareil. */
export type Mode = 'auto' | 'clair' | 'sombre';

const KEYS = { theme: 'bouquinora-theme', mode: 'bouquinora-mode', decors: 'bouquinora-decors', sons: 'bouquinora-sons' } as const;
const root = document.documentElement;
const listeners = new Set<() => void>();
export const currentTheme = (): Theme => [...THEMES, ...SCENES].find((t) => t.id === root.dataset.theme)?.id ?? 'librairie';

function read(key: keyof typeof KEYS) {
  try {
    return localStorage.getItem(KEYS[key]);
  } catch {
    return null;
  }
}
function keep(key: keyof typeof KEYS, value: string) {
  try {
    localStorage.setItem(KEYS[key], value);
  } catch {
    // Stockage refusé : le choix vaut jusqu'à la fermeture.
  }
}
const stored = read('mode');
let mode: Mode = stored === 'clair' || stored === 'sombre' ? stored : 'auto';
/** Coupés tant qu'on ne les demande pas. */
let sound = read('sons') === 'actives';
export const isSoundOn = () => sound;

/** Accorde la barre du téléphone au fond de l'écran. */
function paintBar() {
  const style = getComputedStyle(root);
  const color = (style.getPropertyValue('--barre') || style.getPropertyValue('--bg')).trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
function paint() {
  root.toggleAttribute('data-nuit', mode === 'sombre' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
  paintBar();
  listeners.forEach((notify) => notify());
}

export function setTheme(theme: Theme) {
  root.dataset.theme = theme;
  keep('theme', theme);
  paint();
}
export function setMode(next: Mode) {
  mode = next;
  keep('mode', next);
  paint();
}
export function setCalm(calm: boolean) {
  root.toggleAttribute('data-calme', calm);
  keep('decors', calm ? 'calmes' : 'animes');
  paint();
}
export function setSound(on: boolean) {
  sound = on;
  keep('sons', on ? 'actives' : 'coupes');
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useTheme = () => useSyncExternalStore(subscribe, currentTheme);
export const useMode = () => useSyncExternalStore(subscribe, () => mode);
/** Vrai quand l'écran est en sombre, quelle qu'en soit la raison. */
export const useNight = () => useSyncExternalStore(subscribe, () => root.hasAttribute('data-nuit'));
export const useCalm = () => useSyncExternalStore(subscribe, () => root.hasAttribute('data-calme'));
export const useSound = () => useSyncExternalStore(subscribe, isSoundOn);

export function startTheme() {
  root.dataset.theme = currentTheme();
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
}
