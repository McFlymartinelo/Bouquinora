import { formatDay, plural } from '../lib/book';
import { lentBooks } from '../lib/search';
import { useLibrary } from '../lib/store';
import { BackBar, BookRow } from '../ui/parts';

export function LoansPage() {
  const lent = lentBooks(useLibrary().books);
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Mes prêts</h1>
      {lent.length ? (
        <>
          <p className="soft">{plural(lent.length, 'livre')} {lent.length > 1 ? 'prêtés' : 'prêté'}</p>
          <ul className="list">{lent.map((book) => (
            <li key={book.id}><BookRow book={book} note={`Depuis le ${formatDay(book.lent!.since)}`} /></li>
          ))}</ul>
        </>
      ) : <p>Aucun livre prêté. Quand vous en prêtez un, touchez «&nbsp;Je l’ai prêté&nbsp;» sur sa fiche.</p>}
    </main>
  );
}
