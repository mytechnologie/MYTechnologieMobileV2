/**
 * Fiche d'un accès : adresse (ouvrir), utilisateur et mot de passe masqués,
 * afficher / copier (chaque geste journalisé par le portail), notes
 * internes, derniers accès au journal. Le mot de passe affiché se
 * remasque après 30 s.
 */
import { useEffect, useState } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../../src/components/Screen';
import { Button, Card, SectionTitle } from '../../../src/components/Primitives';
import { EmptyState } from '../../../src/components/States';
import { credentials } from '../../../src/api/endpoints';
import { useQuery } from '../../../src/api/useApi';
import { useAuth } from '../../../src/auth/AuthContext';
import type { CredentialRevealAction } from '../../../src/api/types';
import {
  CATEGORY_LABEL_ONE,
  actionLabel,
  clientPath,
} from '../../../src/vault/categories';
import { CLIPBOARD_CLEAR_MS, copyPlain, copySecret } from '../../../src/vault/clipboard';
import { recall } from '../../../src/vault/store';
import { useToast } from '../../../src/vault/useToast';
import { formatDate } from '../../../src/lib/format';
import { colors, radius, spacing, typography } from '../../../src/theme';

const MASK = '••••••••••••';

/** Lien ouvrable : URL complète, sinon http:// devant une IP ou un domaine. */
function openableUrl(address: string): string | null {
  const a = address.trim();
  if (!a || /\s/.test(a)) return null;
  if (/^https?:\/\//i.test(a)) return a;
  if (/^[\w.-]+(:\d+)?(\/.*)?$/.test(a)) return `http://${a}`;
  return null;
}

export default function CredentialScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = typeof id === 'string' ? recall(id) : null;
  const [password, setPassword] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [busy, setBusy] = useState<CredentialRevealAction | null>(null);
  const [logKey, setLogKey] = useState(0);

  const logQ = useQuery(
    () => (item ? credentials.log(item.clientId, item.id) : Promise.resolve([])),
    [item?.id, logKey],
  );

  // Remasque le mot de passe affiché, comme le portail.
  useEffect(() => {
    if (password == null) return;
    const t = setTimeout(() => setPassword(null), CLIPBOARD_CLEAR_MS);
    return () => clearTimeout(t);
  }, [password]);

  if (!item) {
    return (
      <Screen>
        <EmptyState
          icon="key-outline"
          title="Accès introuvable"
          message="Revenez à la liste pour ouvrir cet accès."
        />
        <Button title="Retour à la liste" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const run = async (action: CredentialRevealAction) => {
    setBusy(action);
    try {
      if (action === 'revealed' && password != null) {
        setPassword(null);
        return;
      }
      const secret = await credentials.reveal(item.id, action);
      if (action === 'revealed') setPassword(secret.password ?? '');
      if (action === 'username_revealed') setUsername(secret.username);
      if (action === 'copied') {
        if (!secret.password) throw new Error('Mot de passe introuvable.');
        await copySecret(secret.password);
        toast.show('Copié · effacé du presse-papiers dans 30 s');
      }
      if (action === 'username_copied') {
        await copySecret(secret.username);
        toast.show('Utilisateur copié');
      }
      setLogKey((k) => k + 1);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Action impossible.');
    } finally {
      setBusy(null);
    }
  };

  const url = item.address ? openableUrl(item.address) : null;

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          title: CATEGORY_LABEL_ONE[item.category],
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/(tabs)/passwords/form', params: { id: item.id } })}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.headerLink}>Modifier</Text>
            </Pressable>
          ),
        }}
      />
      <Screen scroll edges={['left', 'right']}>
        <Text style={styles.title}>{item.systemName}</Text>
        <Text style={styles.sub}>{clientPath(item.parentName, item.clientName)}</Text>

        <Card style={styles.card}>
          {item.address ? (
            <Field label="Adresse" value={item.address}>
              {url ? (
                <Small title="Ouvrir" onPress={() => void Linking.openURL(url)} />
              ) : null}
              <Small
                title="Copier"
                onPress={() => {
                  void copyPlain(item.address ?? '');
                  toast.show('Adresse copiée');
                }}
              />
            </Field>
          ) : null}
          <Field label="Utilisateur" value={username ?? item.username} mono>
            <Small
              title="Copier"
              loading={busy === 'username_copied'}
              onPress={() => void run('username_copied')}
            />
          </Field>
          <Field label="Mot de passe" value={password ?? MASK} mono last>
            <Small
              title={password != null ? 'Masquer' : 'Afficher'}
              loading={busy === 'revealed'}
              onPress={() => void run('revealed')}
            />
            <Small
              title="Copier"
              primary
              loading={busy === 'copied'}
              onPress={() => void run('copied')}
            />
          </Field>
        </Card>

        {item.notes ? (
          <Card style={styles.card}>
            <Text style={styles.label}>Notes internes</Text>
            <Text style={styles.notes}>{item.notes}</Text>
          </Card>
        ) : null}
        {item.visibleToClient ? (
          <Text style={styles.shared}>Partagé dans le portail client.</Text>
        ) : null}

        <SectionTitle>Journal d'accès</SectionTitle>
        <Card style={styles.card}>
          {logQ.loading && !logQ.data ? (
            <ActivityIndicator color={colors.navy} />
          ) : (logQ.data ?? []).length === 0 ? (
            <Text style={styles.muted}>
              {logQ.error ? 'Journal indisponible.' : 'Aucune consultation récente.'}
            </Text>
          ) : (
            (logQ.data ?? []).map((e) => (
              <View key={e.id} style={styles.logRow}>
                <Text style={styles.logText}>
                  {String(e.accessedBy) === user?.id ? 'Vous' : 'Un membre de l’équipe'} ·{' '}
                  {actionLabel(e.action)}
                </Text>
                <Text style={styles.muted}>{formatDate(e.accessedAt)}</Text>
              </View>
            ))
          )}
        </Card>
      </Screen>
      {toast.node}
    </View>
  );
}

