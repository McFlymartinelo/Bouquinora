import { useSyncExternalStore } from 'react';
import { ApiError, getJson, OfflineError, post, send } from './api';
import type { LocalAccount } from './db';
import { library, onChange, reload } from './store';
import { hasUnsent, syncBooks } from './sync';

interface State {
  /** Compte dont les livres sont sur ce téléphone, même sans connexion. */
  account: LocalAccount | null;
  sync: 'idle' | 'busy' | 'offline' | 'expired' | 'full' | 'failed';
}
let state: State = { account: null, sync: 'idle' };
const listeners = new Set<() => void>();
function publish(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((notify) => notify());
}
export const useAccount = () => useSyncExternalStore((notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
}, () => state);

/** Une seule opération sur le compte à la fois, toutes fenêtres comprises. */
const alone = <T>(work: () => Promise<T>): Promise<T> => navigator.locks.request('bouquinora-compte', work) as Promise<T>;

async function run() {
  const db = await library();
  if (!(await db.get('account', 'me'))) return;
  publish({ sync: 'busy' });
  let changed = false;
  try {
    changed = await syncBooks(db, send);
    const account = await db.get('account', 'me');
    if (account) {
      const next = { ...account, syncedAt: Date.now() };
      await db.put('account', next, 'me');
      publish({ account: next, sync: 'idle' });
    }
  } catch (error) {
    // Une partie des livres a pu arriver avant l'échec.
    changed = true;
    if (error instanceof ApiError && error.status === 401) publish({ sync: 'expired' });
    else if (error instanceof ApiError && error.code === 'full') publish({ sync: 'full' });
    else if (error instanceof OfflineError || (error instanceof ApiError && [429, 502, 503].includes(error.status))) publish({ sync: 'offline' });
    else {
      console.error(error);
      publish({ sync: 'failed' });
    }
  }
  if (changed) await reload();
}
export const syncNow = () => alone(run);

let timer: ReturnType<typeof setTimeout> | undefined;
export async function startAccount() {
  onChange(() => {
    clearTimeout(timer);
    if (state.account) timer = setTimeout(() => void syncNow(), 2000);
  });
  document.addEventListener('visibilitychange', () => void refresh());
  window.addEventListener('online', () => void syncNow());
  await refresh();
}
/** Le compte a pu changer dans une autre fenêtre. */
async function refresh() {
  try {
    publish({ account: (await (await library()).get('account', 'me')) ?? null });
    if (state.account) await syncNow();
  } catch (error) {
    // Base illisible : l'écran principal l'explique déjà.
    console.error(error);
  }
}

export interface ServerStatus { reset: boolean; contact: string | null }
export const serverStatus = () => getJson<ServerStatus>(send('api/status'));

/** Le téléphone contient les livres d'un autre compte. */
export class OtherAccountError extends Error {}

type Credentials = { email: string; password: string };
/** Ouvre la session, puis relie les livres du téléphone au compte. */
const enter = (path: string, body: unknown) => alone(async () => {
  const db = await library();
  const local = await db.get('account', 'me');
  const { account } = await getJson<{ account: { id: string; email: string } }>(send(path, post(body)));
  // Même adresse, compte recréé : les livres du téléphone y sont renvoyés en entier.
  const renewed = local && local.id !== account.id && local.email === account.email;
  if (local && local.id !== account.id && !renewed) {
    await send('api/logout', post({})).catch(() => {});
    throw new OtherAccountError(local.email);
  }
  const next: LocalAccount = local && !renewed ? local : { ...account, cursor: 0, syncedAt: 0 };
  const tx = db.transaction(['account', 'sync'], 'readwrite');
  await Promise.all([tx.objectStore('account').put(next, 'me'), renewed ? tx.objectStore('sync').clear() : undefined, tx.done]);
  publish({ account: next });
  void navigator.storage?.persist?.().catch(() => false);
  await run();
});
export const signUp = (body: Credentials) => enter('api/signup', body);
export const logIn = (body: Credentials) => enter('api/login', body);
export const resetPassword = (code: string, password: string) => enter('api/reset', { code, password });
export const forgotPassword = (email: string) => send('api/forgot', post({ email }));
export const changePassword = (password: string, next: string) => alone(() => send('api/password', post({ password, next })));

async function forget(withBooks: boolean) {
  const db = await library();
  const tx = db.transaction(['books', 'covers', 'sync', 'account', 'meta'], 'readwrite');
  await Promise.all([tx.objectStore('sync').clear(), tx.objectStore('account').clear(),
    ...(withBooks ? [tx.objectStore('books').clear(), tx.objectStore('covers').clear(), tx.objectStore('meta').clear()] : []), tx.done]);
  publish({ account: null, sync: 'idle' });
  await reload();
}
/** Retire les livres du téléphone, seulement quand le compte les a tous. Répond faux sinon. */
export const logOut = () => alone(async () => {
  await run();
  if (state.sync !== 'idle' || await hasUnsent(await library())) return false;
  await send('api/logout', post({}));
  await forget(true);
  return true;
});
/** Oublie le compte sans rien effacer, par exemple s'il a été supprimé ailleurs. */
export const detach = () => alone(() => forget(false));
/** Efface le compte du serveur. Les livres restent sur ce téléphone. */
export const deleteAccount = (password: string) => alone(async () => {
  await send('api/delete-account', post({ password }));
  await forget(false);
});

/** Ce qu'il faut faire, en clair. */
export function explain(error: unknown): string {
  if (error instanceof OtherAccountError) return `Ce téléphone contient les livres du compte ${error.message}. Pour en utiliser un autre, touchez d’abord « Continuer sans compte ».`;
  if (error instanceof OfflineError) return 'Internet ne répond pas. Vérifiez votre connexion, puis réessayez.';
  const texts: Record<string, string> = {
    bad_email: 'Cette adresse e-mail contient une erreur. Vérifiez-la, par exemple marie@orange.fr.',
    short_password: 'Ce mot de passe est trop court. Il faut au moins 10 caractères.',
    bad_password: 'Écrivez votre mot de passe.',
    exists: 'Un compte existe déjà avec cette adresse. Touchez « Se connecter ».',
    signup_closed: 'Il n’y a plus de place pour un nouveau compte. L’application marche aussi sans compte.',
    bad_credentials: 'L’adresse ou le mot de passe n’est pas le bon. Vérifiez les deux, puis réessayez.',
    bad_code: 'Ce lien a déjà servi ou il est trop ancien. Demandez-en un nouveau.',
    too_many: 'Il y a eu trop d’essais. Attendez un quart d’heure, puis réessayez.',
  };
  const known = error instanceof ApiError ? texts[error.code] : undefined;
  if (!known) console.error(error);
  return known ?? 'Cela n’a pas marché. Réessayez dans quelques minutes.';
}
