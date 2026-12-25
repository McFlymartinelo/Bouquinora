import { type CSSProperties, type ReactNode, useState } from 'react';
import type { Shelf } from '../lib/book';
import { today } from '../lib/book';
import { pick } from '../lib/hue';
import { christmasLine } from '../lib/noel';
import { playSound } from './sounds';

/* Dessins de l'ambiance de Noël, cachés aux lecteurs d'écran comme ceux de Decor.tsx.
   La neige, le feu et les guirlandes ne s'arrêtent pas ; toucher le village ajoute une bourrasque. */
type Props = { className?: string; style?: CSSProperties };
const GOLD = '#F2BE4A';
const BULBS = ['#FFD66B', '#FF7A6B', '#8FD3FF', '#A8E08A'];

/** Fond et texte des boules et des papiers cadeau. */
const BALLS = [['#C4202F', '#FFFFFF'], ['#F2BE4A', '#33200A'], ['#1F4E8C', '#FFFFFF'], ['#F1F6F9', '#16262E'], ['#6B2C6E', '#FFFFFF']] as const;
const PAPERS = [['#1F6B45', '#2B7F55', '#F2BE4A'], ['#F1F6F9', '#D9B0B4', '#C4202F'], ['#1F4E8C', '#2C60A3', '#F1F6F9'], ['#F2BE4A', '#E0A62C', '#8C1C2E']] as const;
export const BALL_COUNT = BALLS.length;
export const PAPER_COUNT = PAPERS.length;

const Fir = ({ x, y, h }: { x: number; y: number; h: number }) => (
  <g transform={`translate(${x} ${y}) scale(${h / 40})`}>
    <path d="M-2-4h4v6h-4z" fill="#5A3A22" /><path d="M0-40l9 14H5l8 12H7l8 11h-30l8-11h-6l8-12h-4z" fill="var(--sapin)" />
    <path d="M0-40l9 14-5-2-4 3-4-3-5 2zM-13-14l8-12 5 3 5-3 8 12-6-2-7 3-7-3z" fill="var(--neige)" />
  </g>
);
function House({ x, w, h, wall, windows = 2 }: { x: number; w: number; h: number; wall: string; windows?: number }) {
  return (
    <g transform={`translate(${x} 150)`}>
      <path d={`M${w * 0.68} ${-h - w * 0.52}h9v24h-9z`} fill="#7A3B2C" /><path d={`M${w * 0.68 - 2} ${-h - w * 0.52 - 4}h13v5h-13z`} fill="var(--neige)" />
      <path d={`M0 0V${-h}L${w / 2} ${-h - w * 0.48} ${w} ${-h}V0z`} fill={wall} />
      <path d={`M-7 ${-h + 5}L${w / 2} ${-h - w * 0.6} ${w + 7} ${-h + 5}q-5 6-9 0-5 5-9-3L${w / 2} ${-h - w * 0.32} 11 ${-h + 2}q-4 8-9 3-5 6-9 0z`} fill="var(--neige)" />
      {Array.from({ length: windows }, (_, i) => {
        const left = (w / (windows + 1)) * (i + 1) - 6;
        return <g key={i}><path d={`M${left} ${-h + 10}h12v14h-12z`} fill="var(--fenetre)" /><path d={`M${left + 6} ${-h + 10}v14M${left} ${-h + 17}h12`} stroke={wall} strokeWidth="1.5" /></g>;
      })}
    </g>
  );
}

