import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { type BookInfo, newBook, plural, type Shelf } from '../lib/book';
import { looksLikeIsbn, parseIsbn } from '../lib/isbn';
import { type Duplicate, findDuplicate } from '../lib/search';
import { type Candidate, fetchCover, findByIsbn, findByText, merge, NetworkError } from '../lib/sources';
import { addBook, updateBook, useLibrary } from '../lib/store';
import { BookForm, type FormResult } from '../ui/BookForm';
import { Icon } from '../ui/Icon';
import { useBack, useLeave } from '../ui/navigation';
import { BackBar, Button, ButtonLink, Cover, CoverImage, LentText, Message, RatingText, ShelfButtons, Status } from '../ui/parts';

const manualUrl = (values: { isbn?: string | null; titre?: string }) =>
  `/ajouter/manuel?${new URLSearchParams(Object.entries(values).filter((v): v is [string, string] => Boolean(v[1])))}`;

const Offline = ({ onRetry, manual }: { onRetry: () => void; manual: string }) => (
  <Message icon="offline" title="Internet ne répond pas"
    actions={<><Button onClick={onRetry}>Réessayer</Button><ButtonLink to={manual} replace look="alt" icon="pen">Remplir la fiche moi-même</ButtonLink></>}>
    <p>Vérifiez que le Wi-Fi ou les données mobiles sont activés, puis réessayez. Sinon, remplissez la fiche vous-même. Vos livres et vos notes restent disponibles.</p>
  </Message>
);

const Searching = ({ children }: { children: ReactNode }) => (
  <div role="status" className="stack"><h1 className="title">{children}</h1><p className="soft">Cela prend quelques secondes.</p>
    <div className="found" aria-hidden="true"><span className="cover ghost" /><span className="ghost line" /><span className="ghost line short" /></div></div>
);

function AlreadyHere({ duplicate, steps, onAnyway }: { duplicate: Duplicate; steps: number; onAnyway?: () => void }) {
  const leave = useLeave();
  const { book, exact } = duplicate;
  return (
    <div className="found" role="alert">
      <Cover book={book} />
      <h1 className="title">Vous avez déjà ce livre</h1>
      <p><b>{book.title}</b> est sur votre étagère{exact ? '' : ', peut-être dans une autre édition'}.</p>
      <span className="tags"><Status shelf={book.shelf} /><RatingText rating={book.rating} /><LentText book={book} /></span>
      <div className="stack actions">
        <Button icon="en-cours" onClick={() => leave(steps, `/livre/${book.id}`)}>Voir ma fiche</Button>
        <Button look="alt" icon="scan" onClick={() => leave(steps, '/ajouter/scanner')}>Scanner un autre livre</Button>
        {onAnyway && <Button look="text" onClick={onAnyway}>C’est un livre différent, l’ajouter</Button>}
      </div>
    </div>
  );
}

/** Dernière étape de tous les ajouts. `steps` : écrans du parcours à retirer de l'historique. */
function ChooseShelf({ info, photo, covers, steps, title, wrong }:
  { info: BookInfo; photo?: Blob | null; covers?: string[]; steps: number; title: string; wrong?: ReactNode }) {
  const { books } = useLibrary();
  const leave = useLeave();
  const [anyway, setAnyway] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cover, setCover] = useState<Blob | null | undefined>(photo);
  const [url, setUrl] = useState<string | null>(null);
  const loading = useRef<Promise<Blob | null>>(null);
  useEffect(() => {
    if (!covers) return;
    let live = true;
    loading.current = fetchCover({ covers });
    void loading.current.then((blob) => live && setCover(blob));
    return () => {
      live = false;
    };
  }, [covers]);
  useEffect(() => {
    if (!cover) return;
    const next = URL.createObjectURL(cover);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [cover]);

  const duplicate = saving ? null : findDuplicate(books, info);
  if (duplicate && !anyway) return <AlreadyHere duplicate={duplicate} steps={steps} onAnyway={duplicate.exact ? undefined : () => setAnyway(true)} />;

  async function save(shelf: Shelf) {
    setSaving(true);
    try {
      const { isbn, title, authors, summary, pages, genres } = info;
      const book = newBook({ isbn, title, authors, summary, pages, genres }, shelf, Boolean(covers));
      await addBook(book);
      if (cover) await updateBook(book.id, {}, cover);
      // Couverture encore en route : elle rejoindra la fiche sans faire attendre.
      else if (cover === undefined) void loading.current?.then((blob) => blob && updateBook(book.id, {}, blob)).catch(console.error);
      leave(steps, `/livre/${book.id}${shelf === 'lus' ? '?panneau=termine' : ''}`, { added: true });
    } catch (error) {
      console.error(error);
      setSaving(false);
    }
  }
  const facts = [info.genres[0], info.pages && plural(info.pages, 'page')].filter(Boolean).join(', ');
  return (
    <>
      <h1 className="title">{title}</h1>
      <div className="found">
        {covers && cover === undefined ? <span className="cover ghost" /> : <CoverImage src={url} title={info.title} authors={info.authors} />}
        <h2 className="section-title">{info.title}</h2>
        <p className="soft">{info.authors.join(', ')}</p>
        {facts && <p className="soft">{facts}</p>}
      </div>
      <h2 className="section-title">Où le ranger ?</h2>
      <ShelfButtons onPick={(shelf) => void save(shelf)} disabled={saving} />
      {wrong}
    </>
  );
}

