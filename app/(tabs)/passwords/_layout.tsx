/**
 * Coffre à mots de passe — pile sous l'onglet (masqué), ouverte depuis
 * l'accueil. Verrouillé par Face ID / code de l'appareil (src/vault).
 */
import { Stack, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { useAuth } from '../../../src/auth/AuthContext';
import { canAccess } from '../../../src/auth/access';
import { LockScreen } from '../../../src/vault/LockScreen';
import { forgetAll } from '../../../src/vault/store';
import { useVaultLock } from '../../../src/vault/VaultLock';
import { colors, spacing, typography } from '../../../src/theme';

export const unstable_settings = { initialRouteName: 'index' };

function HomeBackLink() {
  const router = useRouter();
  return (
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
  );
}

export default function PasswordsLayout() {
  const { user, mode } = useAuth();
  const router = useRouter();
  const { unlocked, lock } = useVaultLock();
  const allowed = !!user && canAccess('passwords', user, mode);

  useEffect(() => {
    if (user && !allowed) router.replace('/(tabs)');
  }, [user, allowed, router]);

  // Montage, déconnexion ou changement de compte : on referme et on
  // oublie les fiches chargées par le compte précédent.
  useEffect(() => {
    lock();
    forgetAll();
  }, [user?.id, lock]);

  if (!allowed) return null;
  if (!unlocked) return <LockScreen />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: colors.textOnNavy,
        headerTitleStyle: { fontWeight: typography.weightSemibold },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Mots de passe',
          headerBackVisible: false,
          headerLeft: () => <HomeBackLink />,
        }}
      />
      <Stack.Screen name="[id]" options={{ title: 'Accès' }} />
      <Stack.Screen name="form" options={{ title: 'Nouvel identifiant' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.xs,
    marginRight: spacing.sm,
  },
  backText: {
    color: colors.textOnNavy,
    fontSize: typography.body,
    fontWeight: typography.weightMedium,
  },
});
