import { Link, useSearchParams } from 'react-router';
import { plural, today } from '../lib/book';
import { type Pile, readBooks, readingYears, summarize } from '../lib/reading';
import { useLibrary } from '../lib/store';
import { BadgesCard } from '../ui/Badges';
import { Icon, Star } from '../ui/Icon';
import { BackBar, BookRow, ButtonLink, Cover, Message, tone } from '../ui/parts';

/** Une pile par mois ou par année : plus un livre a de pages, plus il est épais. */
function Piles({ piles, monthly }: { piles: Pile[]; monthly: boolean }) {
  const thickness = (pages: number | null) => pages ?? 60;
  // Une échelle minimale garde des livres plats, même les mois calmes.
  const max = Math.max(monthly ? 1200 : 0, ...piles.map(({ books }) => books.reduce((sum, book) => sum + thickness(book.pages), 0)));
  const height = monthly ? 84 : 170;
  const label = piles.filter(({ books }) => books.length).map(({ name, books }) => `${name} : ${plural(books.length, 'livre')}`).join(', ');
  return (
    <div className={monthly ? 'piles' : 'piles years'} role="img" aria-label={label} tabIndex={0}>
      {piles.map(({ name, label, books }) => (
        <div key={name} className="pile">
          <div>{books.map((book) => (
            <i key={book.id} className={book.pages ? `tone-${tone(book.title)}` : 'unknown'} style={{ height: Math.max(book.pages ? 4 : 10, (thickness(book.pages) / max) * height) }} />
          ))}</div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function ReadingPage() {
  const { books } = useLibrary();
  const [params, setParams] = useSearchParams();
  const read = readBooks(books);
  if (!read.length)
    return (
      <main className="page"><BackBar />
        <Message icon="pile" title="Votre pile commence ici" actions={<ButtonLink to="/" replace>Voir mes livres</ButtonLink>}>
          <p>Quand vous finissez un livre, touchez «&nbsp;Lu&nbsp;» sur sa fiche. Il viendra se poser ici, avec votre premier badge.</p></Message>
      </main>
    );
  const years = readingYears(books);
  const thisYear = today().slice(0, 4);
  const asked = params.get('annee');
  const year = asked !== null && (asked === '' || years.includes(asked)) ? asked : years.includes(thisYear) ? thisYear : '';
  const { books: shown, pages, noPages, piles, loved, authors } = summarize(books, year);
  const undated = read.filter((book) => !book.finishedOn);
  const best = piles.reduce<Pile | undefined>((top, pile) => (pile.books.length > (top?.books.length ?? 0) ? pile : top), undefined);
  return (
    <main className="page">
      <BackBar />
      <div className="between">
        <h1 className="title">Mes lectures</h1>
        {years.length > 0 && (
          <label className="sort"><span className="hidden">Année</span>
            <select value={year} onChange={(event) => setParams({ annee: event.target.value }, { replace: true, preventScrollReset: true })}>
              {years.map((y) => <option key={y}>{y}</option>)}
              <option value="">Toutes</option>
            </select>
          </label>
        )}
      </div>
      <div>
        <p className="read-total"><strong>{shown.length}</strong> livre{shown.length > 1 && 's'} lu{shown.length > 1 && 's'}</p>
        {pages > 0 && <p>et {pages.toLocaleString('fr-FR')} page{pages > 1 && 's'} tournée{pages > 1 && 's'}</p>}
      </div>
      {piles.length > 0 && (
        <section className="card">
          <h2 className="section-title">{year ? 'Mois par mois' : 'Année par année'}</h2>
          <Piles piles={piles} monthly={Boolean(year)} />
          <p className="soft">
            {year && best && best.books.length > 1 && `Le plus de livres : ${best.name}, avec ${plural(best.books.length, 'livre')}. `}
            Un livre épais a plus de pages.{noPages > 0 && ' En pointillé : pas de nombre de pages.'}
          </p>
        </section>
      )}
      <BadgesCard books={books} />
      {loved.length > 0 && (
        <section className="loved">
          <div className="between"><h2 className="section-title">Mes préférés</h2><span className="rating-text"><Star on size={18} />5 sur 5</span></div>
          <ul className="covers">{loved.map((book) => (
            <li key={book.id}><Link to={`/livre/${book.id}`}><Cover book={book} /><span className="hidden">{[book.title, ...book.authors].join(', ')}</span></Link></li>
          ))}</ul>
          <div className="plank" />
        </section>
      )}
      {authors.length > 0 && (
        <section className="card">
          <h2 className="section-title">Mes auteurs les plus lus</h2>
          <ul className="lines">{authors.map(({ name, count }) => <li key={name}><b>{name}</b><span className="soft">{plural(count, 'livre')}</span></li>)}</ul>
        </section>
      )}
      {!year && undated.length > 0 && (
        <details className="card undated">
          <summary><Icon name="info" /><span><b>{plural(undated.length, 'livre')} sans date de lecture</b><small>Ajoutez-la sur la fiche pour le{undated.length > 1 && 's'} voir dans une année</small></span></summary>
          <ul>{undated.map((book) => <li key={book.id}><BookRow book={book} /></li>)}</ul>
        </details>
      )}
    </main>
  );
}