/** Après un scan ou un ISBN tapé : /ajouter/isbn/978… */
export function IsbnPage() {
  const isbn = parseIsbn(useParams().isbn ?? '');
  return isbn ? <main className="page"><BackBar /><IsbnLookup key={isbn} isbn={isbn} /></main> : <Navigate to="/ajouter/chercher" replace />;
}
function IsbnLookup({ isbn }: { isbn: string }) {
  const { books } = useLibrary();
  // Le contrôle se fait d'abord sur le téléphone : il répond même sans réseau.
  const [known] = useState(() => findDuplicate(books, { isbn, title: '', authors: [] }));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Candidate | null | 'offline'>();
  useEffect(() => {
    if (known) return;
    let live = true;
    setResult(undefined);
    findByIsbn(isbn).then((found) => live && setResult(found), () => live && setResult('offline'));
    return () => {
      live = false;
    };
  }, [isbn, known, attempt]);

  if (known) return <AlreadyHere duplicate={known} steps={0} />;
  if (result === undefined) return <Searching>Je cherche ce livre…</Searching>;
  if (result === 'offline') return <Offline onRetry={() => setAttempt(attempt + 1)} manual={manualUrl({ isbn })} />;
  if (!result)
    return (
      <Message icon="search" title="Ce livre n’est pas dans les catalogues" actions={<>
        <ButtonLink to={manualUrl({ isbn })} replace icon="pen">Remplir la fiche moi-même</ButtonLink>
        <ButtonLink to="/ajouter/chercher" replace look="alt" icon="search">Chercher par titre</ButtonLink></>}>
        <p>Cela arrive avec des livres anciens ou très récents. Cherchez-le par son titre, ou remplissez sa fiche.</p>
        <p className="soft">Numéro ISBN : {isbn}</p>
      </Message>
    );
  return <ChooseShelf info={result} covers={result.covers} steps={0} title="C’est bien ce livre ?"
    wrong={<ButtonLink to="/ajouter/chercher" replace look="text">Ce n’est pas ce livre</ButtonLink>} />;
}

/** Livre choisi dans la liste de recherche. */
export function ChoicePage() {
  const candidate = (useLocation().state as { candidate?: Candidate } | null)?.candidate;
  const [full, setFull] = useState(candidate?.isbn && navigator.onLine && (!candidate.summary || !candidate.pages) ? undefined : candidate);
  const back = useBack();
  useEffect(() => {
    if (!candidate?.isbn || full) return;
    let live = true;
    // La recherche ne donne pas tout : la notice complète comble les manques.
    findByIsbn(candidate.isbn).then((found) => live && setFull(found ? merge(candidate, found) : candidate), () => live && setFull(candidate));
    return () => {
      live = false;
    };
  }, [candidate, full]);
  if (!candidate) return <Navigate to="/ajouter/chercher" replace />;
  return (
    <main className="page">
      <BackBar />
      {full ? <ChooseShelf info={full} covers={full.covers} steps={1} title="C’est bien ce livre ?"
        wrong={<Button look="text" onClick={() => back()}>Ce n’est pas ce livre</Button>} /> : <Searching>Un instant…</Searching>}
    </main>
  );
}

let lastSearch: { query: string; results: Candidate[] } | undefined;