/** Le village, la neige et le traîneau. Toucher le village fait tomber une bourrasque et repasser le traîneau. */
export function Village() {
  const [shake, setShake] = useState(0);
  return (
    <div className="village">
      <div className="snowfall" aria-hidden="true"><i /><i />{shake > 0 && <i key={`neige${shake}`} className="gust" />}
        <svg key={shake} className="sleigh" viewBox="0 0 150 40">
          <g fill="currentColor"><path d="M4 22h30q8 0 8-10h5q0 18-12 20H12Q4 32 4 22zM12 20q-2-14 7-15 8 0 8 15zM19 5q5-6 9-1l-4 3zM2 36h40q6 0 6-6h2q0 9-8 9H2z" />
            {[72, 104].map((x) => <path key={x} d={`M${x} 20q12-3 20 0l5-9-4-7 3 3 1-6 2 7 5-2-4 5 5 4-1 3-5-1-4 10 5 9-3 1-7-8h-10l-7 8-3-1 5-9z`} />)}</g>
          <path d="M46 20q14 6 28 1M94 21q6 4 12 0" stroke="currentColor" fill="none" />
        </svg>
      </div>
      <p className="countdown">{christmasLine(today())}</p>
      <div className="village-art">
        <svg className="hills" viewBox="0 0 412 150" preserveAspectRatio="none" aria-hidden="true"><path d="M0 74Q90 20 190 66T412 48V150H0z" fill="var(--colline)" /><path d="M0 116Q120 88 230 110T412 98V150H0z" fill="var(--neige)" /></svg>
        <svg className="houses" viewBox="0 0 412 150" aria-hidden="true">
          <g transform="translate(0 -18)">
            <Fir x={14} y={150} h={62} /><Fir x={148} y={146} h={48} /><Fir x={236} y={148} h={70} /><Fir x={396} y={150} h={74} />
            <House x={34} w={62} h={40} wall="#B5523B" /><House x={98} w={40} h={30} wall="#C98B50" windows={1} />
            <path d="M172 150v-68l14-40 14 40v68z" fill="#8C6A5A" /><path d="M169 84l17-50 17 50q-5 5-9-1-4 5-8 0-4 5-8 0-4 6-9 1z" fill="var(--neige)" /><path d="M186 22v14M181 27h10" stroke={GOLD} strokeWidth="2.5" /><path d="M180 126a6 6 0 0 1 12 0v24h-12zM181 92h10v12h-10z" fill="var(--fenetre)" />
            <House x={254} w={52} h={48} wall="#4F6F8F" /><House x={312} w={70} h={36} wall="#A8433F" windows={3} />
          </g>
          <path d="M0 140Q40 122 96 132T206 128 316 132 412 126V150H0z" fill="var(--neige)" />
        </svg>
        <button type="button" className="shake" aria-label="Faire neiger" onClick={() => {
          setShake(shake + 1);
          void playSound('grelots');
        }}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="var(--card)" stroke="var(--act)" strokeWidth="2" />
            {[0, 60, 120].map((turn) => <path key={turn} d="M24 11v26M19.5 13.500l4.5 4 4.5-4M19.5 34.500l4.5-4 4.5 4" transform={`rotate(${turn} 24 24)`} stroke="var(--act)" strokeWidth="2.2" fill="none" strokeLinecap="round" />)}</svg>
        </button>
      </div>
      <div className="eave" aria-hidden="true"><i /><i /></div>
    </div>
  );
}

