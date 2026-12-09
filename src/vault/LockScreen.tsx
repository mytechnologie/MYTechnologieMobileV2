/** Écran verrouillé du coffre, comme la maquette validée (écran 1). */
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useVaultLock } from './VaultLock';
import { colors, radius, spacing, typography } from '../theme';

export function LockScreen() {
  const router = useRouter();
  const { unlock, unlocking, error, methodLabel } = useVaultLock();
  const asked = useRef(false);

  // Ouvre la demande tout de suite, comme Bitwarden ; le bouton reste là.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void unlock();
  }, [unlock]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <Pressable
        onPress={() => router.navigate('/(tabs)')}
        style={styles.back}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Retour à l'accueil"
      >
        <Ionicons name="chevron-back" size={22} color={colors.textOnNavy} />
        <Text style={styles.backText}>Accueil</Text>
      </Pressable>
      <View style={styles.center}>
        <Ionicons name="lock-closed-outline" size={64} color={colors.gold} />
        <Text style={styles.title}>Mots de passe</Text>
        <Text style={styles.sub}>
          Le coffre se verrouille après 2 minutes en arrière-plan.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          onPress={() => void unlock()}
          disabled={unlocking}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          {unlocking ? (
            <ActivityIndicator color={colors.navy} />
          ) : (
            <>
              <Ionicons name="scan-outline" size={22} color={colors.navy} />
              <Text style={styles.buttonText}>Déverrouiller avec {methodLabel}</Text>
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    minHeight: 44,
  },
  backText: { color: colors.textOnNavy, fontSize: typography.body },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.lg,
  },
  title: {
    color: colors.textOnNavy,
    fontSize: typography.h2,
    fontWeight: typography.weightBold,
  },
  sub: { color: '#B8C3D6', fontSize: typography.body, textAlign: 'center' },
  error: {
    color: '#FFD9D4',
    fontSize: typography.small,
    textAlign: 'center',
  },
  button: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
    minHeight: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  buttonText: {
    color: colors.navy,
    fontSize: typography.body,
    fontWeight: typography.weightBold,
  },
});
