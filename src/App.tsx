import { useEffect, useLayoutEffect, useRef } from 'react';
import { createHashRouter, Link, NavLink, Outlet, RouterProvider, ScrollRestoration, useLocation } from 'react-router';
import { useAccount } from './lib/account';
import { useLibrary } from './lib/store';
import { AccountPage, ForgotPage, LoginPage, PrivacyPage, ResetPage, SignUpPage } from './pages/Account';
import { ChoicePage, IsbnPage, ManualPage, SearchPage } from './pages/Add';
import { BookPage, EditPage } from './pages/BookPage';
import { Home } from './pages/Home';
import { LoansPage } from './pages/Loans';
import { ReadingPage } from './pages/Reading';
import { ScanPage } from './pages/ScanPage';
import { BackupsPage } from './pages/Backups';
import { DisplayPage } from './pages/Display';
import { AboutPage, GuidePage } from './pages/Help';
import { Settings } from './pages/Settings';
import { ShelfPage } from './pages/ShelfPage';
import { Icon, type IconName } from './ui/Icon';
import { watch } from './ui/motion';
import { usePanel } from './ui/navigation';
import { Button, Message, Sheet } from './ui/parts';
import { hasScenes, playPassage } from './ui/scenes';
import { arrivalSound, playSound } from './ui/sounds';

function Layout() {
  const { books, status, saveFailed } = useLibrary();
  const { pathname } = useLocation();
  const { sync } = useAccount();
  const add = usePanel('ajouter');
  useLayoutEffect(playPassage, [pathname]);
  // Un son par changement d'écran, jamais à l'ouverture de l'application.
  const from = useRef(pathname);
  useEffect(() => {
    if (from.current === pathname) return;
    from.current = pathname;
    void playSound(arrivalSound(pathname, books));
  }, [pathname]);
  if (status === 'loading') return <p role="status" className="opening">Ouverture de vos livres…</p>;
  if (status === 'error')
    return (
      <main className="page"><Message icon="info" title="Vos livres ne s’ouvrent pas" actions={<Button onClick={() => location.reload()}>Réessayer</Button>}>
        <p>Fermez toutes les fenêtres de Bouquinora, puis rouvrez l’application. Ne la désinstallez pas : vos livres seraient effacés.</p></Message></main>
    );
  const busy = pathname.startsWith('/ajouter') || pathname.endsWith('/modifier') || pathname.startsWith('/compte') || pathname === '/confidentialite';
  return (
    <>
      {saveFailed && <p role="alert" className="failure">Le dernier changement n’a pas été enregistré. Libérez un peu de place sur le téléphone, puis recommencez.</p>}
      {sync === 'expired' && pathname === '/' && <p className="notice problem"><Icon name="info" /><span>Votre compte est déconnecté. <Link to="/compte/connexion">Se reconnecter</Link></span></p>}
      <Outlet />
      {!busy && (
        <nav className="nav" aria-label="Menu">
          <NavLink to="/" end className={() => (pathname.startsWith('/reglages') ? '' : 'active')} aria-current={pathname === '/' ? 'page' : undefined}><Icon name="shelf" />Mes livres</NavLink>
          <button type="button" className="nav-add" onClick={add.show}><Icon name="plus" />Ajouter</button>
          <NavLink to="/reglages"><Icon name="settings" />Réglages</NavLink>
        </nav>
      )}
      {add.open && !busy && (
        <Sheet title="Ajouter un livre" onClose={add.hide}>
          <Way to="/ajouter/scanner" icon="scan" title="Scanner le code-barres" hint="Il est au dos du livre" main />
          <Way to="/ajouter/chercher" icon="search" title="Chercher un livre" hint="Par titre, auteur ou numéro ISBN" />
          <Way to="/ajouter/manuel" icon="pen" title="Remplir la fiche moi-même" hint="Pour un livre introuvable" />
          <Button look="text" onClick={add.hide}>Annuler</Button>
        </Sheet>
      )}
      <ScrollRestoration />
    </>
  );
}
/** Remplace le panneau dans l'historique : le retour mène à l'écran d'avant. */
const Way = ({ to, icon, title, hint, main }: { to: string; icon: IconName; title: string; hint: string; main?: boolean }) => (
  <Link to={to} replace className={main ? 'choice first' : 'choice'}><Icon name={icon} size={30} /><span><b>{title}</b><small>{hint}</small></span><Icon name="next" size={20} /></Link>
);

const Crash = () => (
  <main className="page"><Message icon="info" title="Un problème est survenu" actions={<Button onClick={() => location.replace('./')}>Rouvrir Bouquinora</Button>}>
    <p>Vos livres sont toujours enregistrés sur ce téléphone.</p></Message></main>
);

// L'adresse après # fonctionne sur tous les hébergements gratuits, sans réglage.
const router = createHashRouter([{
  element: <Layout />, errorElement: <Crash />,
  children: [
    { path: '/', element: <Home /> },
    { path: '/etagere/:shelf', element: <ShelfPage /> },
    { path: '/lectures', element: <ReadingPage /> },
    { path: '/prets', element: <LoansPage /> },
    { path: '/livre/:id', element: <BookPage /> },
    { path: '/livre/:id/modifier', element: <EditPage /> },
    { path: '/ajouter/scanner', element: <ScanPage /> },
    { path: '/ajouter/isbn/:isbn', element: <IsbnPage /> },
    { path: '/ajouter/chercher', element: <SearchPage /> },
    { path: '/ajouter/choix', element: <ChoicePage /> },
    { path: '/ajouter/manuel', element: <ManualPage /> },
    { path: '/reglages', element: <Settings /> },
    { path: '/reglages/affichage', element: <DisplayPage /> },
    { path: '/reglages/sauvegardes', element: <BackupsPage /> },
    { path: '/reglages/mode-emploi', element: <GuidePage /> },
    { path: '/reglages/a-propos', element: <AboutPage /> },
    { path: '/compte', element: <AccountPage /> },
    { path: '/compte/creer', element: <SignUpPage /> },
    { path: '/compte/connexion', element: <LoginPage /> },
    { path: '/compte/oublie', element: <ForgotPage /> },
    { path: '/compte/nouveau', element: <ResetPage /> },
    { path: '/confidentialite', element: <PrivacyPage /> },
    { path: '*', element: <Home /> },
  ],
}]);
watch(router, hasScenes);
export const App = () => <RouterProvider router={router} />;
