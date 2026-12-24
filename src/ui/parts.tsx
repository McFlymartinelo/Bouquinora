import { type ButtonHTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { type Book, type BookInfo, SHELF_LABEL, SHELVES, type Shelf, STATUS_LABEL } from '../lib/book';
import { useCover } from '../lib/store';
import logoDark from '../assets/logos/bouquinora-logo-horizontal-fond-sombre.svg';
import logoWhite from '../assets/logos/bouquinora-logo-horizontal-blanc.svg';
import logo from '../assets/logos/bouquinora-logo-horizontal.svg';
import { useNight, useTheme } from '../theme';
import { Stage } from './Decor';
import { Icon, type IconName, Star } from './Icon';
import { ChristmasStage } from './Noel';
import { useBack } from './navigation';

export function Logo() {
  const theme = useTheme();
  const night = useNight();
  // Ces ambiances ont un fond foncé même en plein jour.
  const src = theme === 'format' || theme === 'fichier' ? logoWhite : theme === 'salon' || night ? logoDark : logo;
  return <span className="logo"><img src={src} alt="Bouquinora" width={167} height={32} /></span>;
}

type Look = 'main' | 'alt' | 'text';
export const Button = ({ look = 'main', icon, danger, children, ...props }:
  { look?: Look; icon?: IconName; danger?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" className={`button ${look}${danger ? ' danger' : ''}`} {...props}>
    {icon && <Icon name={icon} />}<span>{children}</span>
  </button>
);
export const ButtonLink = ({ look = 'main', icon, children, to, replace, state }:
  { look?: Look; icon?: IconName; children: ReactNode; to: string; replace?: boolean; state?: unknown }) => (
  <Link className={`button ${look}`} to={to} replace={replace} state={state}>{icon && <Icon name={icon} />}<span>{children}</span></Link>
);

export function BackBar() {
  const back = useBack();
  return <button type="button" className="back" onClick={() => back()}><Icon name="back" />Retour</button>;
}

/** Couleur de reliure, propre à chaque titre. */
export const tone = (title: string) => [...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4;

/** Couverture de secours : une reliure en toile, d'une teinte propre à chaque titre. */
function Binding({ title, authors }: Pick<BookInfo, 'title' | 'authors'>) {
  return (
    <span className={`binding tone-${tone(title)}`} aria-hidden="true">
      <span className={title.length > 32 ? 'binding-title long' : 'binding-title'}>{title}</span>
      <span className="binding-author">{authors[0]}</span>
    </span>
  );
}
/** `src` : image à afficher ; `stored` : elle existe, même si elle n'est pas encore chargée. Le titre est toujours écrit à côté, l'image est donc décorative. */
export function CoverImage({ src, stored, ...info }: { src: string | null; stored?: boolean } & Pick<BookInfo, 'title' | 'authors'>) {
  const [broken, setBroken] = useState<string>();
  return (
    <span className="cover" data-image={stored || undefined}>
      {src && broken !== src ? <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} /> : <Binding {...info} />}
    </span>
  );
}
export const Cover = ({ book }: { book: Book }) => <CoverImage src={useCover(book)} stored={book.coverAt !== null} title={book.title} authors={book.authors} />;

export const Status = ({ shelf }: { shelf: Shelf }) => (
  <span className={`status ${shelf}`}><Icon name={shelf} size={18} />{STATUS_LABEL[shelf]}</span>
);
export const LentText = ({ book }: { book: Book }) =>
  book.lent ? <span className="rating-text"><Icon name="account" size={18} /><span>Prêté à {book.lent.to}</span></span> : null;
export const RatingText = ({ rating }: { rating: number | null }) =>
  rating ? <span className="rating-text"><Star on size={18} />{rating} sur 5</span> : null;

export function Rating({ value, onChange, name }: { value: number | null; onChange: (rating: number | null) => void; name: string }) {
  return (
    <fieldset className="rating">
      <legend className="section-title">Ma note</legend>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n}>
            <input type="radio" name={name} checked={value === n} onChange={() => onChange(n)} aria-label={`${n} sur 5`} />
            <Star on={n <= (value ?? 0)} />
          </label>
        ))}
        <b>{value ? `${value} sur 5` : 'Pas de note'}</b>
      </div>
      {value !== null && <button type="button" className="link" onClick={() => onChange(null)}>Effacer la note</button>}
    </fieldset>
  );
}

