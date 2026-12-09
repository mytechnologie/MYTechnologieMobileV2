/**
 * Ajout ou modification d'un identifiant, avec générateur. En
 * modification, un mot de passe vide garde l'actuel (comme le portail).
 * Le partage au portail client se règle au portail web.
 */
import { useEffect, useMemo, useState } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../../src/components/Screen';
import { Button, Card, TextField } from '../../../src/components/Primitives';
import { EntityPicker } from '../../../src/components/EntityPicker';
import { clients as clientsApi, credentials } from '../../../src/api/endpoints';
import { useMutation, useQuery } from '../../../src/api/useApi';
import {
  CREDENTIAL_CATEGORIES,
  type CredentialCategory,
} from '../../../src/api/types';
import { CATEGORY_LABEL_ONE, clientPath } from '../../../src/vault/categories';
import {
  DEFAULT_GENERATOR,
  MAX_LENGTH,
  MIN_LENGTH,
  generatePassword,
  strengthOf,
  type GeneratorOptions,
} from '../../../src/vault/generator';
import { forget, recall } from '../../../src/vault/store';
import { colors, radius, spacing, typography } from '../../../src/theme';

const LENGTH_STEPS = [12, 16, 20, 24, 32];

export default function CredentialFormScreen() {
  const router = useRouter();
  const { id: idParam } = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof idParam === 'string' && idParam ? idParam : null;
  const existing = editingId ? recall(editingId) : null;

  const clientsQ = useQuery(() => clientsApi.list({ avecParent: true }), []);
  const add = useMutation(credentials.add);
  const update = useMutation((input: Parameters<typeof credentials.add>[0]) =>
    credentials.update(editingId ?? '', input),
  );

  const [clientId, setClientId] = useState<string | null>(
    existing ? String(existing.clientId) : null,
  );
  const [category, setCategory] = useState<CredentialCategory>(existing?.category ?? 'camera');
  const [systemName, setSystemName] = useState(existing?.systemName ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [username, setUsername] = useState(existing?.username ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [gen, setGen] = useState<GeneratorOptions>(DEFAULT_GENERATOR);
  const [generated, setGenerated] = useState(() => generatePassword(DEFAULT_GENERATOR));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGenerated(generatePassword(gen));
  }, [gen]);

  const clientOptions = useMemo(
    () =>
      (clientsQ.data ?? []).map((c) => ({
        id: String(c.id),
        label: c.name,
        sublabel: c.parentName ?? c.city ?? undefined,
      })),
    [clientsQ.data],
  );
  const clientLabel =
    clientId == null
      ? null
      : (clientOptions.find((o) => o.id === clientId)?.label ??
        (existing ? clientPath(existing.parentName, existing.clientName) : `Client #${clientId}`));

  const strength = strengthOf(generated);
  const saving = add.loading || update.loading;

  const save = async () => {
    setError(null);
    if (!clientId) return setError('Choisissez le client ou l’immeuble.');
    if (!systemName.trim()) return setError('Indiquez le système.');
    if (!username.trim()) return setError('Indiquez l’utilisateur.');
    if (!editingId && !password) return setError('Indiquez ou générez un mot de passe.');
    const input = {
      clientId: Number(clientId),
      category,
      systemName,
      address: address || null,
      username,
      password,
      notes: notes || null,
    };
    try {
      if (editingId) {
        await update.mutate(input);
        forget(editingId);
      } else {
        await add.mutate(input);
      }
      setPassword('');
      router.navigate('/(tabs)/passwords');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
  };

  return (
    <Screen
      scroll
      edges={['left', 'right']}
      footer={
        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Enregistrer" onPress={() => void save()} loading={saving} />
        </View>
      }
    >
      <Stack.Screen options={{ title: editingId ? 'Modifier l’accès' : 'Nouvel identifiant' }} />

      <EntityPicker
        label="Client / immeuble"
        required
        value={clientId}
        displayLabel={clientLabel}
        options={clientOptions}
        loading={clientsQ.loading}
        onSelect={(o) => setClientId(o?.id ?? null)}
        modalTitle="Client ou immeuble"
        searchPlaceholder="Rechercher un client…"
        disabled={!!editingId}
      />

      <Text style={styles.label}>Catégorie</Text>
      <View style={styles.chips}>
        {CREDENTIAL_CATEGORIES.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCategory(c)}
            style={[styles.chip, category === c && styles.chipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: category === c }}
          >
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>
              {CATEGORY_LABEL_ONE[c]}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextField label="Système" value={systemName} onChangeText={setSystemName} placeholder="NVR Hikvision — garage" />
      <TextField
        label="Adresse"
        value={address}
        onChangeText={setAddress}
        placeholder="IP, IP:port, domaine ou URL"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        textContentType="none"
        autoComplete="off"
      />
      <TextField
        label="Utilisateur"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="none"
        autoComplete="off"
        importantForAutofill="no"
      />
      <View>
        <TextField
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          placeholder={editingId ? 'Laisser vide pour garder l’actuel' : ''}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="oneTimeCode"
          autoComplete="off"
          importantForAutofill="no"
          style={styles.mono}
        />
        <Pressable
          onPress={() => setShowPassword((v) => !v)}
          style={styles.eye}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        >
          <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.navy} />
        </Pressable>
      </View>

      <Card style={styles.genCard}>
        <View style={styles.genTop}>
          <Text style={styles.label}>Mot de passe généré</Text>
          <Text style={[styles.strength, strength.level >= 2 ? styles.strong : styles.weak]}>
            {strength.label}
          </Text>
        </View>
        <Text style={styles.generated} selectable={false}>
          {generated}
        </Text>

        <Text style={styles.label}>Longueur : {gen.length}</Text>
        <View style={styles.chips}>
          {LENGTH_STEPS.filter((n) => n >= MIN_LENGTH && n <= MAX_LENGTH).map((n) => (
            <Pressable
              key={n}
              onPress={() => setGen((g) => ({ ...g, length: n }))}
              style={[styles.chip, gen.length === n && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: gen.length === n }}
            >
              <Text style={[styles.chipText, gen.length === n && styles.chipTextActive]}>{n}</Text>
            </Pressable>
          ))}
        </View>

        <Toggle label="Majuscules (A-Z)" value={gen.upper} onChange={(v) => setGen((g) => ({ ...g, upper: v }))} />
        <Toggle label="Chiffres (0-9)" value={gen.digits} onChange={(v) => setGen((g) => ({ ...g, digits: v }))} />
        <Toggle label="Symboles (!@#$)" value={gen.symbols} onChange={(v) => setGen((g) => ({ ...g, symbols: v }))} />
        <Toggle
          label="Éviter 0/O et 1/l"
          value={gen.avoidAmbiguous}
          onChange={(v) => setGen((g) => ({ ...g, avoidAmbiguous: v }))}
        />

        <View style={styles.genButtons}>
          <Button
            title="Régénérer"
            variant="secondary"
            fullWidth={false}
            style={styles.flex}
            onPress={() => setGenerated(generatePassword(gen))}
          />
          <Button
            title="Utiliser"
            fullWidth={false}
            style={styles.flex}
            onPress={() => {
              setPassword(generated);
              setShowPassword(true);
            }}
          />
        </View>
      </Card>

      <TextField
        label="Notes internes"
        value={notes}
        onChangeText={setNotes}
        multiline
        style={styles.notes}
        hint="Jamais montrées au client. Le partage au portail client se règle au portail web."
      />
    </Screen>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.toggleText}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.success, false: colors.border }}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: {
    fontSize: typography.small,
    fontWeight: typography.weightSemibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.text, fontSize: typography.small },
  chipTextActive: { color: colors.textOnNavy, fontWeight: typography.weightSemibold },
  mono: { fontFamily: typography.fontMono, paddingRight: 48 },
  eye: { position: 'absolute', right: spacing.md, top: 34, height: 44, justifyContent: 'center' },
  genCard: { marginBottom: spacing.lg, gap: spacing.xs },
  genTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strength: {
    fontSize: typography.tiny,
    fontWeight: typography.weightSemibold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  strong: { color: colors.success, backgroundColor: colors.successBg },
  weak: { color: colors.warning, backgroundColor: colors.warningBg },
  generated: {
    fontFamily: typography.fontMono,
    fontSize: typography.body + 1,
    fontWeight: typography.weightSemibold,
    color: colors.text,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  toggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
  },
  toggleText: { fontSize: typography.body, color: colors.text },
  genButtons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  notes: { minHeight: 90, textAlignVertical: 'top' },
  footer: { padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.background },
  error: { color: colors.danger, fontSize: typography.small, textAlign: 'center' },
});
