import { plural } from './book';

/** Ce que dit le ciel du village, selon le jour (AAAA-MM-JJ). */
export function christmasLine(day: string) {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  if (month === 12 && date === 24) return 'C’est le réveillon !';
  if (month === 12 && date === 25) return 'Joyeux Noël !';
  if (month === 12 && date > 25) return 'Bonnes fêtes !';
  if (month === 1 && date === 1) return 'Bonne année !';
  const days = Math.round((Date.UTC(year, 11, 25) - Date.UTC(year, month - 1, date)) / 86_400_000);
  return `Noël dans ${plural(days, 'jour')}`;
}
