import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { changePassword, deleteAccount, detach, explain, forgotPassword, logIn, logOut, resetPassword, serverStatus, type ServerStatus, signUp, syncNow, useAccount } from '../lib/account';
import { formatTime, plural } from '../lib/book';
import { useLibrary } from '../lib/store';
import { Icon } from '../ui/Icon';
import { useLeave, usePanel } from '../ui/navigation';
import { BackBar, Button, ButtonLink, Sheet } from '../ui/parts';

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
function lastSync(at: number) {
  const day = new Date(at).toDateString() === new Date().toDateString() ? 'aujourd’hui' : `le ${formatTime(at)}`;
  return `Copie en ligne vérifiée ${day} à ${time.format(at)}`;
}

/** En haut des Réglages : les livres sont-ils à l'abri ? */
export function AccountCard() {
  const { account, sync } = useAccount();
  const { books } = useLibrary();
  if (!account)
    return (
      <section className="card">
        <h2 className="section-title">Garder mes livres en ligne</h2>
        <p>Avec un compte gratuit, vous retrouvez vos livres si vous changez de téléphone.</p>
        <ButtonLink to="/compte/creer">Créer un compte</ButtonLink>
        <ButtonLink to="/compte/connexion" look="text">J’ai déjà un compte</ButtonLink>
      </section>
    );
  const safe = !books.length ? 'Votre compte est prêt' : books.length > 1 ? `Vos ${plural(books.length, 'livre')} sont à l’abri` : 'Votre livre est à l’abri';
  const [title, text] = {
    busy: ['Mise à jour de vos livres…', ''],
    idle: account.syncedAt ? [safe, lastSync(account.syncedAt)] : ['Vos livres ne sont pas encore dans votre compte', ''],
    offline: ['Internet ne répond pas', 'Vos changements sont gardés sur ce téléphone et partiront tout seuls.'],
    expired: ['Vous êtes déconnecté', 'Vos livres sont toujours sur ce téléphone. Reconnectez-vous pour les garder aussi en ligne.'],
    full: ['Votre compte est plein', 'Les derniers livres sont seulement sur ce téléphone : faites une sauvegarde.'],
    failed: ['Vos derniers changements ne sont pas partis', 'Ils sont gardés sur ce téléphone. Touchez « Réessayer ».'],
  }[sync];
  const look = sync === 'expired' || sync === 'full' || sync === 'failed' ? ' problem' : sync === 'idle' && account.syncedAt ? '' : ' waiting';
  return (
    <>
      <div role="status" className={`safety${look}`}>
        <Icon name={look ? 'info' : 'lus'} size={30} />
        <span><b>{title}</b>{text && <small>{text}</small>}<small className="address">{account.email}</small></span>
      </div>
      {sync === 'expired' && <ButtonLink to="/compte/connexion">Se reconnecter</ButtonLink>}
      {sync === 'full' && <ButtonLink to="/reglages/sauvegardes" icon="save">Mes sauvegardes</ButtonLink>}
      {(sync === 'failed' || sync === 'offline') && <Button look="alt" onClick={() => void syncNow()}>Réessayer</Button>}
    </>
  );
}

