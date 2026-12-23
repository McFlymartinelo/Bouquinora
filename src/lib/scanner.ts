import { parseIsbn } from './isbn';

export type CameraProblem = 'insecure' | 'denied' | 'missing' | 'busy';
export class CameraError extends Error {
  constructor(readonly problem: CameraProblem) {
    super(problem);
  }
}
export interface Scan {
  stop(): void;
  /** Absent si le téléphone n'a pas de lampe pilotable. */
  setTorch?: (on: boolean) => Promise<void>;
}
type Reader = (video: HTMLVideoElement) => Promise<string[]>;

interface Detector { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> }
declare const BarcodeDetector: { new (options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> };

/** Le lecteur du téléphone s'il existe, sinon ZXing, servi par l'application elle-même. */
async function openReader(): Promise<Reader> {
  if ('BarcodeDetector' in globalThis && (await BarcodeDetector.getSupportedFormats().catch(() => [] as string[])).includes('ean_13')) {
    const detector = new BarcodeDetector({ formats: ['ean_13'] });
    let fallback: Reader | undefined;
    return async (video) => {
      if (fallback) return fallback(video);
      try {
        return (await detector.detect(video)).map((code) => code.rawValue);
      } catch (error) {
        // Annoncé mais inutilisable, par exemple sans les services Google.
        console.warn(error);
        fallback = await openZxing();
        return [];
      }
    };
  }
  return openZxing();
}

async function openZxing(): Promise<Reader> {
  const [{ prepareZXingModule, readBarcodes }, { default: wasmUrl }] = await Promise.all([
    import('zxing-wasm/reader'), import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]);
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  return async (video) => {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);
    const codes = await readBarcodes(context.getImageData(0, 0, canvas.width, canvas.height), { formats: ['EAN13'], maxNumberOfSymbols: 4 });
    return codes.map((code) => code.text);
  };
}

/** Ouvre la caméra arrière. `onIsbn` est appelé une fois ; `onOther` quand le code lu n'est pas celui d'un livre. */
export async function startScan(video: HTMLVideoElement, onIsbn: (isbn: string) => void, onOther: () => void): Promise<Scan> {
  if (!navigator.mediaDevices) throw new CameraError('insecure');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    throw new CameraError(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' ? 'missing' : 'busy');
  }
  let stopped = false;
  const stop = () => {
    stopped = true;
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };
  try {
    const reader = await openReader();
    const track = stream.getVideoTracks()[0]!;
    // `torch` et `focusMode` ne sont pas décrits par les types du navigateur.
    const can = (track.getCapabilities?.() ?? {}) as { torch?: boolean; focusMode?: string[] };
    const apply = (set: object) => track.applyConstraints({ advanced: [set as MediaTrackConstraintSet] });
    if (can.focusMode?.includes('continuous')) void apply({ focusMode: 'continuous' }).catch(() => {});
    video.srcObject = stream;
    await video.play().catch(() => {});
    void read(video, reader, () => stopped, onOther).then((isbn) => {
      stop();
      if (isbn) onIsbn(isbn);
    });
    return { stop, setTorch: can.torch ? (on) => apply({ torch: on }) : undefined };
  } catch (error) {
    stop();
    throw error;
  }
}

async function read(video: HTMLVideoElement, reader: Reader, stopped: () => boolean, onOther: () => void) {
  let previous = '';
  while (!stopped()) {
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
      const codes = await reader(video).catch((error) => (console.warn(error), []));
      const isbn = codes.map(parseIsbn).find((code) => code) ?? '';
      const seen = isbn || codes[0] || '';
      // Deux lectures identiques de suite : un reflet peut produire un faux code valide.
      if (seen && seen === previous && !stopped()) {
        if (isbn) return isbn;
        onOther();
      }
      previous = seen;
    }
    await new Promise((resolve) => setTimeout(resolve, 90));
  }
  return null;
}
