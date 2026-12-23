import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAccount } from '../lib/account';
import { plural, SHELF_LABEL, SHELVES } from '../lib/book';
import { searchBooks, sortBooks } from '../lib/search';
import { needsBackup, snoozeReminder, useLibrary } from '../lib/store';
import { Icon } from '../ui/Icon';
import { useBack } from '../ui/navigation';
import { BookRow, ButtonLink, Cover, Logo } from '../ui/parts';

export function Home() {
  const library = useLibrary();
  const { books } = library;
  const { account } = useAccount();
  const [params] = useSearchParams();
  const url = params.get('q') ?? '';
  const [query, setQuery] = useState(url);
  const sent = useRef(url);
  const navigate = useNavigate();
  const back = useBack();
  const { state } = useLocation();
  // Le bouton retour change l'adresse sans passer par le champ.
  useEffect(() => {
    if (url !== sent.current) setQuery(url);
    sent.current = url;
  }, [url]);

  function type(text: string) {
    setQuery(text);
    const from = sent.current;
    sent.current = text;
    if (!text && (state as { typing?: boolean } | null)?.typing) return back();
    // La première lettre crée une étape : le bouton retour referme la recherche.
    navigate({ search: text ? new URLSearchParams({ q: text }).toString() : '' }, { replace: Boolean(from), state: { typing: true }, preventScrollReset: true });
  }

  if (!books.length)
    return (
      <main className="page">
        <Logo />
        <div className="message">
          <span className="message-icon"><Icon name="shelf" size={40} /></span>
          <h1 className="title">Vos étagères vous attendent</h1>
          <p>Prenez un livre près de vous et scannez le code-barres au dos.</p>
          <div className="stack actions">
            <ButtonLink to="/ajouter/scanner" icon="scan">Ajouter mon premier livre</ButtonLink>
            {!account && <ButtonLink to="/compte/connexion" look="alt">J’ai déjà un compte</ButtonLink>}
            <ButtonLink to="/reglages" look="text" icon="load">J’ai déjà une sauvegarde</ButtonLink>
          </div>
        </div>
      </main>
    );

  const found = searchBooks(books, query);
  return (
    <main className="page">
      <h1 className="hidden">Mes livres</h1>
      <Logo />
      <div className="search">
        <Icon name="search" />
        <input type="search" aria-label="Chercher dans mes livres" placeholder="Chercher dans mes livres" enterKeyHint="search" autoComplete="off"
          value={query} onChange={(event) => type(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
        {query && <button type="button" aria-label="Effacer la recherche" onClick={() => type('')}><Icon name="close" /></button>}
      </div>
      {query.trim() ? (
        <>
          <p role="status" className="soft">
            {found.length ? `${plural(found.length, 'livre')} ${found.length > 1 ? 'trouvés' : 'trouvé'} dans ma bibliothèque` : 'Aucun livre de ma bibliothèque ne correspond.'}
          </p>
          {found.length > 0 && <ul className="list">{found.map((book) => <li key={book.id}><BookRow book={book} /></li>)}</ul>}
          <ButtonLink to={`/ajouter/chercher?${new URLSearchParams({ q: query.trim() })}`} look="alt" icon="search">Chercher un nouveau livre</ButtonLink>
        </>
      ) : (
        <>
          {needsBackup({ ...library, backupAt: Math.max(library.backupAt, account?.syncedAt ?? 0) }) && (
            <div className="reminder">
              <Icon name="info" />
              <p><b>Pensez à sauvegarder vos livres</b><Link to="/reglages">Sauvegarder</Link></p>
              <button type="button" aria-label="Me le rappeler plus tard" onClick={() => void snoozeReminder()}><Icon name="close" /></button>
            </div>
          )}
          {SHELVES.map((shelf) => {
            const mine = sortBooks(books.filter((book) => book.shelf === shelf), 'ajout');
            return (
              <section key={shelf} className="shelf" aria-labelledby={`shelf-${shelf}`}>
                <Link to={`/etagere/${shelf}`} className={`shelf-head ${shelf}`}>
                  <Icon name={shelf} /><h2 id={`shelf-${shelf}`}>{SHELF_LABEL[shelf]}</h2>
                  <span className="soft count">{plural(mine.length, 'livre')}<Icon name="next" size={18} /></span>
                </Link>
                {mine.length ? (
                  <ul className="covers">
                    {mine.slice(0, 12).map((book) => (
                      <li key={book.id}><Link to={`/livre/${book.id}`}><Cover book={book} /><span className="hidden">{[book.title, ...book.authors].join(', ')}</span></Link></li>
                    ))}
                  </ul>
                ) : <p className="soft empty">Aucun livre ici pour le moment.</p>}
                <div className="plank" />
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
