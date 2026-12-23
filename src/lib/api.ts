/** Internet ou le serveur ne répond pas : rien n'est perdu, on réessaiera. */
export class OfflineError extends Error {}
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
export type Send = (path: string, init?: RequestInit) => Promise<Response>;

/** Adresse relative : l'application marche aussi dans un sous-dossier. */
export const send: Send = async (path, init) => {
  let res: Response;
  try {
    res = await fetch(path, { ...init, signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new OfflineError();
  }
  if (res.ok) return res;
  const code = await res.json().then((body: { error?: string }) => body.error, () => undefined);
  // Une réponse qui ne vient pas de Bouquinora : tunnel arrêté, ou page de connexion d'un Wi-Fi public.
  if (!code) throw new OfflineError();
  throw new ApiError(res.status, code);
};
export async function getJson<T>(run: Promise<Response>): Promise<T> {
  try {
    return await (await run).json() as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new OfflineError();
  }
}
export const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