function Field({
  label,
  value,
  mono,
  last,
  children,
}: {
  label: string;
  value: string;
  mono?: boolean;
  last?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <View style={[styles.field, !last && styles.fieldBorder]}>
      <View style={styles.fieldText}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, mono && styles.mono]} selectable={false}>
          {value}
        </Text>
      </View>
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

function Small({
  title,
  onPress,
  primary,
  loading,
}: {
  title: string;
  onPress: () => void;
  primary?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => [styles.small, primary && styles.smallPrimary, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.navy} />
      ) : (
        <Text style={styles.smallText}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  headerLink: { color: colors.gold, fontSize: typography.body, fontWeight: typography.weightSemibold },
  title: { fontSize: typography.h2, fontWeight: typography.weightBold, color: colors.text },
  sub: { fontSize: typography.small, color: colors.textMuted, marginTop: 2, marginBottom: spacing.lg },
  card: { marginBottom: spacing.lg, padding: 0, overflow: 'hidden' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
  },
  fieldBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  fieldText: { flex: 1, minWidth: 0 },
  label: { fontSize: typography.tiny, color: colors.textMuted, marginBottom: 2 },
  value: { fontSize: typography.body, color: colors.text, fontWeight: typography.weightMedium },
  mono: { fontFamily: typography.fontMono, letterSpacing: 0.5 },
  actions: { flexDirection: 'row', gap: spacing.xs },
  small: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPrimary: { backgroundColor: colors.gold, borderColor: colors.gold },
  smallText: { color: colors.navy, fontSize: typography.small, fontWeight: typography.weightSemibold },
  pressed: { opacity: 0.7 },
  notes: { fontSize: typography.body, color: colors.text, lineHeight: 22, padding: spacing.md, paddingTop: 0 },
  shared: { fontSize: typography.small, color: colors.info, marginTop: -spacing.sm, marginBottom: spacing.lg },
  muted: { fontSize: typography.small, color: colors.textMuted },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  logText: { flex: 1, fontSize: typography.small, color: colors.text },
});
