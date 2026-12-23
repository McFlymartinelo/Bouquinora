import { type Book, formatShort } from '../lib/book';
import { useTheme } from '../theme';
import { Lamp, Meadow, Mug, RatedFlower, Stage } from './Decor';
import { Cover } from './parts';

/** Haut de la fiche : couverture, titre et auteurs, dans le décor du thème. */
export function BookHero({ book }: { book: Book }) {
  const theme = useTheme();
  const read = book.shelf === 'lus';
  return (
    <div className="hero">
      <div className="hero-art">
        {theme === 'jardin' && <Meadow />}
        <Cover book={book} />
        {theme === 'salon' && <><Mug className="mug" /><Lamp className="lamp" /></>}
        {theme === 'jardin' && (read ? <RatedFlower className="big-flower" rating={book.rating} /> : <Stage className="big-stage" shelf={book.shelf} />)}
        {theme === 'fichier' && read && book.finishedOn && <p className="stamp big">Terminé le <b>{formatShort(book.finishedOn, true)}</b></p>}
      </div>
      <div><h1 className="title">{book.title}</h1><p className="soft">{book.authors.join(', ')}</p></div>
    </div>
  );
}