const Fire = () => (
  <>
    <g className="flames"><path d="M0 0C-34-4-30-34-14-46c0 10 6 12 8 8C-8-54 2-66 10-74c-2 16 20 24 18 46 4-2 5-6 5-10C46-20 36-2 0 0z" fill="#F2701D" /><path d="M2 0c-20-2-20-20-8-30 2 6 6 6 6 2 0-8 4-14 8-18 0 12 14 16 12 30C18-6 12 0 2 0z" fill="#FFC23C" /></g>
    <path d="M-36-2l66-10 3 9-66 10zM-34-12l68 9-1 9-68-9z" fill="#6B3A1C" /><circle cx="33" cy="-7" r="4.5" fill="#D9A066" /><circle cx="-34" cy="-7" r="4.5" fill="#D9A066" />
  </>
);
const Stocking = ({ x, fill, cuff }: { x: number; fill: string; cuff: string }) => (
  <g transform={`translate(${x} 0)`}><path d="M2 12h26v38q12 5 14 14 0 12-14 11H14Q2 74 2 60z" fill={fill} /><path d="M27 75q15 1 15-11-1-5-6-9-9 5-9 20z" fill={cuff} /><rect x="-2" y="4" width="34" height="15" rx="6" fill={cuff} /></g>
);
/** La cheminée, sous les livres en cours. */
export const Hearth = () => (
  <svg className="hearth" viewBox="0 0 412 160" aria-hidden="true">
    <path d="M22 0h368v160H22z" fill="var(--pierre)" /><path d="M22 0h368v8H22z" fill="#0003" />
    <path d="M22 40h84M22 80h84M22 120h84M306 40h84M306 80h84M306 120h84M64 0v40M44 40v40M84 40v40M64 80v40M44 120v40M84 120v40M348 0v40M328 40v40M368 40v40M348 80v40M328 120v40M368 120v40" stroke="var(--joint)" strokeWidth="2.5" />
    <path d="M106 160V70q0-44 100-44t100 44v90z" fill="#24130E" /><path d="M106 70q0-44 100-44t100 44" stroke="var(--joint)" strokeWidth="6" fill="none" />
    <ellipse className="glow" cx="206" cy="132" rx="92" ry="52" fill="#F2701D" opacity=".3" /><g transform="translate(206 152) scale(1.3)"><Fire /></g>
    <Stocking x={36} fill="#C4202F" cuff="#F1F6F9" /><Stocking x={336} fill="#1F6B45" cuff="#F1F6F9" />
  </svg>
);

/** Le sapin s'étire derrière les boules, quel que soit leur nombre. */
export const Tree = ({ balls }: { balls: number }) => (
  <div className="tree" aria-hidden="true">
    <svg className="branches" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M50 0C56 14 68 22 80 28q-6 3-11 2 9 18 24 28-7 3-13 1 8 20 24 31-54 14-108 0 16-11 24-31-6 2-13-1 15-10 24-28-5 1-11-2C32 22 44 14 50 0z" fill="var(--sapin)" />
      <g fill="none" stroke={GOLD} strokeWidth="3" opacity=".75"><path vectorEffect="non-scaling-stroke" d="M36 19q16 9 33 2" /><path vectorEffect="non-scaling-stroke" d="M22 46q32 14 62 2" /><path vectorEffect="non-scaling-stroke" d="M8 77q46 17 88 2" /></g>
    </svg>
    <svg className="top" viewBox="-30 -30 60 60"><circle className="glow" r="29" fill={GOLD} opacity=".3" /><path d="M0-24l6.5 15.5 16.5 1.5-12.5 11L14 20 0 11.5-14 20l3.5-16L-23-7l16.5-1.500z" fill={GOLD} /></svg>
    {Array.from({ length: Math.min(6 + balls * 2, 26) }, (_, i) => {
      const y = 12 + ((i * 29) % 82);
      const half = 6 + y * 0.36;
      return <i key={i} className="bulb" style={{ top: `${y}%`, left: `${50 + (((i * 47) % 100) / 50 - 1) * half}%`, background: BULBS[i % BULBS.length], animationDelay: `${(i % 4) * 0.25}s` }} />;
    })}
  </div>
);
export const TreePot = () => (
  <svg className="tree-pot" viewBox="0 0 120 54" aria-hidden="true"><path d="M50 0h20v20H50z" fill="#5A3A22" /><path d="M22 14h76l-8 40H30z" fill={GOLD} /><path d="M16 10h88v13H16z" fill="#D99F2B" /><path d="M27 34h66" stroke="#C4202F" strokeWidth="7" /></svg>
);
export const ballStyle = (tint: number): CSSProperties => ({ background: BALLS[tint]![0], color: BALLS[tint]![1] });

