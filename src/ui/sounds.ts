import voiceUrl from '../assets/sons/pere-noel.mp3';
import type { Book } from '../lib/book';
import { currentTheme, isSoundOn } from '../theme';

/* Sons du thème de Noël, fabriqués par le navigateur. Seule la voix du père Noël est un enregistrement, gardé hors connexion.
   Un seul son à la fois, et rien tant que « Sons » n'est pas activé dans les réglages. */
export type Sound = 'grelots' | 'pas' | 'papier' | 'feu';
type Out = { ctx: BaseAudioContext; to: AudioNode; at: number };

const between = (min: number, max: number) => min + Math.random() * (max - min);

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return buffer;
}
/** Un volume qui monte en `attack` secondes, puis s'éteint au bout de `length`. */
function envelope({ ctx, to }: Out, start: number, length: number, volume: number, attack: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(to);
  return gain;
}
/** Un grain de bruit filtré : flocon écrasé, pli de papier ou étincelle. */
function grain(out: Out, delay: number, length: number, volume: number, type: BiquadFilterType, frequency: number, attack = 0.002) {
  const start = out.at + delay;
  const source = out.ctx.createBufferSource();
  source.buffer = noise(out.ctx);
  source.loop = true;
  const filter = out.ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  source.connect(filter).connect(envelope(out, start, length, volume, attack));
  source.start(start, Math.random() * 1.9);
  source.stop(start + length);
}
/** Un grelot : quelques notes aiguës qui ne s'accordent pas tout à fait. */
function bell(out: Out, delay: number, volume: number) {
  const start = out.at + delay;
  const pitch = between(2700, 3300);
  [1, 1.47, 2.09].forEach((ratio, i) => {
    const length = 0.26 - i * 0.06;
    const tone = out.ctx.createOscillator();
    tone.frequency.value = pitch * ratio;
    tone.connect(envelope(out, start, length, volume / (i + 1), 0.002));
    tone.start(start);
    tone.stop(start + length);
  });
}

/** Chaque son : sa durée en secondes, son volume, et comment il se joue. Le hasard évite d'entendre deux fois le même. */
export const SOUNDS: Record<Sound, { length: number; volume: number; make: (out: Out) => void }> = {
  // Le traîneau s'approche, passe, puis s'éloigne.
  grelots: { length: 3.6, volume: 1, make: (out) => {
    for (let i = 0; i < 15; i++) {
      const near = Math.sin((Math.PI * (i + 0.5)) / 15);
      for (let j = 0; j < 3; j++) bell(out, i * 0.22 + between(0, 0.05), near * (i % 2 ? 0.07 : 0.12));
    }
  } },
  // Trois pas : le talon s'enfonce, puis la neige crisse sous la semelle.
  pas: { length: 1.4, volume: 2.4, make: (out) => {
    for (let step = 0; step < 3; step++) {
      const start = step * 0.43 + between(0, 0.03);
      const volume = 1 - step * 0.22;
      grain(out, start, 0.13, volume * 0.5, 'lowpass', 220, 0.015);
      for (let i = 0; i < 26; i++) grain(out, start + 0.01 + i * 0.008, between(0.012, 0.035), volume * between(0.08, 0.36) * (1 - i / 34), 'bandpass', between(1400, 3800));
    }
  } },
  // Le papier se froisse par à-coups pendant que le livre sort.
  papier: { length: 1.2, volume: 1.5, make: (out) => {
    for (let fold = 0; fold < 5; fold++) {
      const start = fold * 0.19 + between(0, 0.07);
      grain(out, start, 0.2, 0.06, 'highpass', 3000, 0.05);
      for (let i = 0; i < 14; i++) grain(out, start + between(0, 0.17), between(0.005, 0.025), between(0.06, 0.32), 'bandpass', between(2500, 7500), 0.001);
    }
  } },
  // Un souffle grave et des étincelles, qui s'éteignent tout seuls.
  feu: { length: 6, volume: 1.7, make: (out) => {
    // Assez haut pour s'entendre sur le petit haut-parleur d'un téléphone.
    for (let i = 0; i < 6; i++) grain(out, i * 0.75, 2.2, 0.3 - i * 0.03, 'lowpass', between(420, 620), 0.8);
    for (let t = 0.3; t < 5.2; t += between(0.03, 0.3)) grain(out, t, between(0.006, 0.03), between(0.08, 0.45) * (1 - t / 7), 'bandpass', between(900, 4200), 0.001);
  } },
};

