import { useSyncExternalStore } from 'react';

/** Les couleurs de chaque thème, claires et sombres, sont dans themes.css. */
export const THEMES = [
  { id: 'librairie', label: 'Librairie', hint: 'Crème et vert' },
  { id: 'bois', label: 'Étagères en bois', hint: 'Chaud, comme un meuble' },
  { id: 'page', label: 'Page blanche', hint: 'Simple et net' },
  { id: 'lavande', label: 'Lavande', hint: 'Doux et arrondi' },
] as const;
export type Theme = (typeof THEMES)[number]['id'];

const KEY = 'bouquinora-theme';
const root = document.documentElement;
const listeners = new Set<() => void>();
const current = (): Theme => THEMES.find((t) => t.id === root.dataset.theme)?.id ?? 'librairie';

/** Accorde la barre du téléphone au fond de l'écran. */
function paintBar() {
  const color = getComputedStyle(root).getPropertyValue('--bg').trim();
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
