import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { type Book, plural, today } from '../lib/book';
import { type Badge, earnedBadges, LEVELS, monthName, nextBadge, type Series, type Won, wonWith } from '../lib/reading';

const KEY = 'bouquinora-badges';
const COLORS = ['#7F4C08', '#9A3B19', '#25614B', '#23486B', '#5B3A7E'];

/** Marque-page pour les badges du mois, rosette pour le total. Le texte à côté dit la même chose. */
export function Medal({ series, level, next, style }: { series: Series; level: number; next?: boolean; style?: CSSProperties }) {
  const color = COLORS[LEVELS[series].indexOf(level) % COLORS.length];
  return (
    <span className={`medal ${series}${next ? ' next' : ''}`} aria-hidden="true" style={style}>
      <svg viewBox="0 0 64 80" style={next ? undefined : { color }}>
        {series === 'mois'
          ? <><path className="shape" d="M10 3h44v73L32 60 10 76z" /><path className="trim" d="M16 9h32v55L32 52 16 64z" /></>
          : <><path className="shape" d="M18 46l-6 31 20-10 20 10-6-31z" /><circle className="shape" cx="32" cy="32" r="29" /><circle className="trim" cx="32" cy="32" r="23" /></>}
      </svg>
      <b>{level}</b>
    </span>
  );
}



function Row({ books, badges, series, title }: { books: Book[]; badges: Badge[]; series: Series; title: string }) {
  const mine = badges.filter((badge) => badge.series === series);
  const next = nextBadge(books, series, today());
  // Un badge du mois déjà gagné reste affiché avec les autres, même s'il est de nouveau à portée ce mois-ci.
  const again = mine.some((badge) => badge.level === next?.level);
  return (
    <div className="stack">
      <h3 className="label">{title}</h3>
      <ul className="badges">
        {mine.map(({ level, months }) => (
          <li key={level}><Medal series={series} level={level} />
            <b>{plural(level, 'livre')}</b>
            {months[0] && <span className="soft">{months.length > 1 ? `Gagné ${months.length} fois` : `En ${monthName(months[0])}`}</span>}</li>
        ))}
        {next && !again && (
          <li><Medal series={series} level={next.level} next /><b>{plural(next.level, 'livre')}</b><span className="soft">Le prochain</span></li>
        )}
      </ul>
      {next && <p className="soft">Encore {plural(next.missing, 'livre')}{series === 'mois' ? ' ce mois-ci' : ''} pour {again ? 'regagner' : 'gagner'} le badge «&nbsp;{plural(next.level, 'livre')}&nbsp;».</p>}
    </div>
  );
}

export function BadgesCard({ books }: { books: Book[] }) {
  const badges = earnedBadges(books);
  return (
    <section className="card">
      <h2 className="section-title">Mes badges</h2>
      <Row books={books} badges={badges} series="mois" title="Dans un même mois" />
      <Row books={books} badges={badges} series="total" title="Depuis le début" />
    </section>
  );
}

function celebrated(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Badges gagnés avec le livre qui vient d'être terminé. Chacun n'est fêté qu'une fois sur ce téléphone. */
export function NewBadges({ books, book }: { books: Book[]; book: Book }) {
  const [won, setWon] = useState<Won[]>([]);
  const done = useRef(false);
  const ready = book.shelf === 'lus';
  useEffect(() => {
    // Le panneau peut s'ouvrir juste avant que le livre soit rangé dans « Lus ».
    if (!ready || done.current) return;
    done.current = true;
    const seen = celebrated();
    const fresh = wonWith(books, book.id).filter(({ id }) => !seen.includes(id));
    if (!fresh.length) return;
    setWon(fresh);
    try {
      localStorage.setItem(KEY, JSON.stringify([...seen, ...fresh.map(({ id }) => id)]));
    } catch {
      // Stockage refusé : le badge pourra être fêté de nouveau.
    }
  }, [ready, books, book.id]);
  return (
    <div role="status">
      {won.length > 0 && (
        <div className="won">
          <p className="section-title">{won.length > 1 ? `${won.length} nouveaux badges !` : 'Nouveau badge !'}</p>
          <ul>{won.map(({ id, series, level, text }, i) => <li key={id}><Medal series={series} level={level} style={{ animationDelay: `${0.25 + i * 0.2}s` }} /><b>{text}</b></li>)}</ul>
        </div>
      )}
    </div>
  );
}