/** Enregistre pendant la frappe, et sans attendre si l'écran se ferme. */
export function Comment({ value, onSave }: { value: string; onSave: (comment: string) => Promise<unknown> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const pending = useRef<string | null>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const flush = useRef(async () => {
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    try {
      await save.current(text);
      setDraft((now) => (now === text ? null : now));
      setSaved(true);
    } catch {
      // Le message d'échec est affiché par l'écran ; le texte reste prêt pour un nouvel essai.
      pending.current ??= text;
    }
  });
  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(flush.current, 500);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(() => {
    const now = () => void flush.current();
    document.addEventListener('visibilitychange', now);
    window.addEventListener('pagehide', now);
    return () => {
      document.removeEventListener('visibilitychange', now);
      window.removeEventListener('pagehide', now);
      now();
    };
  }, []);
  return (
    <div className="stack">
      <label className="stack">
        <span className="section-title">Mon commentaire</span>
        <textarea rows={4} value={draft ?? value} placeholder="Ce que j’en ai pensé…" onBlur={() => void flush.current()}
          onChange={(event) => {
            pending.current = event.target.value;
            setSaved(false);
            setDraft(event.target.value);
          }} />
      </label>
      <p role="status" className="saved">{saved && draft === null && <><Icon name="lus" size={18} />Commentaire enregistré</>}</p>
    </div>
  );
}

/** Le bouton retour, la touche Échap et un toucher à l'extérieur le ferment. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="stack">
        <h2 id="sheet-title" className="title" tabIndex={-1} autoFocus>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

const SHELF_HINT: Record<Shelf, string> = { 'a-lire': 'Il attend son tour', 'en-cours': 'Je le lis en ce moment', lus: 'Je l’ai terminé' };
export const ShelfButtons = ({ onPick, disabled }: { onPick: (shelf: Shelf) => void; disabled?: boolean }) => (
  <div className="stack">
    {(['a-lire', 'en-cours', 'lus'] as const).map((shelf) => (
      <button key={shelf} type="button" className={`choice ${shelf}`} disabled={disabled} onClick={() => onPick(shelf)}>
        <Icon name={shelf} size={30} /><span><b>{SHELF_LABEL[shelf]}</b><small>{SHELF_HINT[shelf]}</small></span><Icon name="next" size={20} />
      </button>
    ))}
  </div>
);
export const ShelfSwitch = ({ value, onChange }: { value: Shelf; onChange: (shelf: Shelf) => void }) => {
  const theme = useTheme();
  return <fieldset className="switch on-shelf">
    <legend className="section-title">Étagère</legend>
    {[SHELVES[1], SHELVES[0], SHELVES[2]].map((shelf) => (
      <label key={shelf} className={shelf}>
        <input type="radio" name="shelf" checked={value === shelf} onChange={() => onChange(shelf)} />
        {theme === 'jardin' ? <Stage shelf={shelf} /> : theme === 'noel' ? <ChristmasStage shelf={shelf} /> : <Icon name={shelf} size={20} />}{STATUS_LABEL[shelf]}
      </label>
    ))}
  </fieldset>;
};

export const BookRow = ({ book, note }: { book: Book; note?: string }) => (
  <Link className="row" to={`/livre/${book.id}`}>
    <Cover book={book} />
    <span className="row-text">
      <b>{book.title}</b><span className="soft">{book.authors.join(', ')}</span>
      <span className="tags"><Status shelf={book.shelf} /><RatingText rating={book.rating} /><LentText book={book} /></span>{note && <span className="soft">{note}</span>}
    </span>
  </Link>
);

export const Message = ({ icon, title, children, actions }: { icon: IconName; title: string; children: ReactNode; actions: ReactNode }) => (
  <div className="message" role="alert">
    <span className="message-icon"><Icon name={icon} size={40} /></span>
    <h1 className="title">{title}</h1>
    {children}
    <div className="stack actions">{actions}</div>
  </div>
);
