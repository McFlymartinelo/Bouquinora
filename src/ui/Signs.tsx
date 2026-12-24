import type { ReactNode } from 'react';
import { type Theme, useTheme } from '../theme';

/* Dessins des thèmes simples, cachés aux lecteurs d'écran : l'étagère et la note sont déjà écrites. */
const Sprig = () => (
  <svg className="sprig" viewBox="0 0 40 150">
    <path d="M20 150Q24 90 20 40M21 120q-12-6-14-20M22 104q12-6 14-20" stroke="#6E9A72" strokeWidth="3" fill="none" strokeLinecap="round" />
    {Array.from({ length: 8 }, (_, i) => 72 - i * 8).map((y, i) => (
      <g key={y} className="bud" fill={['#8E6BD6', '#A98AE8', '#7A55C7'][i % 3]}><ellipse cx="13" cy={y} rx="7" ry="5" transform={`rotate(28 13 ${y})`} /><ellipse cx="27" cy={y} rx="7" ry="5" transform={`rotate(-28 27 ${y})`} /></g>
    ))}
    <ellipse className="bud" cx="20" cy="8" rx="5" ry="8" fill="#A98AE8" />
  </svg>
);
const BEE = <svg className="bee" viewBox="-20 -16 40 32"><g className="fx-wing"><ellipse cx="-3" cy="-9" rx="6" ry="8" fill="#fff" stroke="#8F7FAD" /><ellipse cx="6" cy="-9" rx="6" ry="8" fill="#fff" stroke="#8F7FAD" /></g><ellipse cx="1" cy="2" rx="13" ry="8.5" fill="#F7C531" /><path d="M-4-5V9M3-6V10" stroke="#2A1B45" strokeWidth="4" /><circle cx="11" cy="0" r="1.6" fill="#2A1B45" /></svg>;
/** Un petit décor toujours en mouvement, en haut à droite. Le salon, le jardin et Noël ont déjà le leur. */
const CHARMS: Partial<Record<Theme, ReactNode>> = {
  librairie: <svg className="shop-sign" viewBox="0 0 120 84"><path d="M22 40L60 5l38 35" stroke="#8F7A5E" strokeWidth="2.5" fill="none" /><circle cx="60" cy="5" r="4.5" fill="#C4761B" /><rect x="3" y="38" width="114" height="42" rx="7" fill="#1D4A3C" stroke="#F0B04A" strokeWidth="3" /><text x="60" y="67" textAnchor="middle" fill="#FFFDF8" color="#FFFDF8" fontSize="25" fontFamily="'Young Serif', Georgia, serif">Ouvert</text></svg>,
  bois: <svg viewBox="0 0 60 84"><path d="M8 26L30 4l22 22v46H8z" fill="#8A5229" /><path d="M4 28L30 2l26 26-4 3L30 9 8 31z" fill="#5C3216" /><circle cx="30" cy="31" r="14" fill="#FFF3DC" stroke="#C98B50" strokeWidth="2.5" /><path d="M16 50h28v18H16z" fill="#35190A" />
    <g className="pendulum"><path d="M30 46v15" stroke="#E9B24C" strokeWidth="2" /><circle cx="30" cy="62" r="5" fill="#E9B24C" /></g><path d="M30 31v-8" stroke="#35190A" strokeWidth="2.5" strokeLinecap="round" /><path className="second-hand" d="M30 34V20" stroke="#B7391C" strokeWidth="1.5" strokeLinecap="round" /><circle cx="30" cy="31" r="2" fill="#35190A" /></svg>,
  page: <svg viewBox="0 0 130 74"><path className="written" pathLength="1" d="M6 56q8-22 14-6t12 0q8-20 14-2t12 0q8-20 14-2t12 0q10-16 16 0" stroke="var(--ink)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <g className="pen"><path d="M0 0l4-11 6 4z" fill="var(--ink)" /><path d="M4-11L25-45l8 5L10-7z" fill="#C2261F" /><path d="M25-45l4-6 8 5-4 6z" fill="#8F1B16" /></g></svg>,
  lavande: <><Sprig /><Sprig /><Sprig /><Sprig /><Sprig />{BEE}</>,
  format: <svg viewBox="0 0 110 74"><g className="spin"><rect x="8" y="12" width="26" height="26" fill="#FFC93C" /></g><g className="spin back-spin"><path d="M42 52a18 18 0 0 1 36 0z" fill="#FFB9CF" /></g><g className="bob"><circle cx="90" cy="24" r="13" fill="#FF7A59" /></g></svg>,
  fichier: <svg viewBox="0 0 90 74"><path d="M12 62h66v10H12z" fill="#FCFCF9" /><path className="inked" d="M31 65h28v4H31z" fill="#C2261F" /><g className="stamper"><path d="M38 24h14l3 18H35z" fill="#8A5229" /><circle cx="45" cy="17" r="11" fill="#A9683A" /><path d="M27 40h36v8H27z" fill="#5C3216" /><path d="M29 48h32v4H29z" fill="#C2261F" /></g></svg>,
};
/** Pétales ou poussières de lumière, derrière la page. */
const DRIFTS: readonly Theme[] = ['librairie', 'bois', 'lavande'];
export function Ambient() {
  const theme = useTheme();
  const charm = CHARMS[theme];
  return charm && (
    <>
      <div className={theme === 'lavande' ? 'charm bouquet' : 'charm'} aria-hidden="true">{charm}</div>
      {DRIFTS.includes(theme) && <div className="drift" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 6) % 96}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${13 + ((i * 5) % 8)}s` }} />)}</div>}
    </>
  );
}

/** Le signe d'un livre lu, sur sa couverture. Le libraire n'écrit « aimé » qu'à partir de quatre étoiles. */
export function Sign({ theme, rating }: { theme: Theme; rating: number | null }) {
  if (theme === 'librairie') return <div className="sign band" aria-hidden="true"><b>{(rating ?? 0) >= 4 ? 'Lu et aimé' : 'Lu'}</b></div>;
  if (theme === 'bois')
    return <div className="sign plaque" aria-hidden="true"><svg viewBox="0 0 132 40"><path d="M20 40L66 6l46 34" stroke="#8A6A48" strokeWidth="2.5" fill="none" /><circle cx="66" cy="6" r="4.5" fill="#D9B98A" stroke="#4A2C14" /></svg><p><b>Lu</b></p></div>;
  if (theme === 'page')
    return <svg className="sign ink" viewBox="0 0 132 198" aria-hidden="true"><path pathLength="1" d="M120-8C70-14 20-12-7-6-13 40-12 150-6 204 40 212 110 209 134 203 139 150 137 50 133-12 118-18 90-16 60-15" /><path pathLength="1" d="M88 168l15 19 30-46" /></svg>;
  if (theme === 'lavande') return <div className="sign mark" aria-hidden="true"><Sprig /></div>;
  return null;
}
