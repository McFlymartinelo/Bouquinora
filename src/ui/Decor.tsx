import type { CSSProperties } from 'react';
import type { Shelf } from '../lib/book';
import { pick } from '../lib/hue';
import type { Scene } from '../theme';
import { ChristmasPreview } from './Noel';

/* Dessins des ambiances. Ils ne disent rien de plus que le texte : ils sont cachés aux lecteurs d'écran. */
type Props = { className?: string; style?: CSSProperties };
const LEAF = '#2E8B4E';
const STEM = '#1F6B3D';
const PETALS = ['#D93A2B', '#6E4BC4', '#F48FB1', '#F2A81D', '#2F6BB5'];
const SEEDS = [['#FFD9C9', '#5A1B10', '#E8563A'], ['#E4F0B8', '#23401A', '#4E8F3A'], ['#F9D3E0', '#5E1536', '#B82E62'], ['#CFE6F7', '#17345E', '#2F6BB5']] as const;

/** Une corolle centrée en 0,0. `on` : pétales colorés, les autres en pointillé. */
function Bloom({ color, r, total = 5, on = total, heart = '#F7C531' }: { color: string; r: number; total?: number; on?: number; heart?: string }) {
  return (
    <>
      {Array.from({ length: total }, (_, i) => (
        <ellipse key={i} cy={-r * 0.62} rx={r * (total > 6 ? 0.24 : 0.42)} ry={r * 0.58} transform={`rotate(${(360 / total) * i})`}
          {...(i < on ? { fill: color } : { fill: '#fff', stroke: color, strokeWidth: r / 28, strokeDasharray: `${r / 12} ${r / 14}` })} />
      ))}
      <circle r={r * 0.3} fill={color === heart ? '#D93A2B' : heart} />
    </>
  );
}
const color = (title: string) => PETALS[pick(title, PETALS.length)]!;
const total = (title: string) => (pick(`${title}.`, 3) ? 5 : 8);

export const Flower = ({ title, ...props }: { title: string } & Props) => (
  <svg viewBox="0 0 110 150" aria-hidden="true" {...props}>
    <path d="M55 150q6-46 0-90" stroke={STEM} strokeWidth="6" fill="none" />
    <path d="M56 128c-34 0-40-22-40-30 26 0 40 14 40 30zM57 114c34 0 40-22 40-30-26 0-40 14-40 30z" fill={LEAF} />
    <g transform="translate(55 46)"><Bloom color={color(title)} total={total(title)} r={42} /></g>
  </svg>
);
/** La fleur de la fiche : un pétale par point de la note. */
export const RatedFlower = ({ rating, ...props }: { rating: number | null } & Props) => (
  <svg viewBox="0 0 220 310" aria-hidden="true" {...props}>
    <path d="M110 310q12-80 0-190" stroke={STEM} strokeWidth="10" fill="none" />
    <path d="M114 262c-52 0-58-32-58-42 38 0 58 20 58 42zM115 240c52 0 58-32 58-42-38 0-58 20-58 42z" fill={LEAF} />
    <g transform="translate(110 108)"><Bloom color="#D93A2B" on={rating ?? 0} r={96} /></g>
  </svg>
);
export const Pot = ({ title, ...props }: { title: string } & Props) => (
  <svg viewBox="0 0 60 92" aria-hidden="true" {...props}>
    <path d="M30 58V24" stroke={STEM} strokeWidth="5" />
    <path d="M30 46C14 46 10 36 10 30c12 0 20 6 20 16zM30 42c16 0 20-10 20-16-12 0-20 6-20 16z" fill={LEAF} />
    <path d="M30 28c-12-8-8-20 0-26 8 6 12 18 0 26z" fill={color(title)} />
    <path d="M12 60h36l-5 32H17z" fill="#B9502A" /><path d="M8 54h44v11H8z" fill="#D9693C" />
  </svg>
);
export const seedColors = (tint: number) => {
  const [back, ink] = SEEDS[tint % SEEDS.length]!;
  return { background: back, color: ink };
};
export const SeedFlower = ({ title, tint, ...props }: { title: string; tint: number } & Props) => (
  <svg viewBox="-44 -44 88 88" aria-hidden="true" {...props}><Bloom color={SEEDS[tint % SEEDS.length]![2]} total={total(title)} r={36} heart="#FFF3C4" /></svg>
);
/** Graines, pousse ou fleur : l'état d'un livre. */
export const Stage = ({ shelf, ...props }: { shelf: Shelf } & Props) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
    {shelf === 'a-lire' && <><ellipse cx="17" cy="28" rx="7" ry="11" fill="#A5673A" transform="rotate(24 17 28)" /><ellipse cx="32" cy="24" rx="7" ry="11" fill="#8A5229" transform="rotate(-20 32 24)" /></>}
    {shelf === 'en-cours' && <><path d="M24 44V20" stroke={LEAF} strokeWidth="4" /><path d="M24 34C10 34 8 26 8 22c10 0 16 4 16 12zM24 28c14 0 16-8 16-12-10 0-16 4-16 12z" fill={LEAF} /></>}
    {shelf === 'lus' && <g transform="translate(24 24)"><Bloom color="#D93A2B" r={21} /></g>}
  </svg>
);