export function SearchPage() {
  const [params] = useSearchParams();
  const asked = params.get('q') ?? '';
  const { books } = useLibrary();
  const navigate = useNavigate();
  const [text, setText] = useState(asked);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Candidate[] | 'offline' | 'searching' | undefined>(() =>
    asked && lastSearch?.query === asked ? lastSearch.results : undefined);

  useEffect(() => {
    if (!asked) return;
    // Au retour d'un livre, la liste est encore là.
    if (lastSearch?.query === asked && !attempt) return setResults(lastSearch.results);
    let live = true;
    setResults('searching');
    findByText(asked).then((found) => {
      if (!live) return;
      lastSearch = { query: asked, results: found };
      setResults(found);
    }, (reason) => {
      if (!(reason instanceof NetworkError)) console.error(reason);
      if (live) setResults('offline');
    });
    return () => {
      live = false;
    };
  }, [asked, attempt]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const query = text.trim();
    (document.activeElement as HTMLElement | null)?.blur();
    setError('');
    if (!query) return setError('Écrivez un titre, un auteur ou un numéro ISBN.');
    if (looksLikeIsbn(query)) {
      const isbn = parseIsbn(query);
      if (!isbn) return setError('Ce numéro contient une erreur. Vérifiez chaque chiffre, ou cherchez par titre.');
      return void navigate(`/ajouter/isbn/${isbn}`);
    }
    if (query === asked) setAttempt(attempt + 1);
    else void navigate({ search: new URLSearchParams({ q: query }).toString() }, { replace: true });
  }

  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Chercher un livre</h1>
      <form role="search" className="stack" onSubmit={submit}>
        <div className="search">
          <Icon name="search" />
          <input type="search" aria-label="Titre, auteur ou numéro ISBN" placeholder="Titre, auteur ou ISBN" enterKeyHint="search" autoComplete="off"
            autoFocus={!asked} value={text} onChange={(event) => setText(event.target.value)}
            aria-invalid={error ? true : undefined} aria-describedby={error ? 'search-error' : undefined} />
          {text && <button type="button" aria-label="Effacer" onClick={() => setText('')}><Icon name="close" /></button>}
        </div>
        {error && <p id="search-error" role="alert" className="error">{error}</p>}
        <button type="submit" className="button main"><span>Chercher</span></button>
      </form>
      {results === 'searching' && (
        <div role="status"><p>Je cherche dans les catalogues…</p>
          {[1, 2, 3].map((n) => <div key={n} className="row" aria-hidden="true"><span className="cover ghost" /><span className="row-text"><span className="ghost line" /><span className="ghost line short" /></span></div>)}</div>
      )}
      {results === 'offline' && <Offline onRetry={() => setAttempt(attempt + 1)} manual={manualUrl({ titre: asked })} />}
      {Array.isArray(results) && (
        <>
          <p role="status" className="soft">{results.length ? `${plural(results.length, 'livre')} ${results.length > 1 ? 'proposés' : 'proposé'}` : 'Aucun livre trouvé. Vérifiez l’orthographe, ou essayez avec moins de mots.'}</p>
          {results.length > 0 && (
            <ul className="list">
              {results.map((item, i) => (
                <li key={i}>
                  <button type="button" className="row" onClick={() => navigate('/ajouter/choix', { state: { candidate: item } })}>
                    <CoverImage src={item.thumb} title={item.title} authors={item.authors} />
                    <span className="row-text"><b>{item.title}</b><span className="soft">{[item.authors.join(', '), item.year].filter(Boolean).join(', ')}</span>
                      {findDuplicate(books, item) && <span className="have"><Icon name="lus" size={18} />Déjà sur mes étagères</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="soft">{results.length ? 'Le livre n’est pas dans la liste ?' : 'Vous pouvez aussi écrire sa fiche :'}</p>
          <ButtonLink to={manualUrl({ titre: asked })} look="alt" icon="pen">Remplir la fiche moi-même</ButtonLink>
          {results.length > 0 && <p className="soft">Informations : BnF et Open Library</p>}
        </>
      )}
    </main>
  );
}

export function ManualPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [result, setResult] = useState<FormResult>();
  const choosing = params.has('etagere') && result;
  const start: BookInfo = { title: params.get('titre') ?? '', isbn: parseIsbn(params.get('isbn') ?? ''), authors: [], genres: [], pages: null, summary: '' };
  return (
    <main className="page">
      <BackBar />
      {choosing && <ChooseShelf key={JSON.stringify(result.info)} info={result.info} photo={result.cover ?? null} steps={1} title="Votre livre" />}
      {/* Reste en place pendant le choix de l'étagère : le retour retrouve la saisie. */}
      <div hidden={Boolean(choosing)}>
        <h1 className="title">Nouveau livre</h1>
        <p className="soft">Seul le titre est obligatoire.</p>
        <BookForm start={start} coverUrl={null} submit="Choisir l’étagère" onSubmit={(next) => {
          setResult(next);
          const search = new URLSearchParams(params);
          search.set('etagere', '1');
          void navigate({ search: search.toString() });
        }} />
      </div>
    </main>
  );
}