/** Formulaire du compte : un envoi à la fois, erreur lue à voix haute. */
function AccountForm({ submit, danger, onSubmit, children }: { submit: string; danger?: boolean; onSubmit: (get: (name: string) => string) => Promise<unknown>; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await onSubmit((name) => String(data.get(name) ?? ''));
    } catch (reason) {
      setError(explain(reason));
    }
    setBusy(false);
  }
  return (
    <form className="stack" noValidate onSubmit={(event) => void send(event)}>
      {children}
      {error && <p role="alert" className="notice problem"><Icon name="info" />{error}</p>}
      <button type="submit" className={`button main${danger ? ' danger' : ''}`} disabled={busy}><span>{busy ? 'Un instant…' : submit}</span></button>
    </form>
  );
}
const Email = ({ value }: { value?: string }) => (
  <div><label className="label" htmlFor="c-email">Adresse e-mail</label>
    <input id="c-email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" defaultValue={value} /></div>
);
function Password({ name = 'password', label = 'Mot de passe', fresh }: { name?: string; label?: string; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={`c-${name}`}>{label}</label>
      {fresh && <p id={`c-${name}-hint`} className="soft hint">Au moins 10 caractères. Trois mots à la suite conviennent très bien.</p>}
      <input id={`c-${name}`} name={name} type={shown ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-describedby={fresh ? `c-${name}-hint` : undefined} />
      <button type="button" className="link" onClick={() => setShown(!shown)}>{shown ? 'Cacher le mot de passe' : 'Voir le mot de passe'}</button>
    </div>
  );
}
function useServer() {
  const [server, setServer] = useState<ServerStatus>();
  useEffect(() => {
    let live = true;
    serverStatus().then((status) => live && setServer(status), () => {});
    return () => {
      live = false;
    };
  }, []);
  return server;
}
/** Après la connexion : l'étape disparaît de l'historique. */
function useDone() {
  const leave = useLeave();
  return (message: string) => leave(1, '/reglages', { message });
}

export function SignUpPage() {
  const { books } = useLibrary();
  const done = useDone();
  const { account } = useAccount();
  // Le compte arrive pendant l'envoi : on ne part que si la page s'ouvre déjà connectée.
  const [already] = useState(Boolean(account));
  if (already) return <Navigate to="/compte" replace />;
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Créer un compte</h1>
      {books.length > 0 && <p>{books.length > 1 ? `Les ${plural(books.length, 'livre')} de ce téléphone seront ajoutés` : 'Le livre de ce téléphone sera ajouté'} à votre compte.</p>}
      <AccountForm submit="Créer mon compte" onSubmit={async (get) => {
        await signUp({ email: get('email'), password: get('password') });
        done('Votre compte est créé.');
      }}><Email /><Password fresh /></AccountForm>
      <p className="soft">Votre adresse sert seulement à vous connecter et à changer un mot de passe oublié. <Link to="/confidentialite">Ce que devient ce que j’écris</Link></p>
      <ButtonLink to="/compte/connexion" replace look="text">J’ai déjà un compte</ButtonLink>
    </main>
  );
}

export function LoginPage() {
  const { account, sync } = useAccount();
  const { books } = useLibrary();
  const server = useServer();
  const done = useDone();
  const [already] = useState(Boolean(account) && sync !== 'expired');
  if (already) return <Navigate to="/compte" replace />;
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Se connecter</h1>
      {!account && books.length > 0 && <p>{books.length > 1 ? `Les ${plural(books.length, 'livre')} de ce téléphone seront ajoutés` : 'Le livre de ce téléphone sera ajouté'} à votre compte.</p>}
      <AccountForm submit="Se connecter" onSubmit={async (get) => {
        await logIn({ email: get('email'), password: get('password') });
        done('Vous êtes connecté.');
      }}><Email value={account?.email} /><Password /></AccountForm>
      {server?.reset && <ButtonLink to="/compte/oublie" look="text">Mot de passe oublié</ButtonLink>}
      {server && !server.reset && server.contact && <p className="soft">Mot de passe oublié ? Écrivez à {server.contact}.</p>}
      {account && (
        <>
          <p className="soft">Vous ne voulez plus de ce compte ? Vos livres resteront sur ce téléphone.</p>
          <Button look="text" onClick={() => void detach().then(() => done('Vous utilisez Bouquinora sans compte.'))}>Continuer sans compte</Button>
        </>
      )}
      {!account && <ButtonLink to="/compte/creer" replace look="text">Créer un compte</ButtonLink>}
    </main>
  );
}

export function ForgotPage() {
  const [sent, setSent] = useState(false);
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Mot de passe oublié</h1>
      {sent ? (
        <p role="status" className="notice"><Icon name="lus" />Si un compte existe avec cette adresse, un message vient de partir. Ouvrez-le et touchez le lien. Regardez aussi dans les messages indésirables.</p>
      ) : (
        <>
          <p>Nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
          <AccountForm submit="Envoyer le lien" onSubmit={async (get) => {
            await forgotPassword(get('email'));
            setSent(true);
          }}><Email /></AccountForm>
        </>
      )}
    </main>
  );
}

export function ResetPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  return (
    <main className="page">
      <h1 className="title">Nouveau mot de passe</h1>
      <AccountForm submit="Enregistrer" onSubmit={async (get) => {
        await resetPassword(params.get('code') ?? '', get('password'));
        navigate('/reglages', { replace: true, state: { message: 'Votre mot de passe est changé.' } });
      }}><Password fresh label="Nouveau mot de passe" /></AccountForm>
      <ButtonLink to="/compte/oublie" look="text">Demander un nouveau lien</ButtonLink>
    </main>
  );
}

