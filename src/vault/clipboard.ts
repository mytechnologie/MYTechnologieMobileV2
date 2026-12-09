/**
 * Copie d'un secret : le presse-papiers est vidé 30 s plus tard.
 *
 * On ne relit pas le presse-papiers avant de le vider : sur iOS, une
 * lecture affiche « Autoriser le collage ? » à chaque fois. Une nouvelle
 * copie dans l'app repart à zéro.
 */
import * as Clipboard from 'expo-clipboard';

export const CLIPBOARD_CLEAR_MS = 30_000;

let timer: ReturnType<typeof setTimeout> | null = null;

export async function copySecret(value: string): Promise<void> {
  await Clipboard.setStringAsync(value);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void Clipboard.setStringAsync('').catch(() => undefined);
  }, CLIPBOARD_CLEAR_MS);
}

/** Adresse, nom de système : rien de secret, pas de minuterie. */
export async function copyPlain(value: string): Promise<void> {
  await Clipboard.setStringAsync(value);
}