let ctx: AudioContext | null = null;
let playing: GainNode | null = null;
let rest = 0;

let voice: Promise<AudioBuffer> | null = null;
/** « Ho ho ho ! », par-dessus les grelots. Sans la voix, le traîneau passe quand même. */
async function laugh(own: AudioContext, to: GainNode, at: number) {
  voice ??= fetch(voiceUrl).then((answer) => answer.arrayBuffer()).then((data) => own.decodeAudioData(data));
  try {
    const buffer = await voice;
    if (playing !== to) return;
    const source = own.createBufferSource();
    const gain = own.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.6;
    source.connect(gain).connect(to);
    source.start(Math.max(at, own.currentTime));
  } catch (error) {
    voice = null;
    console.error(error);
  }
}

/** Éteint le son en cours, en douceur. */
export function hush() {
  clearTimeout(rest);
  if (!ctx || !playing) return;
  playing.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  const old = playing;
  playing = null;
  setTimeout(() => old.disconnect(), 400);
  rest = window.setTimeout(() => void ctx?.suspend(), 500);
}

export async function playSound(sound: Sound, withVoice = false) {
  hush();
  // Avant le premier appui, le navigateur refuserait le son, ou le jouerait en retard.
  if (!isSoundOn() || currentTheme() !== 'noel' || document.hidden || navigator.userActivation?.hasBeenActive === false) return;
  try {
    if (!ctx) {
      // Sur iPhone : respecte le mode silencieux et ne coupe pas la musique en cours.
      const { audioSession } = navigator as { audioSession?: { type: string } };
      if (audioSession) audioSession.type = 'ambient';
      ctx = new AudioContext();
      document.addEventListener('visibilitychange', () => document.hidden && hush());
    }
    clearTimeout(rest);
    const gain = ctx.createGain();
    gain.gain.value = SOUNDS[sound].volume;
    gain.connect(ctx.destination);
    playing = gain;
    const asked = performance.now();
    await ctx.resume();
    // Un autre son a pris la place, ou celui-ci arriverait trop tard.
    if (playing !== gain) return;
    if (performance.now() - asked > 800) return hush();
    const { length, make } = SOUNDS[sound];
    const at = ctx.currentTime + 0.03;
    make({ ctx, to: gain, at });
    if (withVoice) void laugh(ctx, gain, at + 0.9);
    rest = window.setTimeout(hush, length * 1000 + 200);
  } catch (error) {
    // Un son en panne ne doit jamais gêner l'application.
    console.error(error);
  }
}

/** Un bruit à chaque appui lasse vite : la plupart du temps, il ne se passe rien. */
const CHANCES: Record<Sound, number> = { grelots: 1 / 2, pas: 1 / 6, papier: 1 / 3, feu: 1 / 3 };
const lucky = (chance: number) => Math.random() < chance;

let passed = false;
/** Le traîneau passe. On l'entend, avec le père Noël, la première fois ; ensuite, c'est selon la chance. */
export function playSleigh() {
  if (!isSoundOn()) return;
  if (!passed || lucky(CHANCES.grelots)) void playSound('grelots', !passed || lucky(1 / 2));
  passed = true;
}
/** Un écran s'ouvre : le bruit de l'écran quitté s'éteint, et le sien se joue parfois. */
export function playArrival(path: string, books: Pick<Book, 'id' | 'shelf'>[]) {
  const sound = arrivalSound(path, books);
  if (lucky(CHANCES[sound])) void playSound(sound);
  else hush();
}

/** Le son d'un écran qui s'ouvre : le paquet, le feu, ou des pas dans la neige. */
export function arrivalSound(path: string, books: Pick<Book, 'id' | 'shelf'>[]): Sound {
  const id = /^\/livre\/([^/]+)$/.exec(path)?.[1];
  const shelf = id && books.find((book) => book.id === id)?.shelf;
  return shelf === 'a-lire' ? 'papier' : shelf === 'en-cours' ? 'feu' : 'pas';
}
