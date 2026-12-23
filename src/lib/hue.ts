import { useEffect, useState } from 'react';

/** Nombre stable tiré d'un texte, de 0 à n - 1. */
export const pick = (text: string, n: number) => [...text].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7) % n;

/** Teinte (0 à 359) la plus présente parmi des pixels RVBA, ou null si l'image est presque grise. */
export function mainHue(pixels: ArrayLike<number>): number | null {
  const bins = Array.from({ length: 18 }, () => ({ weight: 0, hue: 0 }));
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i]! / 255, pixels[i + 1]! / 255, pixels[i + 2]! / 255];
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (range < 0.12) continue;
    const hue = (60 * (max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range) + 360) % 360;
    const bin = bins[Math.floor(hue / 20) % 18]!;
    bin.weight += range;
    bin.hue += hue * range;
  }
  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  return best.weight > pixels.length / 4 / 40 ? Math.round(best.hue / best.weight) % 360 : null;
}

/** Teinte d'une couverture. Sans image, chaque titre garde la sienne. */
export function useHue(url: string | null, title: string): number {
  const [found, setFound] = useState<{ url: string; hue: number | null }>();
  useEffect(() => {
    if (!url) return;
    let live = true;
    const image = new Image();
    image.src = url;
    image.decode().then(() => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 24, height: 36 });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0, 24, 36);
      if (live) setFound({ url, hue: mainHue(context.getImageData(0, 0, 24, 36).data) });
    }).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [url]);
  return (found?.url === url ? found.hue : null) ?? pick(title, 360);
}
