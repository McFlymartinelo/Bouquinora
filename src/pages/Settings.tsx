import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { BackupError, type Backup, createBackup, type ImportPlan, planImport, readBackup } from '../lib/backup';
import { formatTime, plural, today } from '../lib/book';
import { library, markBackup, restore, useLibrary } from '../lib/store';
import { SCENES, setTheme, THEMES, useTheme } from '../theme';
import { ScenePreview } from '../ui/Decor';
import { AccountCard } from './Account';
import { Icon } from '../ui/Icon';
import { useBack, usePanel } from '../ui/navigation';
import { BackBar, Button, ButtonLink } from '../ui/parts';

type Pending = { backup: Backup; plan: ImportPlan };

export function Settings() {
  const [pending, setPending] = useState<Pending>();
  const [done, setDone] = useState('');
  const panel = usePanel('restaurer');
  const message = (useLocation().state as { message?: string } | null)?.message;
  if (panel.open && pending) return <Review {...pending} onDone={(message) => {
    setDone(message);
    panel.hide();
  }} />;
  return (
    <main className="page">
      <h1 className="title">Réglages</h1>
      {message && <p role="status" className="notice"><Icon name="lus" />{message}</p>}
      <AccountCard />
      <BackupCard done={done} onRead={(next) => {
        setDone('');
        setPending(next);
        panel.show();
      }} />
      <ThemePicker />
      <section className="card">
        <h2 className="section-title">À propos</h2>
        <p>Bouquinora garde vos livres, vos notes et vos commentaires sur ce téléphone. Avec un compte, une copie est aussi gardée en ligne.</p>
        <p className="soft"><Link to="/confidentialite">Ce que devient ce que j’écris</Link></p>
        <p className="soft">Les informations et les couvertures viennent du <a href="https://catalogue.bnf.fr" target="_blank" rel="noreferrer">catalogue de la BnF</a> (Licence
          Ouverte) et d’<a href="https://openlibrary.org" target="_blank" rel="noreferrer">Open Library</a>.</p>
      </section>
    </main>
  );
}

function BackupCard({ done, onRead }: { done: string; onRead: (pending: Pending) => void }) {
  const { books, backupAt } = useLibrary();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [safe, setSafe] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setSafe);
  }, []);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const time = Date.now();
      const url = URL.createObjectURL(await createBackup(await library(), time));
      const link = Object.assign(document.createElement('a'), { href: url, download: `bouquinora-${today()}.json` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      await markBackup(time);
      setMessage('Le fichier est dans vos téléchargements. Pour ne pas le perdre avec le téléphone, envoyez-le aussi vers Google Drive ou par mail.');
    } catch (reason) {
      console.error(reason);
      setError('La sauvegarde n’a pas pu être créée. Libérez un peu de place sur le téléphone, puis réessayez.');
    } finally {
      setBusy(false);
    }
  }
  async function open(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const backup = readBackup(await file.text());
      onRead({ backup, plan: await planImport(await library(), backup) });
    } catch (reason) {
      if (!(reason instanceof BackupError)) console.error(reason);
      setError(reason instanceof BackupError ? reason.message : 'Ce fichier ne peut pas être lu. Téléchargez-le de nouveau, puis réessayez.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <>
      {(message || done) && <p role="status" className="notice"><Icon name="lus" />{message || done}</p>}
      {error && <p role="alert" className="notice problem"><Icon name="info" />{error}</p>}
      <section className="card">
        <h2 className="section-title">Mettre mes livres à l’abri</h2>
        <p>Une copie dans un fichier permet de tout retrouver, même sans compte. Notes, commentaires et photos sont compris.</p>
        <p className="soft">{backupAt ? `Dernière copie : ${formatTime(backupAt)}` : 'Aucune copie pour le moment'}</p>
        <Button icon="save" disabled={busy || !books.length} onClick={() => void save()}>
          {books.length > 1 ? `Sauvegarder mes ${plural(books.length, 'livre')}` : 'Sauvegarder mes livres'}</Button>
        {!safe && books.length > 0 && <p className="soft">Conseil : installez Bouquinora sur l’écran d’accueil, vos livres y seront mieux protégés.</p>}
      </section>
      <section className="card">
        <h2 className="section-title">Retrouver mes livres</h2>
        <p className="soft">Ouvrez une sauvegarde déjà enregistrée. Rien ne change sans votre accord.</p>
        <label className={busy ? 'button alt busy' : 'button alt'}><Icon name="load" /><span>Choisir un fichier</span>
          <input ref={input} type="file" disabled={busy} onChange={(event) => void open(event.target.files?.[0])} /></label>
      </section>
    </>
  );
}

