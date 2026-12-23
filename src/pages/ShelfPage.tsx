import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { plural, SHELF_LABEL, SHELVES, type Shelf } from '../lib/book';
import { sortBooks, type Sort, SORTS } from '../lib/search';
import { useLibrary } from '../lib/store';
import { BackBar, Cover, RatingText } from '../ui/parts';

const KEY = 'bouquinora-tri';
function savedSort(): Sort {
  try {
    const sort = localStorage.getItem(KEY);
    if (sort && sort in SORTS) return sort as Sort;
  } catch {
    // Stockage refusé : tri de départ.
  }
  return 'ajout';
}

export function ShelfPage() {
  const { shelf } = useParams();
  const { books } = useLibrary();
  const [sort, setSort] = useState(savedSort);
  if (!SHELVES.includes(shelf as Shelf)) return <Navigate to="/" replace />;
  const mine = sortBooks(books.filter((book) => book.shelf === shelf), sort);
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">{SHELF_LABEL[shelf as Shelf]}</h1>
      <div className="between">
        <span className="soft">{plural(mine.length, 'livre')}</span>
        {mine.length > 1 && (
          <label className="sort">Trier par
            <select value={sort} onChange={(event) => {
              const next = event.target.value as Sort;
              setSort(next);
              try {
                localStorage.setItem(KEY, next);
              } catch {
                // Le tri vaut jusqu'à la fermeture.
              }
            }}>
              {Object.entries(SORTS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        )}
      </div>
      {mine.length ? (
        <ul className="grid">
          {mine.map((book) => (
            <li key={book.id}>
              <Link to={`/livre/${book.id}`}>
                <Cover book={book} />
                <span className="grid-text"><b>{book.title}</b><span className="soft">{book.authors.join(', ')}</span><RatingText rating={book.rating} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p>Cette étagère est vide. Touchez « Ajouter » en bas de l’écran pour y ranger un livre.</p>}
    </main>
  );
}
