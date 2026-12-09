/**
 * Générateur de mots de passe. Hasard : expo-crypto (générateur
 * cryptographique de l'appareil), jamais Math.random.
 */
import { getRandomBytes } from 'expo-crypto';

export interface GeneratorOptions {
  length: number;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Retire 0/O, 1/l/I : plus facile à dicter ou à taper sur un panneau. */
  avoidAmbiguous: boolean;
}

export const DEFAULT_GENERATOR: GeneratorOptions = {
  length: 20,
  upper: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: false,
};

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
/** Symboles acceptés par la plupart des NVR, centrales et routeurs. */
const SYMBOLS = '!@#$%*-_=+?';
const AMBIGUOUS = /[0O1lI]/g;

export type RandomSource = (n: number) => Uint8Array;

/** Entier uniforme dans [0, max) sans biais de modulo. */
function uniform(max: number, random: RandomSource): number {
  const limit = 256 - (256 % max);
  for (;;) {
    const b = random(1)[0] ?? 255;
    if (b < limit) return b % max;
  }
}

function pools(o: GeneratorOptions): string[] {
  const clean = (s: string) => (o.avoidAmbiguous ? s.replace(AMBIGUOUS, '') : s);
  const list = [clean(LOWER)];
  if (o.upper) list.push(clean(UPPER));
  if (o.digits) list.push(clean(DIGITS));
  if (o.symbols) list.push(SYMBOLS);
  return list;
}

/**
 * Au moins un caractère de chaque famille choisie, puis mélange
 * (Fisher-Yates) pour que leur position ne soit pas prévisible.
 */
export function generatePassword(
  options: GeneratorOptions,
  random: RandomSource = getRandomBytes,
): string {
  const length = Math.max(MIN_LENGTH, Math.min(MAX_LENGTH, Math.round(options.length)));
  const families = pools(options);
  const all = families.join('');
  const chars = families.map((f) => f[uniform(f.length, random)]);
  while (chars.length < length) chars.push(all[uniform(all.length, random)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = uniform(i + 1, random);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export type Strength = { label: string; level: 0 | 1 | 2 | 3 };

/** Estimation simple par entropie (taille de l'alphabet × longueur). */
export function strengthOf(password: string): Strength {
  if (!password) return { label: '—', level: 0 };
  let alphabet = 0;
  if (/[a-z]/.test(password)) alphabet += 26;
  if (/[A-Z]/.test(password)) alphabet += 26;
  if (/\d/.test(password)) alphabet += 10;
  if (/[^a-zA-Z\d]/.test(password)) alphabet += 12;
  const bits = password.length * Math.log2(Math.max(alphabet, 2));
  if (bits >= 100) return { label: 'Très fort', level: 3 };
  if (bits >= 70) return { label: 'Fort', level: 2 };
  if (bits >= 45) return { label: 'Moyen', level: 1 };
  return { label: 'Faible', level: 0 };
}
