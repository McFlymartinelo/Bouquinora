import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { newBook } from '../lib/book';
import { useLibrary } from '../lib/store';
import { isScene, type Mode, SCENES, setCalm, setMode, setSound, setTheme, type Theme, THEMES, useCalm, useMode, useSound, useTheme } from '../theme';
import { ScenePreview } from '../ui/Decor';
import { Icon, type IconName } from '../ui/Icon';
import { BackBar, ButtonLink } from '../ui/parts';
import { Toggle } from '../ui/settings';
import { Shelves } from '../ui/Shelves';
import { hush, playSound } from '../ui/sounds';

/** Livres d'exemple, tant que la bibliothèque est vide. */
const SAMPLES = ([['Le Petit Prince', 'en-cours'], ['Germinal', 'a-lire'], ['La Peste', 'a-lire'], ['Nana', 'lus'], ['Candide', 'lus']] as const)
  .map(([title, shelf]) => newBook({ title, isbn: null, authors: [], summary: '', pages: null, genres: [] }, shelf));

/** L'accueil en petit, dans le thème choisi. Rien ne s'y touche et les lecteurs d'écran l'ignorent. */
function HomePreview() {
  const { books } = useLibrary();
  return (
    <div className="home-preview" inert aria-hidden="true">
      <div className="page home"><Shelves books={books.length ? books : SAMPLES} /></div>
    </div>
  );
}

const CHOICES = [...SCENES, ...THEMES];
export const themeInfo = (theme: Theme) => CHOICES.find(({ id }) => id === theme)!;

export const MODES: Record<Mode, { icon: IconName; label: string }> = {
  auto: { icon: 'phone', label: 'Comme le téléphone' }, clair: { icon: 'sun', label: 'Toujours clair' }, sombre: { icon: 'moon', label: 'Toujours sombre' },
};

export const ThemePicture = ({ theme }: { theme: Theme }) => (isScene(theme) ? <ScenePreview scene={theme} /> : (
  <span data-theme={theme} className="theme-preview" aria-hidden="true">
    <span className="theme-search" />
    <span className="theme-shelf"><i /><i /><i /><span className="plank" /></span>
    <span className="theme-button" />
  </span>
));

function ThemePicker() {
  const theme = useTheme();
  const { label, hint } = themeInfo(theme);
  return (
    <fieldset className="card themes">
      <legend className="hidden">Thème</legend>
      <div className="theme-now">
        <HomePreview />
        <div className="stack">
          <p role="status"><b>{label}</b><small className="soft">{hint}</small></p>
          <ButtonLink to="/" look="alt">Voir l’accueil</ButtonLink>
        </div>
      </div>
      <div className="theme-grid">
        {CHOICES.map(({ id, label }) => (
          <label key={id}>
            <input type="radio" name="theme" checked={theme === id} onChange={() => setTheme(id)} />
            <ThemePicture theme={id} />
            <span className="theme-check"><Icon name="lus" size={18} /></span>
            <span className="theme-name">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ModePicker() {
  const mode = useMode();
  const box = useRef<HTMLFieldSetElement>(null);
  // Depuis la ligne « Clair ou sombre » des réglages, ce choix est amené à l'écran.
  const wanted = (useLocation().state as { mode?: boolean } | null)?.mode;
  useEffect(() => {
    if (wanted) box.current?.scrollIntoView({ block: 'center' });
  }, [wanted]);
  return (
    <fieldset className="switch modes" ref={box}>
      <legend className="section-title">Clair ou sombre</legend>
      {(Object.keys(MODES) as Mode[]).map((id) => (
        <label key={id}><input type="radio" name="mode" checked={mode === id} onChange={() => setMode(id)} /><Icon name={MODES[id].icon} />{MODES[id].label}</label>
      ))}
    </fieldset>
  );
}

export function DisplayPage() {
  const calm = useCalm();
  const sound = useSound();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <main className="page">
      <BackBar />
      <h1 className="title">Thème et affichage</h1>
      <ThemePicker />
      <ModePicker />
      <ul className="settings">
        <Toggle icon="motion" title="Décors animés" hint={still ? 'Déjà arrêtés par un réglage du téléphone' : 'Toujours en mouvement : fleurs, neige, livres qui volent'} on={!calm} onChange={(on) => setCalm(!on)} />
        <Toggle icon="sound" title="Sons" hint="Dans le thème Noël : grelots, pas dans la neige, papier cadeau, feu, père Noël" on={sound} onChange={(on) => {
          setSound(on);
          // Un exemple tout de suite, pour régler le volume.
          if (on) void playSound('grelots');
          else hush();
        }} />
      </ul>
    </main>
  );
}
