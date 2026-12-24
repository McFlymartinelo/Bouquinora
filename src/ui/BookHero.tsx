import { type Book, formatShort } from '../lib/book';
import { useTheme } from '../theme';
import { Lamp, Meadow, Mug, RatedFlower, Stage } from './Decor';
import { Fireside, RatedTree, Unwrap } from './Noel';
import { Cover } from './parts';
import { Sign } from './Signs';

/** Haut de la fiche : couverture, titre et auteurs, dans le décor du thème. */
export function BookHero({ book }: { book: Book }) {
  const theme = useTheme();
  const read = book.shelf === 'lus';
  return (
    <div className="hero">
      <div className="hero-art">
        {theme === 'jardin' && <Meadow />}
        {theme === 'noel' && book.shelf === 'a-lire' ? <Unwrap title={book.title}><Cover book={book} /></Unwrap> : <div className="signed"><Cover book={book} />{read && <Sign theme={theme} rating={book.rating} />}</div>}
        {theme === 'noel' && book.shelf === 'en-cours' && <Fireside />}
        {theme === 'noel' && read && <RatedTree rating={book.rating} />}
        {theme === 'salon' && <><Mug className="mug" /><Lamp className="lamp" /></>}
        {theme === 'jardin' && (read ? <RatedFlower className="big-flower" rating={book.rating} /> : <Stage className="big-stage" shelf={book.shelf} />)}
        {theme === 'fichier' && read && book.finishedOn && <p className="stamp big">Terminé le <b>{formatShort(book.finishedOn, true)}</b></p>}
      </div>
      <div><h1 className="title">{book.title}</h1><p className="soft">{book.authors.join(', ')}</p></div>
    </div>
  );
}
