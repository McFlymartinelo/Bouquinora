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

const KEY = 'bouquinora-theme';
const root = document.documentElement;
const listeners = new Set<() => void>();
const current = (): Theme => [...THEMES, ...SCENES].find((t) => t.id === root.dataset.theme)?.id ?? 'librairie';

/** Accorde la barre du téléphone au fond de l'écran. */
function paintBar() {
  const style = getComputedStyle(root);
  const color = (style.getPropertyValue('--barre') || style.getPropertyValue('--bg')).trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function setTheme(theme: Theme) {
  root.dataset.theme = theme;
  paintBar();
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Stockage refusé : le thème vaut jusqu'à la fermeture.
  }
  listeners.forEach((notify) => notify());
}

export const useTheme = () =>
  useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, current);

export function startTheme() {
  root.dataset.theme = current();
  paintBar();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintBar);
}