/** Soleil et collines, avec une petite fleur par livre lu. */
export const Meadow = ({ flowers = 0, ...props }: { flowers?: number } & Props) => (
  <div className="meadow" aria-hidden="true" {...props}>
    <svg viewBox="0 0 412 240" preserveAspectRatio="none"><path d="M0 54Q110-6 220 38T412 20V240H0z" fill="var(--colline)" /><path d="M0 120Q120 86 230 114T412 104V240H0z" fill="var(--pre)" /></svg>
    {Array.from({ length: Math.min(flowers, 12) }, (_, i) => (
      <svg key={i} className="tiny" viewBox="0 0 30 46" style={{ left: `${(i * 37 + 4) % 96}%`, top: `${17 + ((i * 7) % 5) * 3}%` }}>
        <path d="M15 46V16" stroke={STEM} strokeWidth="3" /><path d="M15 36c-9 0-11-6-11-9 7 0 11 4 11 9z" fill={LEAF} />
        <g transform="translate(15 13)"><Bloom color={['#6E4BC4', '#FFFFFF', '#F7C531', '#F48FB1'][i % 4]!} r={12} /></g>
      </svg>
    ))}
    {/* Un papillon le jour, des lucioles la nuit. */}
    <div className="wild">
      <svg className="butterfly" viewBox="-30 -24 60 48">
        <g className="fx-wing"><path d="M0 0C-8-26-32-22-26-4-24 4-8 4 0 0zM0 0C-20 2-22 20-10 20-4 19 0 8 0 0z" fill="#6E4BC4" /></g><g className="fx-wing"><path d="M0 0C8-26 32-22 26-4 24 4 8 4 0 0zM0 0C20 2 22 20 10 20 4 19 0 8 0 0z" fill="#6E4BC4" /></g>
        <path d="M0-10V12" stroke="#14352A" strokeWidth="3.5" strokeLinecap="round" /></svg>
      {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ left: `${(i * 41 + 8) % 94}%`, top: `${(i * 29 + 12) % 80}%`, animationDelay: `${-i * 1.1}s` }} />)}
    </div>
  </div>
);

export const Lamp = (props: Props) => (
  <svg viewBox="0 0 220 180" aria-hidden="true" {...props}>
    <defs><radialGradient id="lueur"><stop offset="0" stopColor="#FFD98A" stopOpacity=".55" /><stop offset="1" stopColor="#FFD98A" stopOpacity="0" /></radialGradient></defs>
    <ellipse cx="110" cy="90" rx="110" ry="90" fill="url(#lueur)" />
    <path d="M106 110h8v64h-8zM82 172h56v8H82z" fill="#C4761B" /><path d="M84 56h52l22 56H62z" fill="#FFE2A0" /><path d="M62 110h96v6H62z" fill="#F0B04A" />
  </svg>
);
export const Cat = (props: Props) => (
  <svg viewBox="0 0 150 66" aria-hidden="true" {...props}>
    <path d="M22 66c-4-30 26-44 58-38 22 4 36 18 36 38z" fill="#F0B04A" /><path d="M112 62c22 2 28-14 20-24" stroke="#F0B04A" strokeWidth="10" fill="none" strokeLinecap="round" />
    <circle cx="30" cy="42" r="20" fill="#F0B04A" /><path d="M14 32l2-20 14 12zM46 32V12L32 24z" fill="#F0B04A" />
    <path d="M20 42c2 3 6 3 8 0M34 42c2 3 6 3 8 0" stroke="#4A2512" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M29 48h4l-2 3z" fill="#4A2512" />
    <path d="M66 30l4 14M80 30l3 14M94 34l1 13" stroke="#C4761B" strokeWidth="5" strokeLinecap="round" />
  </svg>
);
export const Plant = (props: Props) => (
  <svg viewBox="0 0 90 140" aria-hidden="true" {...props}>
    <path d="M45 100C40 60 20 50 8 52c4 22 18 36 37 48zM45 100C44 50 60 24 78 22c2 30-12 58-33 78zM45 100C38 60 34 30 40 8c14 20 16 60 5 92z" fill="#5FA777" />
    <path d="M22 98h46l-6 42H28z" fill="#E0703C" /><path d="M18 94h54v12H18z" fill="#F08A52" />
  </svg>
);
export const Mug = (props: Props) => (
  <svg viewBox="0 0 66 84" aria-hidden="true" {...props}>
    <path d="M8 30h40v44a10 10 0 0 1-10 10H18A10 10 0 0 1 8 74z" fill="#FBF4E6" /><path d="M48 40h6a8 8 0 0 1 0 24h-6" stroke="#FBF4E6" strokeWidth="6" fill="none" />
    <path d="M20 22c-6-8 6-10 0-20M34 22c-6-8 6-10 0-20" stroke="#FBF4E6" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);

