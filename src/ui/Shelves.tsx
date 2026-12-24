import { Link } from 'react-router';
import { type Book, formatShort, plural, type Shelf, SHELF_LABEL, SHELVES } from '../lib/book';
import { pick } from '../lib/hue';
import { sortBooks } from '../lib/search';
import { useTheme } from '../theme';
import { Cat, Flower, Lamp, Meadow, Plant, Pot, seedColors, SeedFlower } from './Decor';
import { Icon } from './Icon';
import { BALL_COUNT, ballStyle, Bow, Hearth, PAPER_COUNT, paperStyle, Tree, TreePot, Village } from './Noel';
import { Cover } from './parts';

/** Titre raccourci au mot près, pour les petites surfaces. Le titre entier reste lu par les lecteurs d'écran. */
export function shorten(title: string, max: number) {
  if (title.length <= max) return title;
  const cut = title.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : max).replace(/[\s,;:.]+$/, '')}…`;
}
const SPINES = [['#D9572B', '#241005', '#FFD98A'], ['#E8D9A8', '#2E1A0C', '#9A3B19'], ['#7A1F3D', '#FFE9EE', '#F0B04A'], ['#1F5B78', '#FFFFFF', '#CFE6F2'], ['#25352E', '#FBF4E6', '#C4761B'],
  ['#F0B04A', '#2E1A0C', '#7F4C08'], ['#5B3A7E', '#FFFFFF', '#D8C6F0'], ['#0B6573', '#FFFFFF', '#FFC93C'], ['#9A3B19', '#FFF1DA', '#F0C76E']] as const;

/** Une couleur par titre, sans deux voisins pareils. */
export function tints(titles: string[], n: number) {
  const result: number[] = [];
  for (const title of titles) {
    const own = pick(title, n);
    result.push(own === result.at(-1) ? (own + 1) % n : own);
  }
  return result;
}
type ItemProps = { book: Book; tint: number };

const Name = ({ book }: { book: Book }) => <span className="hidden">{[book.title, ...book.authors].join(', ')}</span>;

function Spine({ book, tint }: ItemProps) {
  const [back, ink, band] = SPINES[tint]!;
  const title = shorten(book.title, 26);
  return (
    <Link to={`/livre/${book.id}`} className="spine" style={{ background: back, color: ink, borderColor: band, height: `${8.5 + pick(`${book.title}!`, 5) * 0.35}rem`, width: title.length > 12 ? '4.25rem' : '3.1rem' }}>
      <Name book={book} /><span className="spine-title" aria-hidden="true">{title}</span>
    </Link>
  );
}
const CoverLink = ({ book }: ItemProps) => <Link to={`/livre/${book.id}`}><Cover book={book} /><Name book={book} /></Link>;
const Card = ({ book }: ItemProps) => (
  <Link to={`/livre/${book.id}`} className="card-line">
    <span><b>{book.title}</b><span className="soft">{book.authors.join(', ')}</span></span>
    {book.shelf === 'lus' && book.finishedOn && <span className="stamp">{formatShort(book.finishedOn)}</span>}
  </Link>
);
function Plot({ book, tint }: ItemProps) {
  const { title, shelf } = book;
  return (
    <Link to={`/livre/${book.id}`} className={`plot ${shelf}`} style={shelf === 'a-lire' ? seedColors(tint) : undefined}>
      <Name book={book} />
      {shelf === 'lus' && <><Flower title={title} /><b aria-hidden="true">{shorten(title, 22)}</b></>}
      {shelf === 'en-cours' && <><Pot title={title} /><b aria-hidden="true">{shorten(title, 32)}</b></>}
      {shelf === 'a-lire' && <><b aria-hidden="true">{shorten(title, 24)}</b><SeedFlower title={title} tint={tint} /></>}
    </Link>
  );
}

/** Livre lu : une boule du sapin. Livre à lire : un cadeau encore emballé. */
const Ball = ({ book, tint }: ItemProps) => (
  <Link to={`/livre/${book.id}`} className="ball" style={ballStyle(tint)}><Name book={book} /><b aria-hidden="true">{shorten(book.title, 22)}</b></Link>
);
const Gift = ({ book, tint }: ItemProps) => (
  <Link to={`/livre/${book.id}`} className="gift" style={paperStyle(book.title, tint)}>
    <Name book={book} /><Bow className="bow" /><span className="ribbon" /><b aria-hidden="true">{shorten(book.title, 28)}</b>
  </Link>
);

/** Les trois étagères de l'accueil, dessinées selon le thème. */
export function Shelves({ books }: { books: Book[] }) {
  const theme = useTheme();
  // Au jardin, les fleurs poussent dans le pré, en haut ; les graines sont en terre. À Noël, les cadeaux sont au pied du sapin.
  const order: readonly Shelf[] = theme === 'jardin' ? ['lus', 'en-cours', 'a-lire'] : theme === 'noel' ? ['en-cours', 'lus', 'a-lire'] : SHELVES;
  return (
    <>
      {theme === 'salon' && <div className="on-top" aria-hidden="true"><Cat /><Lamp /></div>}
      {theme === 'noel' && <Village />}
      <div className="shelves">
        {order.map((shelf) => {
          const mine = sortBooks(books.filter((book) => book.shelf === shelf), 'ajout');
          const shown = mine.slice(0, theme === 'fichier' ? 4 : 12);
          const colors = tints(shown.map((book) => book.title), theme === 'jardin' ? 4 : theme === 'noel' ? (shelf === 'lus' ? BALL_COUNT : PAPER_COUNT) : SPINES.length);
          const Item = theme === 'salon' && shelf !== 'en-cours' ? Spine : theme === 'fichier' ? Card : theme === 'jardin' ? Plot : theme === 'noel' && shelf === 'lus' ? Ball : theme === 'noel' && shelf === 'a-lire' ? Gift : CoverLink;
          return (
            <section key={shelf} className={`shelf on-${shelf}`} aria-labelledby={`shelf-${shelf}`}>
              {theme === 'jardin' && shelf === 'lus' && <Meadow flowers={mine.length} />}
              <Link to={`/etagere/${shelf}`} className={`shelf-head ${shelf}`}>
                <Icon name={shelf} /><h2 id={`shelf-${shelf}`}>{SHELF_LABEL[shelf]}</h2>
                <span className="soft count">{plural(mine.length, 'livre')}<Icon name="next" size={18} /></span>
              </Link>
              {theme === 'noel' && shelf === 'lus' && mine.length > 0 && <Tree balls={shown.length} />}
              {mine.length ? (
                <ul className="covers">{shown.map((book, i) => <li key={book.id}><Item book={book} tint={colors[i]!} /></li>)}
                  {theme === 'salon' && mine.length < 3 && <li className="plant" aria-hidden="true"><Plant /></li>}</ul>
              ) : <p className="soft empty">Aucun livre ici pour le moment.</p>}
              <div className="plank" />
              {theme === 'noel' && shelf === 'en-cours' && <Hearth />}
              {theme === 'noel' && shelf === 'lus' && mine.length > 0 && <TreePot />}
            </section>
          );
        })}
      </div>
    </>
  );
}