function Review({ backup, plan, onDone }: Pending & { onDone: (message: string) => void }) {
  const { added, different, same } = plan;
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const back = useBack();
  const count = added.length + (replace ? different.length : 0);
  const label = [added.length && `ajouter ${plural(added.length, 'livre')}`, replace && `remplacer ${plural(different.length, 'fiche')}`].filter(Boolean).join(' et ');
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">{added.length || different.length ? 'Voici ce qui va changer' : 'Tout est déjà là'}</h1>
      <p className="soft">{backup.exportedAt ? `Copie du ${formatTime(backup.exportedAt)}, ` : 'Copie de '}{plural(backup.books.length, 'livre')}</p>
      <ul className="card changes">
        {added.length > 0 && <li><Icon name="plus" /><span><b>{plural(added.length, 'livre')} à ajouter</b><small>Pas encore sur ce téléphone</small></span></li>}
        {same > 0 && <li><Icon name="lus" /><span><b>{plural(same, 'livre')} déjà là</b><small>Rien ne change</small></span></li>}
        {different.length > 0 && <li><Icon name="pen" /><span><b>{plural(different.length, 'fiche')} {different.length > 1 ? 'différentes' : 'différente'}</b>
          <small>{different.slice(0, 5).map(({ saved }) => saved.title).join(', ')}{different.length > 5 && '…'}</small></span></li>}
        {backup.skipped > 0 && <li><Icon name="info" /><span><b>{plural(backup.skipped, 'fiche')} illisible{backup.skipped > 1 && 's'}</b><small>Laissée{backup.skipped > 1 && 's'} de côté</small></span></li>}
      </ul>
      {different.length > 0 && (
        <fieldset className="stack">
          <legend className="section-title">Pour {different.length > 1 ? `les ${different.length} fiches différentes` : 'la fiche différente'}</legend>
          <label className="option"><input type="radio" name="replace" checked={!replace} onChange={() => setReplace(false)} />Garder ce qui est sur le téléphone</label>
          <label className="option"><input type="radio" name="replace" checked={replace} onChange={() => setReplace(true)} />Remplacer par la copie</label>
        </fieldset>
      )}
      <p className="soft">Aucun livre ne sera supprimé.</p>
      {count > 0 ? (
        <Button icon="load" disabled={busy} onClick={() => {
          setBusy(true);
          restore(plan, replace).then((n) => onDone(`C’est fait : ${plural(n, 'livre')} ${n > 1 ? 'retrouvés' : 'retrouvé'}.`), () => setBusy(false));
        }}>{label.charAt(0).toUpperCase() + label.slice(1)}</Button>
      ) : <ButtonLink to="/" replace>Voir mes livres</ButtonLink>}
      <Button look="text" onClick={() => back()}>Annuler</Button>
    </main>
  );
}

function ThemePicker() {
  const theme = useTheme();
  return (
    <fieldset className="card themes">
      <legend className="section-title">Thème</legend>
      <p className="soft">Touchez un thème pour l’essayer. Il passe en sombre quand le téléphone est en mode sombre.</p>
      <h3 className="label">Ambiances</h3>
      <div className="theme-grid">
        {SCENES.map(({ id, label, hint }) => (
          <label key={id}>
            <ScenePreview scene={id} />
            <span className="theme-name"><input type="radio" name="theme" checked={theme === id} onChange={() => setTheme(id)} aria-describedby={`hint-${id}`} />{label}</span>
            <small id={`hint-${id}`}>{hint}</small>
          </label>
        ))}
      </div>
      <h3 className="label">Couleurs simples</h3>
      <div className="theme-grid">
        {THEMES.map(({ id, label, hint }) => (
          <label key={id}>
            <span data-theme={id} className="theme-preview" aria-hidden="true">
              <span className="theme-search" />
              {[0, 1].map((row) => <span key={row} className="theme-shelf"><i /><i /><i /><span className="plank" /></span>)}
              <span className="theme-button" />
            </span>
            <span className="theme-name"><input type="radio" name="theme" checked={theme === id} onChange={() => setTheme(id)} aria-describedby={`hint-${id}`} />{label}</span>
            <small id={`hint-${id}`}>{hint}</small>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