/** Vignettes du choix de thème. */
export const ScenePreview = ({ scene }: { scene: Scene }) => (
  <svg className="scene-preview" viewBox="0 0 120 100" aria-hidden="true">
    {scene === 'salon' && <>
      <path fill="#1D4A3C" d="M0 0h120v100H0z" /><ellipse cx="96" cy="16" rx="24" ry="18" fill="#FFD98A" opacity=".35" /><path d="M89 8h14l5 12H84z" fill="#FFE2A0" /><path d="M95 20h2v8h-2z" fill="#C4761B" />
      <path d="M8 28h104v72H8z" fill="#8A5229" /><path d="M13 33h94v28H13zM13 68h94v32H13z" fill="#3A1F10" />
      <path d="M17 39h10v22H17z" fill="#D9572B" /><path d="M28 43h9v18h-9z" fill="#E8D9A8" /><path d="M38 37h11v24H38z" fill="#7A1F3D" /><path d="M50 42h9v19h-9z" fill="#2F6B8A" /><path d="M82 38h15v23H82z" fill="#F7B733" />
      <path d="M17 76h12v24H17z" fill="#0B6573" /><path d="M30 73h9v27h-9z" fill="#5B3A7E" /><path d="M40 78h11v22H40z" fill="#F5EBDA" /><path d="M52 74h10v26H52z" fill="#9A3B19" /><path d="M63 77h10v23H63z" fill="#F0B04A" />
    </>}
    {scene === 'format' && <>
      <path fill="#2340C7" d="M0 0h120v44H0z" /><path fill="#FFB9CF" d="M0 44h120v29H0z" /><path fill="#FFC93C" d="M0 73h120v27H0z" />
      <path d="M8 8h44v7H8z" fill="#fff" /><path d="M8 22h22v22H8z" fill="#F7B733" /><path d="M35 22h22v22H35z" fill="#E9E4F7" /><circle cx="19" cy="36" r="6" fill="#E8452F" /><circle cx="46" cy="36" r="6" fill="#6E4BC4" />
      <path d="M8 50h30v6H8zM8 79h24v6H8z" fill="#14163A" /><path d="M8 60h14v13H8zM42 88h14v12H42z" fill="#7A1F3D" /><path d="M25 60h14v13H25zM8 88h14v12H8z" fill="#0E8C9A" /><path d="M42 60h14v13H42zM25 88h14v12H25z" fill="#1C1C22" />
    </>}
    {scene === 'fichier' && <>
      <path fill="#2B5A66" d="M0 0h120v100H0z" />
      {[['#F6C945', 6, 10], ['#F4A08E', 40, 38], ['#9CCBEA', 74, 66]].map(([fill, x, y]) => <g key={x}><path d={`M${x} ${y}h40v10H${x}z`} fill={String(fill)} /><path d={`M6 ${Number(y) + 9}h108v40H6z`} fill="#FCFCF9" /><path d={`M6 ${Number(y) + 9}h108v2H6z`} fill={String(fill)} />
        <path d={`M20 ${Number(y) + 16}h44M20 ${Number(y) + 23}h32`} stroke="#1E2430" strokeWidth="2.5" /></g>)}
      <path d="M16 19v81" stroke="#E58A84" /><path d="M84 82h24v9H84z" fill="none" stroke="#C2261F" strokeWidth="2" transform="rotate(-6 96 86)" />
    </>}
    {scene === 'noel' && <ChristmasPreview />}
    {scene === 'jardin' && <>
      <path fill="#BFE6F7" d="M0 0h120v60H0z" /><circle cx="94" cy="18" r="10" fill="#F7C531" /><path d="M0 34Q32 20 64 30t56-4v40H0z" fill="#8FCB6B" /><path d="M0 50q34-10 66-2t54-2v24H0z" fill="#5DAE57" /><path fill="#6B4028" d="M0 66h120v34H0z" />
      {[24, 60, 96].map((x, i) => <g key={x}><path d={`M${x} 64V34`} stroke={STEM} strokeWidth="3" /><g transform={`translate(${x} 32)`}><Bloom color={PETALS[i]!} r={14} total={i === 1 ? 8 : 5} /></g>
        <path d={`M${x - 12} 73h24v27h-24z`} fill={SEEDS[i]![0]} /><g transform={`translate(${x} 88)`}><Bloom color={SEEDS[i]![2]} r={9} /></g></g>)}
    </>}
  </svg>
);