const PATTERNS = (back: string, line: string) => [
  `repeating-linear-gradient(45deg, ${back} 0 10px, ${line} 10px 16px)`,
  `radial-gradient(circle, ${line} 4px, transparent 4.500px) 0 0 / 18px 18px ${back}`,
  `repeating-linear-gradient(90deg, ${back} 0 12px, ${line} 12px 16px)`,
];
export const paperStyle = (title: string, tint: number) => {
  const [back, line, ribbon] = PAPERS[tint]!;
  return { background: PATTERNS(back, line)[pick(title, 3)]!, '--ruban': ribbon } as CSSProperties;
};
export const Bow = (props: Props) => (
  <svg viewBox="0 0 80 36" aria-hidden="true" {...props}><path d="M40 28C22 40 4 32 6 16 8 0 30 6 40 28zM40 28c18 12 36 4 34-12C72 0 50 6 40 28z" fill="var(--ruban)" /><path d="M36 26C26 28 16 24 14 17M44 26c10 2 20-2 22-9" stroke="#0004" strokeWidth="2.5" fill="none" /><circle cx="40" cy="27" r="7" fill="var(--ruban)" stroke="#0003" strokeWidth="2" /></svg>
);

/** Fiche d'un livre à lire : il sort de son paquet. */
export function Unwrap({ title, children }: { title: string; children: ReactNode }) {
  const paper = paperStyle(title, pick(title, PAPER_COUNT));
  return (
    <div className="unwrap">
      <div className="unwrap-clip"><div className="rising">{children}</div></div>
      <div className="box" style={paper} aria-hidden="true"><span className="ribbon" /></div>
      <div className="lid" style={paper} aria-hidden="true"><Bow className="bow" /><span className="ribbon" /></div>
    </div>
  );
}
/** Fiche d'un livre lu : une boule s'allume par point de la note, l'étoile à cinq. */
export const RatedTree = ({ rating }: { rating: number | null }) => (
  <svg className="rated-tree" viewBox="0 0 200 270" aria-hidden="true">
    <path d="M90 220h20v30H90z" fill="#5A3A22" /><path d="M66 238h68l-7 32H73z" fill={GOLD} /><path d="M66 246h68" stroke="#C4202F" strokeWidth="6" />
    <path d="M100 26c10 30 26 46 44 58q-10 4-19 1 14 32 40 50-12 5-23 1 14 34 48 58-90 30-180 0 34-24 48-58-11 4-23-1 26-18 40-50-9 3-19-1c18-12 34-28 44-58z" fill="var(--sapin)" />
    <path d="M74 78q28 14 54 2M54 130q48 22 94 4M34 184q68 28 134 6" stroke={GOLD} strokeWidth="3" fill="none" />
    {[[100, 72], [76, 122], [126, 122], [64, 178], [134, 178]].map(([x, y], i) => {
      const on = i < (rating ?? 0);
      return <g key={i} transform={`translate(${x} ${y})`}>{on && <circle className="glow" r="22" fill="#FFE2A0" opacity=".35" />}<circle r="14" {...(on ? { fill: ['#E5394A', GOLD, '#6DB6F2', '#F1F6F9', '#E98BC0'][i] } : { fill: '#0003', stroke: '#F1F6F9', strokeWidth: 2, strokeDasharray: '4 4' })} />{on && <circle cx="-4" cy="-5" r="3.5" fill="#fffa" />}</g>;
    })}
    {rating === 5 && <circle cx="100" cy="24" r="26" fill={GOLD} opacity=".35" />}
    <path transform="translate(100 25)" d="M0-22l6 14 15 1.500L9.5 4 13 19 0 11-13 19-9.5 4-21-6.5-6-8z" {...(rating === 5 ? { fill: GOLD } : { fill: '#0003', stroke: GOLD, strokeWidth: 2 })} />
  </svg>
);
/** Fiche d'un livre en cours : le feu et un chocolat chaud. */
export const Fireside = () => (
  <svg className="fireside" viewBox="0 0 190 190" aria-hidden="true">
    <path d="M10 190V70Q10 14 95 14t85 56v120z" fill="var(--pierre)" /><path d="M30 190V84q0-46 65-46t65 46v106z" fill="#24130E" /><ellipse className="glow" cx="95" cy="156" rx="48" ry="34" fill="#F2701D" opacity=".35" />
    <g transform="translate(95 178) scale(1.2)"><Fire /></g>
    <g transform="translate(136 134)"><path d="M0 14h36v30a12 12 0 0 1-12 12H12A12 12 0 0 1 0 44z" fill="#C4202F" /><path d="M36 20h6a8 8 0 0 1 0 20h-6" stroke="#C4202F" strokeWidth="6" fill="none" /><path d="M0 26h36" stroke="#F1F6F9" strokeWidth="5" strokeDasharray="6 4" /><rect x="3" y="6" width="13" height="11" rx="3" fill="#fff" /><rect x="17" y="4" width="14" height="12" rx="3" fill="#F6E9E4" /></g>
  </svg>
);

