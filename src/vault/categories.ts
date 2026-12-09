/** Libellés et icônes des catégories d'accès, mêmes noms que le portail. */
import type { Ionicons } from '@expo/vector-icons';
import type { CredentialCategory } from '../api/types';

export const CATEGORY_LABELS: Record<CredentialCategory, string> = {
  camera: 'Caméras',
  alarm: 'Alarme',
  network: 'Réseau',
  windows: 'Windows',
  access: 'Accès',
  other: 'Autre',
};

/** Singulier, pour une fiche. */
export const CATEGORY_LABEL_ONE: Record<CredentialCategory, string> = {
  camera: 'Caméra',
  alarm: 'Alarme',
  network: 'Réseau',
  windows: 'Windows',
  access: 'Contrôle d’accès',
  other: 'Autre',
};

export const CATEGORY_ICONS: Record<CredentialCategory, keyof typeof Ionicons.glyphMap> = {
  camera: 'videocam-outline',
  alarm: 'notifications-outline',
  network: 'git-network-outline',
  windows: 'desktop-outline',
  access: 'key-outline',
  other: 'ellipsis-horizontal-circle-outline',
};

/** « Groupe › Immeuble » ou le nom seul. */
export function clientPath(parentName: string | null, clientName: string | null): string {
  const name = clientName?.trim() || 'Client';
  const parent = parentName?.trim();
  return parent ? `${parent} › ${name}` : name;
}

/** Libellé lisible d'une action du journal (credential_access_log.action). */
export function actionLabel(action: string): string {
  if (action === 'revealed') return 'mot de passe affiché';
  if (action === 'copied') return 'mot de passe copié';
  if (action === 'username_revealed') return 'utilisateur affiché';
  if (action === 'username_copied') return 'utilisateur copié';
  if (action === 'removed') return 'retiré';
  if (action === 'pdf_exported') return 'exporté en PDF';
  if (action.startsWith('pdf_client_accepte')) return 'PDF téléchargé par le client';
  return action;
}