export function AccountPage() {
  const { account, sync } = useAccount();
  const leave = useLeave();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const out = usePanel('deconnexion');
  const remove = usePanel('supprimer');
  // Une déconnexion faite ici affiche son propre message.
  const leaving = useRef(false);
  if (!account) return leaving.current ? null : <Navigate to="/reglages" replace />;
  if (sync === 'expired') return <Navigate to="/compte/connexion" replace />;

  async function quit() {
    setBusy(true);
    setError('');
    leaving.current = true;
    try {
      if (await logOut()) return leave(2, '/reglages', { message: 'Vous êtes déconnecté. Vos livres sont dans votre compte.' });
      setError('Vos derniers changements ne sont pas encore dans votre compte. Vérifiez votre connexion internet, puis réessayez.');
    } catch (reason) {
      setError(explain(reason));
    }
    leaving.current = false;
    setBusy(false);
  }
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Mon compte</h1>
      <p className="address">{account.email}</p>
      {message && <p role="status" className="notice"><Icon name="lus" />{message}</p>}
      <section className="card">
        <h2 className="section-title">Changer de mot de passe</h2>
        <AccountForm key={message} submit="Changer" onSubmit={async (get) => {
          await changePassword(get('password'), get('next'));
          setMessage('Votre mot de passe est changé. Vos autres appareils sont déconnectés.');
          window.scrollTo(0, 0);
        }}><Password label="Mot de passe actuel" /><Password name="next" label="Nouveau mot de passe" fresh /></AccountForm>
      </section>
      <Button look="alt" onClick={out.show}>Se déconnecter</Button>
      <Button look="text" danger icon="trash" onClick={remove.show}>Supprimer mon compte</Button>
      <p className="soft"><Link to="/confidentialite">Ce que devient ce que j’écris</Link></p>
      {out.open && (
        <Sheet title="Se déconnecter ?" onClose={out.hide}>
          <p>Vos livres seront retirés de ce téléphone. Ils restent dans votre compte : reconnectez-vous pour les retrouver.</p>
          {error && <p role="alert" className="notice problem"><Icon name="info" />{error}</p>}
          <Button disabled={busy} onClick={() => void quit()}>{busy ? 'Un instant…' : 'Se déconnecter'}</Button>
          <Button look="text" onClick={out.hide}>Rester connecté</Button>
        </Sheet>
      )}
      {remove.open && (
        <Sheet title="Supprimer mon compte ?" onClose={remove.hide}>
          <p>Votre compte et la copie en ligne de vos livres seront effacés pour toujours. Vos livres resteront sur ce téléphone.</p>
          <AccountForm danger submit="Supprimer mon compte" onSubmit={async (get) => {
            leaving.current = true;
            try {
              await deleteAccount(get('confirm'));
            } catch (reason) {
              leaving.current = false;
              throw reason;
            }
            leave(2, '/reglages', { message: 'Votre compte est supprimé. Vos livres sont toujours sur ce téléphone.' });
          }}><Password name="confirm" label="Mot de passe" /></AccountForm>
          <Button look="text" onClick={remove.hide}>Garder mon compte</Button>
        </Sheet>
      )}
    </main>
  );
}

export function PrivacyPage() {
  const server = useServer();
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Ce que devient ce que j’écris</h1>
      <h2 className="section-title">Sans compte</h2>
      <p>Vos livres, notes, commentaires et photos restent sur ce téléphone. Personne d’autre ne les reçoit.</p>
      <h2 className="section-title">Avec un compte</h2>
      <p>Le serveur de Bouquinora garde votre adresse e-mail, vos livres, vos notes, vos commentaires, vos prêts et vos photos, pour vous les rendre sur un autre appareil. Votre mot de passe n’y est pas lisible.</p>
      <p>Rien n’est vendu, partagé ni utilisé pour de la publicité. La personne qui gère le serveur peut techniquement accéder à ces informations.</p>
      <p>Un seul cookie est utilisé, pour rester connecté.</p>
      <h2 className="section-title">Récupérer ou effacer</h2>
      <p>Dans Réglages, « Mes sauvegardes » vous donne tout dans un fichier. « Mon compte », puis « Supprimer mon compte » efface tout du serveur. Les copies de secours du serveur peuvent garder vos informations quelque temps encore.</p>
      <h2 className="section-title">Chercher un livre</h2>
      <p>Le numéro ou le titre cherché est envoyé à la BnF et à Open Library. Les échanges avec le serveur passent par Cloudflare.</p>
      {server?.contact && <><h2 className="section-title">Une question</h2><p>Écrivez à {server.contact}.</p></>}
    </main>
  );
}
