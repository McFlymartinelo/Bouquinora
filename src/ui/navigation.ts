import { type To, useLocation, useNavigate, useSearchParams } from 'react-router';

/** Position dans l'historique de l'application, tenue par react-router. */
const depth = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

/** Comme le bouton retour du téléphone, sans jamais sortir de l'application. */
export function useBack() {
  const navigate = useNavigate();
  return (steps = 1) => (depth() >= steps ? navigate(-steps) : navigate('/', { replace: true }));
}

/**
 * Quitte un parcours de plusieurs écrans : les `steps` derniers disparaissent de l'historique
 * et `to` prend leur place. Le bouton retour ne repasse donc pas par un ajout terminé.
 */
export function useLeave() {
  const navigate = useNavigate();
  return (steps: number, to: To, state?: unknown) => {
    const land = () => navigate(to, { replace: true, state });
    if (!steps || depth() < steps) return land();
    window.addEventListener('popstate', () => setTimeout(land), { once: true });
    navigate(-steps);
  };
}

/** Panneau rangé dans l'adresse : le bouton retour le ferme. */
export function usePanel(name: string) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const url = (panel: string | null) => {
    const next = new URLSearchParams(params);
    if (panel) next.set('panneau', panel);
    else next.delete('panneau');
    return { search: next.toString() };
  };
  return {
    open: params.get('panneau') === name,
    show: () => navigate(url(name), { state: { panel: true } }),
    hide: () => ((state as { panel?: boolean } | null)?.panel ? navigate(-1) : navigate(url(null), { replace: true })),
  };
}
