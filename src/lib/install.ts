import { useSyncExternalStore } from 'react';

/** Proposition d'installation de Chrome. Elle peut arriver avant l'affichage : ce fichier est chargé dès le départ. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
let offer: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((notify) => notify());

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  offer = event as InstallEvent;
});
window.addEventListener('appinstalled', () => {
  installed = true;
  publish();
});

export const useInstalled = () => useSyncExternalStore((notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
}, () => installed || matchMedia('(display-mode: standalone)').matches);

/** Ouvre la fenêtre d'installation de Chrome. Faux si Chrome ne la propose pas : il faut alors expliquer comment faire. */
export function askInstall() {
  if (!offer) return false;
  // Une proposition ne sert qu'une fois.
  void offer.prompt().catch(() => {});
  offer = null;
  return true;
}
