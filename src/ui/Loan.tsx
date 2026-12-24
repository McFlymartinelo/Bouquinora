import { type FormEvent, useState } from 'react';
import { type Book, formatDay, today } from '../lib/book';
import { updateBook } from '../lib/store';
import { Icon } from './Icon';
import { usePanel } from './navigation';
import { Button, Sheet } from './parts';

/** Sur la fiche : à qui le livre est prêté. Un livre numérique ne se prête pas. */
export function LoanSection({ book }: { book: Book }) {
  const panel = usePanel('pret');
  const [returned, setReturned] = useState(false);
  const { lent } = book;
  if (!lent && book.format === 'liseuse') return null;
  return (
    <div className="stack">
      {lent ? (
        <section className="card">
          <h2 className="section-title">Prêté à {lent.to}</h2>
          <p className="soft">Depuis le {formatDay(lent.since)}</p>
          <Button look="alt" icon="lus" onClick={() => void updateBook(book.id, { lent: null }).then(() => setReturned(true), console.error)}>On me l’a rendu</Button>
          <Button look="text" onClick={panel.show}>Corriger le nom</Button>
        </section>
      ) : <Button look="alt" icon="account" onClick={panel.show}>Je l’ai prêté</Button>}
      <p role="status" className="saved" hidden={!returned || Boolean(lent)}>{returned && !lent && <><Icon name="lus" size={18} />Livre rendu</>}</p>
      {panel.open && <LoanSheet book={book} onClose={panel.hide} />}
    </div>
  );
}

function LoanSheet({ book, onClose }: { book: Book; onClose: () => void }) {
  const [name, setName] = useState(book.lent?.to ?? '');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const to = name.trim();
    if (!to) {
      setError(true);
      return event.currentTarget.querySelector('input')!.focus();
    }
    setBusy(true);
    // Une écriture refusée est signalée en haut de l'écran ; le nom reste prêt pour un nouvel essai.
    updateBook(book.id, { lent: { to, since: book.lent?.since ?? today() } }).then(onClose, () => setBusy(false));
  }
  return (
    <Sheet title="À qui l’avez-vous prêté ?" onClose={onClose}>
      <form className="stack" noValidate autoComplete="off" onSubmit={submit}>
        <div>
          <label className="label" htmlFor="loan-to">Nom de la personne</label>
          <input id="loan-to" autoCapitalize="words" enterKeyHint="done" maxLength={60} value={name} onChange={(event) => setName(event.target.value)}
            aria-invalid={error || undefined} aria-describedby={error ? 'loan-error' : undefined} />
          {error && <p id="loan-error" className="error">Écrivez le nom de la personne.</p>}
        </div>
        <button type="submit" className="button main" disabled={busy}><span>Enregistrer</span></button>
        <Button look="text" onClick={onClose}>Annuler</Button>
      </form>
    </Sheet>
  );
}
