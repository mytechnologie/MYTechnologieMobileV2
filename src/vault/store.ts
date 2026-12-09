/**
 * Dernière liste chargée, pour ouvrir une fiche sans nouvelle requête.
 * Le portail n'a pas de lecture d'un accès par id (hors révélation
 * journalisée). Rien de secret ici : jamais le mot de passe. Vidé à
 * chaque ouverture du coffre par un autre compte (voir passwords/_layout).
 */
import type { CredentialItem } from '../api/types';

const items = new Map<string, CredentialItem>();

export function remember(list: CredentialItem[]): void {
  for (const item of list) items.set(item.id, item);
}

export function recall(id: string): CredentialItem | null {
  return items.get(id) ?? null;
}

export function forget(id: string): void {
  items.delete(id);
}

/** Changement de compte : rien de l'usager précédent ne doit rester. */
export function forgetAll(): void {
  items.clear();
}
