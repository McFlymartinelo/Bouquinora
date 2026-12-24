import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAccount } from '../lib/account';
import { type Book, plural, today } from '../lib/book';
import { earnedBadges, readBooks } from '../lib/reading';
import { lentBooks, searchBooks } from '../lib/search';
import { needsBackup, snoozeReminder, useLibrary } from '../lib/store';
import { useTheme } from '../theme';
import { Icon } from '../ui/Icon';
import { useBack } from '../ui/navigation';
import { ChristmasStage } from '../ui/Noel';
import { BookRow, ButtonLink, Logo } from '../ui/parts';
import { touchDecor, welcome } from '../ui/scenes';
import { Shelves } from '../ui/Shelves';
import { Ambient } from '../ui/Signs';

/** Entrées du bilan, dès le premier livre lu, et des prêts, tant qu'il y en a. */
function HomeLinks({ books }: { books: Book[] }) {
  const read = readBooks(books);
  const lent = lentBooks(books);
  if (!read.length && !lent.length) return null;
  const year = today().slice(0, 4);
  const recent = read.filter((book) => book.finishedOn?.startsWith(year)).length;
  const badges = earnedBadges(books).length;
  return (
    <div className="reading-link">
      {lent.length > 0 && (
        <Link to="/prets" className="choice"><Icon name="account" size={30} />
          <span><b>Mes prêts</b><small>{plural(lent.length, 'livre')} {lent.length > 1 ? 'prêtés' : 'prêté'}</small></span>
          <Icon name="next" size={20} /></Link>
      )}
      {read.length > 0 && <Link to="/lectures" className="choice"><Icon name="pile" size={30} />
        <span><b>Mes lectures</b><small>{recent ? `${plural(recent, 'livre')} en ${year}` : `${plural(read.length, 'livre')} en tout`}, {plural(badges, 'badge')}</small></span>
        <Icon name="next" size={20} /></Link>}
    </div>
  );
}

export function Home() {
  const theme = useTheme();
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

  useLayoutEffect(welcome, []);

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
      <main className="page home">
        <Logo />
        <Ambient />
        <div className="message">
          <span className="message-icon">{theme === 'noel' ? <ChristmasStage shelf="a-lire" /> : <Icon name="shelf" size={40} />}</span>
          <h1 className="title">Vos étagères vous attendent</h1>
          <p>Prenez un livre près de vous et scannez le code-barres au dos.</p>
          <div className="stack actions">
            <ButtonLink to="/ajouter/scanner" icon="scan">Ajouter mon premier livre</ButtonLink>
            {!account && <ButtonLink to="/compte/connexion" look="alt">J’ai déjà un compte</ButtonLink>}
            <ButtonLink to="/reglages/sauvegardes" look="text" icon="load">J’ai déjà une sauvegarde</ButtonLink>
          </div>
        </div>
      </main>
    );

  const found = searchBooks(books, query);
  return (
    <main className="page home" onClick={({ target, clientX, clientY }) => touchDecor(target as Element, clientX, clientY)}>
      <h1 className="hidden">Mes livres</h1>
      <Logo />
      <Ambient />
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
              <p><b>Pensez à sauvegarder vos livres</b><Link to="/reglages/sauvegardes">Sauvegarder</Link></p>
              <button type="button" aria-label="Me le rappeler plus tard" onClick={() => void snoozeReminder()}><Icon name="close" /></button>
            </div>
          )}
          <Shelves books={books} />
          <HomeLinks books={books} />
        </>
      )}
    </main>
  );
}