/** Cadeau, flamme ou boule : l'état d'un livre. */
export const ChristmasStage = ({ shelf, ...props }: { shelf: Shelf } & Props) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
    {shelf === 'a-lire' && <><path d="M8 22h32v22H8z" fill="#1F6B45" /><path d="M5 15h38v9H5z" fill="#2B7F55" /><path d="M21 15h6v29h-6z" fill={GOLD} /><path d="M24 15C14 18 9 12 12 7s11 0 12 8zM24 15c10 3 15-3 12-8s-11 0-12 8z" fill={GOLD} stroke="#A86F12" /></>}
    {shelf === 'en-cours' && <g transform="translate(24 44) scale(.55)"><Fire /></g>}
    {shelf === 'lus' && <><path d="M24 4v7" stroke="#8A6A1C" strokeWidth="2.5" /><path d="M19 9h10v6H19z" fill="#D99F2B" /><circle cx="24" cy="29" r="15.5" fill="#C4202F" /><path d="M9 27q15 9 30 0v6q-15 9-30 0z" fill={GOLD} /><circle cx="18" cy="21" r="3" fill="#fff9" /></>}
  </svg>
);

export const ChristmasPreview = () => (
  <>
    <path fill="#17294F" d="M0 0h120v40H0z" /><circle cx="100" cy="11" r="6" fill="#FFF3C4" /><path d="M0 28q30-14 62-4t58-4v18H0z" fill="#DCEAF2" />
    <path d="M14 34V22l9-8 9 8v12z" fill="#B5523B" /><path d="M11 23l12-11 12 11z" fill="#fff" /><path d="M20 25h6v6h-6z" fill="#FFD66B" /><path d="M70 34V24l8-7 8 7v10z" fill="#4F6F8F" /><path d="M67 25l11-10 11 10z" fill="#fff" /><path d="M75 26h6v5h-6z" fill="#FFD66B" />
    {[8, 30, 50, 62, 92, 112].map((x, i) => <circle key={x} cx={x} cy={5 + ((i * 7) % 12)} r="1.5" fill="#fff" />)}
    <path fill="#A32638" d="M0 36h120v64H0z" /><path fill="#7A4A2A" d="M0 88h120v12H0z" /><path d="M0 33h120v5H0z" fill="#fff" />
    <path d="M6 58h48v5H6z" fill="#F1F6F9" /><path d="M10 63h40v28H10z" fill="#D8D2CC" /><path d="M18 91V76q0-8 12-8t12 8v15z" fill="#24130E" /><g transform="translate(30 90) scale(.24)"><Fire /></g>
    <path d="M14 43h10v15H14z" fill="#F2BE4A" /><path d="M27 41h11v17H27z" fill="#1F4E8C" />
    <path d="M86 44l15 20h-6l12 16h-7l10 12H62l10-12h-7l12-16h-6z" fill="#1F6B45" /><path d="M86 38l2 4 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5z" fill={GOLD} />
    {[[86, 60, '#E5394A'], [80, 74, GOLD], [93, 74, '#8FD3FF'], [74, 87, '#fff'], [87, 86, '#E5394A'], [99, 87, GOLD]].map(([x, y, fill]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={String(fill)} />)}
  </>
);
