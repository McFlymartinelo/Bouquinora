import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { type Book, formatTime, plural, type Shelf, today } from '../lib/book';
import { useHue } from '../lib/hue';
import { deleteBook, updateBook, useBook, useCover, useLibrary } from '../lib/store';
import { useTheme } from '../theme';
import { NewBadges } from '../ui/Badges';
import { BookHero } from '../ui/BookHero';
import { BookForm } from '../ui/BookForm';
import { Icon } from '../ui/Icon';
import { LoanSection } from '../ui/Loan';
import { useBack, usePanel } from '../ui/navigation';
import { BackBar, Button, ButtonLink, Comment, Message, Rating, Sheet, ShelfSwitch } from '../ui/parts';
import { celebrate, willCelebrate } from '../ui/scenes';
import { Ambient } from '../ui/Signs';

const Missing = () => (
  <main className="page"><Message icon="shelf" title="Ce livre n’est plus ici" actions={<ButtonLink to="/" replace>Voir mes livres</ButtonLink>}>
    <p>Il a peut-être été supprimé.</p></Message></main>
);

export function BookPage() {
  const book = useBook(useParams().id);
  return book ? <Details key={book.id} book={book} /> : <Missing />;
}

function Details({ book }: { book: Book }) {
  const finish = usePanel('termine');
  const remove = usePanel('supprimer');
  const back = useBack();
  const { books } = useLibrary();
  const added = Boolean((useLocation().state as { added?: boolean } | null)?.added);
  const theme = useTheme();
  const hue = useHue(useCover(book), book.title);
  const [deleting, setDeleting] = useState(false);
  // La fête commence quand le panneau se referme, avec la note qu'on vient d'y donner.
  const finishing = useRef(false);
  useLayoutEffect(() => {
    if (finishing.current && !finish.open) celebrate();
    finishing.current = finish.open;
  }, [finish.open]);
  // Livre retiré des « Lus » sans avoir quitté sa fiche depuis : le remettre annule ce geste.
  const unshelved = useRef(false);
  // Une écriture refusée est signalée en haut de l'écran.
  const save = (patch: Partial<Book>) => void updateBook(book.id, patch).catch(console.error);

  function move(shelf: Shelf) {
    const finished = shelf === 'lus' && book.shelf !== 'lus';
    if (book.shelf === 'lus' && !finished) unshelved.current = true;
    // Une relecture prend la date du jour ; une fausse manœuvre garde la date d'avant.
    save({ shelf, ...(finished && !(unshelved.current && book.finishedOn) && { finishedOn: today() }) });
    if (finished) finish.show();
  }

  const shelfSwitch = <ShelfSwitch value={book.shelf} onChange={move} />;
  return (
    <main className="page fiche" data-fin={(finish.open && willCelebrate()) || undefined} style={{ '--teinte': hue } as CSSProperties}>
      <BackBar />
      <Ambient />
      {/* Dans le fichier, les étagères sont les onglets de la fiche. */}
      {theme === 'fichier' && shelfSwitch}
      <div className="sheet-of-paper">
      {added && <p role="status" className="saved"><Icon name="lus" size={18} />Livre ajouté à votre bibliothèque</p>}
      <BookHero book={book} />
      {theme !== 'fichier' && shelfSwitch}
      <Rating name="note" value={book.rating} onChange={(rating) => save({ rating })} />
      <Comment value={book.comment} onSave={(comment) => updateBook(book.id, { comment })} />

      <fieldset className="switch two">
        <legend className="section-title">Format</legend>
        {(['papier', 'liseuse'] as const).map((format) => (
          <label key={format} className="lus">
            <input type="radio" name="format" checked={book.format === format} onChange={() => save({ format })} />
            {book.format === format && <Icon name="lus" size={20} />}{format === 'papier' ? 'Papier' : 'Liseuse'}
          </label>
        ))}
      </fieldset>
      <LoanSection book={book} />
      {book.shelf === 'lus' && (
        <div>
          <label className="label" htmlFor="finished">Terminé le <i>(facultatif)</i></label>
          <input id="finished" type="date" max={today()} value={book.finishedOn ?? ''} onChange={(event) => save({ finishedOn: event.target.value || null })} />
          {book.finishedOn && <button type="button" className="link" onClick={() => save({ finishedOn: null })}>Effacer la date</button>}
        </div>
      )}

      <section className="stack">
        <h2 className="section-title">Le livre</h2>
        {book.summary ? <p className="summary">{book.summary}</p> : <p className="soft">Pas de résumé pour ce livre.</p>}
        {(book.genres.length > 0 || book.pages) && (
          <dl>
            {book.genres.length > 0 && <><dt>Genre</dt><dd>{book.genres.join(', ')}</dd></>}
            {book.pages && <><dt>Longueur</dt><dd>{plural(book.pages, 'page')}</dd></>}
          </dl>
        )}
        {book.fromCatalogue && <p className="soft">Informations : BnF et Open Library, le {formatTime(book.addedAt)}.</p>}
        <ButtonLink to={`/livre/${book.id}/modifier`} look="alt" icon="pen">Modifier les informations</ButtonLink>
        <Button look="text" icon="trash" danger onClick={remove.show}>Supprimer ce livre</Button>
      </section>
      </div>

      {finish.open && (
        <Sheet title="Livre terminé !" onClose={finish.hide}>
          <NewBadges books={books} book={book} />
          <p>Voulez-vous garder un souvenir de cette lecture ?</p>
          <Rating name="note-fin" value={book.rating} onChange={(rating) => save({ rating })} />
          <Comment value={book.comment} onSave={(comment) => updateBook(book.id, { comment })} />
          <Button icon="lus" onClick={finish.hide}>C’est fait</Button>
          <Button look="text" onClick={finish.hide}>Plus tard</Button>
        </Sheet>
      )}
      {remove.open && (
        <Sheet title="Supprimer ce livre ?" onClose={remove.hide}>
          <p><b>{book.title}</b>, votre note et votre commentaire seront effacés de ce téléphone.</p>
          <Button onClick={remove.hide}>Garder le livre</Button>
          <Button look="alt" icon="trash" danger disabled={deleting} onClick={() => {
            setDeleting(true);
            // Le panneau et la fiche quittent l'historique ensemble.
            deleteBook(book.id).then(() => back(2), () => setDeleting(false));
          }}>Supprimer</Button>
        </Sheet>
      )}
    </main>
  );
}

export function EditPage() {
  const book = useBook(useParams().id);
  return book ? <Edit book={book} /> : <Missing />;
}
function Edit({ book }: { book: Book }) {
  const back = useBack();
  const cover = useCover(book);
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Modifier le livre</h1>
      <BookForm start={book} coverUrl={cover} submit="Enregistrer"
        onSubmit={({ info, cover }) => void updateBook(book.id, info, cover).then(() => back(), console.error)} />
    </main>
  );
}
