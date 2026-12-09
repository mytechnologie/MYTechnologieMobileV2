/**
 * Verrou du coffre : Face ID / Touch ID / empreinte, ou le code de
 * l'appareil en secours. Le coffre se reverrouille après 2 minutes en
 * arrière-plan et à chaque relance de l'app (l'état vit en mémoire).
 *
 * Sans aucun verrou d'appareil (ni biométrie, ni code), l'ouverture est
 * refusée : un téléphone sans code ne doit pas montrer les accès clients.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export const VAULT_BACKGROUND_LOCK_MS = 2 * 60 * 1000;

interface VaultLockValue {
  unlocked: boolean;
  unlocking: boolean;
  error: string | null;
  /** Libellé du bouton : « Face ID », « Touch ID », « l'empreinte »… */
  methodLabel: string;
  unlock: () => Promise<void>;
  lock: () => void;
}

const Ctx = createContext<VaultLockValue | null>(null);

function labelFor(types: LocalAuthentication.AuthenticationType[]): string {
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'Face ID';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'Touch ID';
  return 'le code de l’appareil';
}

export function VaultLockProvider({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [methodLabel, setMethodLabel] = useState('Face ID');
  const backgroundAt = useRef<number | null>(null);

  useEffect(() => {
    LocalAuthentication.supportedAuthenticationTypesAsync()
      .then((t) => setMethodLabel(labelFor(t)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (next === 'background') {
        backgroundAt.current = Date.now();
      } else if (next === 'active' && backgroundAt.current != null) {
        if (Date.now() - backgroundAt.current >= VAULT_BACKGROUND_LOCK_MS) setUnlocked(false);
        backgroundAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  const unlock = useCallback(async () => {
    setUnlocking(true);
    setError(null);
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setError(
          'Activez un code ou Face ID sur ce téléphone pour ouvrir les mots de passe.',
        );
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Ouvrir les mots de passe',
        cancelLabel: 'Annuler',
        fallbackLabel: 'Utiliser le code',
        disableDeviceFallback: false,
      });
      if (res.success) {
        setUnlocked(true);
      } else if (res.error !== 'user_cancel' && res.error !== 'system_cancel' && res.error !== 'app_cancel') {
        setError('Identification refusée. Réessayez.');
      }
    } catch {
      setError('Identification indisponible sur cet appareil.');
    } finally {
      setUnlocking(false);
    }
  }, []);

  const lock = useCallback(() => setUnlocked(false), []);

  return (
    <Ctx.Provider value={{ unlocked, unlocking, error, methodLabel, unlock, lock }}>
      {children}
    </Ctx.Provider>
  );
}

export function useVaultLock(): VaultLockValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVaultLock hors de VaultLockProvider');
  return v;
}
