import { useTheme } from '../theme';

const PATHS = {
  search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l5 5',
  'a-lire': 'M6.5 3.5h11v17L12 16l-5.5 4.5z',
  'en-cours': 'M12 6.5C9.5 4.800 6.500 4.500 3 5v13.500c3.500-.5 6.500-.2 9 1.500 2.500-1.700 5.500-2 9-1.500V5c-3.500-.5-6.500-.2-9 1.500zM12 6.500V20',
  lus: 'M4.500 12.500l5 5L20 7',
  plus: 'M12 4.500v15M4.500 12h15',
  scan: 'M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M8 8.500v7M11 8.500v7M13.500 8.500v7M16.500 8.500v7',
  pen: 'M4 20l1-4.500L16.500 4 20 7.500 8.500 19z',
  back: 'M15 4.500L7.500 12l7.500 7.500',
  next: 'M9 4.500l7.500 7.500L9 19.500',
  shelf: 'M3 20h18M5 20V6h4v14M9 20V4h4v16M14.500 7.200l3.600-1L21 19.500',
  pile: 'M4 20h16M5 16h14v4H5zM7 11.500h11V16H7zM5.500 7H16v4.500H5.500z',
  save: 'M12 3.500v11M7.500 10.500L12 15l4.500-4.500M4 16v4.500h16V16',
  load: 'M12 15V4M7.500 8.500L12 4l4.500 4.500M4 16v4.500h16V16',
  camera: 'M3 7.500h4.500L9 5h6l1.500 2.500H21V19H3zM15.500 13a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z',
  photo: 'M3.500 5h17v14h-17zM4 17l5-5.500 4 4 2.500-2.500 4.500 4.500M16 9v.1',
  offline: 'M3 9.500c5.500-4.700 12.500-4.700 18 0M6.500 13.300c3.300-2.700 7.700-2.700 11 0M12 18.500v.1M4 3l16 18',
  trash: 'M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 14h10l1-14M10 10.500v6M14 10.500v6',
  torch: 'M13 3L5.500 13.500H11L10 21l8-11h-5.500z',
  close: 'M5.500 5.500l13 13M18.500 5.500l-13 13',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v6M12 16.500v.1',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M18.500 7a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM10.500 17a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
    <path d={PATHS[name]} />
  </svg>
);
const STAR = 'M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700L12 17.600 6 20.900l1.300-6.700-5-4.700 6.800-.8z';
/** Au jardin, un pétale remplace l'étoile. */
export const Star = ({ on, size = 32 }: { on: boolean; size?: number }) => {
  const petal = useTheme() === 'jardin';
  return <svg className={on ? 'star on' : 'star'} viewBox="0 0 24 24" aria-hidden="true" style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
    <path d={petal ? 'M12 2c7.500 6.500 7.500 14 0 20-7.500-6-7.500-13.500 0-20z' : STAR} />
  </svg>;
};
