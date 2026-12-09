/**
 * Liste du coffre : recherche (client, système, adresse, utilisateur),
 * filtres par catégorie, regroupement par client / immeuble, copie
 * du mot de passe d'un toucher (journalisée, effacée après 30 s).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccessoryTextInput } from '../../../src/components/KeyboardAccessory';
import { ErrorState, EmptyState, LoadingState } from '../../../src/components/States';
import { credentials } from '../../../src/api/endpoints';
import {
  CREDENTIAL_CATEGORIES,
  type CredentialCategory,
  type CredentialItem,
} from '../../../src/api/types';
import { CATEGORY_ICONS, CATEGORY_LABELS, clientPath } from '../../../src/vault/categories';
import { copySecret } from '../../../src/vault/clipboard';
import { remember } from '../../../src/vault/store';
import { useToast } from '../../../src/vault/useToast';
import { keyboardDismissMode } from '../../../src/lib/keyboard';
import { colors, radius, shadow, spacing, typography } from '../../../src/theme';

const SEARCH_DELAY_MS = 350;

export default function PasswordsListScreen() {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState<CredentialCategory | null>(null);
  const [items, setItems] = useState<CredentialItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let alive = true;
    setError(null);
    if (!refreshing) setLoading(true);
    credentials
      .list({ search: debounced, category: category ?? undefined })
      .then((page) => {
        if (!alive) return;
        remember(page.items);
        setItems(page.items);
        setTotal(page.total);
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, category, reloadKey]);

  // Retour d'une fiche ou d'un ajout : la liste se recharge.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) setReloadKey((k) => k + 1);
      focusedOnce.current = true;
    }, []),
  );

  const loadMore = async () => {
    if (loadingMore || items.length >= total) return;
    setLoadingMore(true);
    try {
      const page = await credentials.list({
        search: debounced,
        category: category ?? undefined,
        offset: items.length,
      });
      remember(page.items);
      setItems((prev) => [...prev, ...page.items]);
      setTotal(page.total);
    } catch {
      toast.show('Chargement interrompu. Réessayez.');
    } finally {
      setLoadingMore(false);
    }
  };

  const sections = useMemo(() => {
    const groups = new Map<string, CredentialItem[]>();
    for (const item of items) {
      const key = clientPath(item.parentName, item.clientName);
      const list = groups.get(key);
      if (list) list.push(item);
      else groups.set(key, [item]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'fr'))
      .map(([title, data]) => ({ title, data }));
  }, [items]);

  const copy = async (item: CredentialItem) => {
    setCopying(item.id);
    try {
      const secret = await credentials.reveal(item.id, 'copied');
      if (!secret.password) throw new Error('Mot de passe introuvable.');
      await copySecret(secret.password);
      toast.show('Copié · effacé du presse-papiers dans 30 s');
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Copie impossible.');
    } finally {
      setCopying(null);
    }
  };

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/(tabs)/passwords/form')}
              style={styles.addButton}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Ajouter un identifiant"
            >
              <Ionicons name="add" size={24} color={colors.navy} />
            </Pressable>
          ),
        }}
      />
      <View style={styles.top}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color="#B8C3D6" />
          <AccessoryTextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Client, système, adresse IP…"
            placeholderTextColor="#8A99B3"
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            importantForAutofill="no"
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel="Rechercher un accès"
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
        >
          <Chip label="Tous" active={category == null} onPress={() => setCategory(null)} />
          {CREDENTIAL_CATEGORIES.map((c) => (
            <Chip
              key={c}
              label={CATEGORY_LABELS[c]}
              active={category === c}
              onPress={() => setCategory(category === c ? null : c)}
            />
          ))}
        </ScrollView>
      </View>

      {loading && items.length === 0 ? (
        <LoadingState />
      ) : error && items.length === 0 ? (
        <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="key-outline"
          title="Aucun accès"
          message={debounced || category ? 'Aucun résultat pour ce filtre.' : 'Ajoutez un premier identifiant avec +.'}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={keyboardDismissMode}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                setReloadKey((k) => k + 1);
              }}
              tintColor={colors.navy}
            />
          }
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionTitle}>
              {section.title} · {section.data.length}
            </Text>
          )}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/(tabs)/passwords/${item.id}`)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${item.systemName}, ${CATEGORY_LABELS[item.category]}`}
            >
              <View style={styles.icon}>
                <Ionicons name={CATEGORY_ICONS[item.category]} size={20} color={colors.navy} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {item.systemName}
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {[item.username, item.address].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Pressable
                onPress={() => void copy(item)}
                style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Copier le mot de passe de ${item.systemName}`}
              >
                {copying === item.id ? (
                  <ActivityIndicator size="small" color={colors.navy} />
                ) : (
                  <Ionicons name="copy-outline" size={18} color={colors.navy} />
                )}
              </Pressable>
            </Pressable>
          )}
          ListFooterComponent={
            items.length < total ? (
              <View style={styles.footer}>
                {loadingMore ? (
                  <ActivityIndicator color={colors.navy} />
                ) : (
                  <Text style={styles.footerText}>
                    {items.length} sur {total} · faites défiler pour la suite
                  </Text>
                )}
              </View>
            ) : (
              <Text style={styles.footerText}>{total} accès</Text>
            )
          }
        />
      )}
      {toast.node}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  top: {
    backgroundColor: colors.navy,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.navyLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  searchInput: { flex: 1, color: colors.textOnNavy, fontSize: typography.body, paddingVertical: 10 },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.navyLight,
  },
  chipActive: { backgroundColor: colors.gold },
  chipText: { color: '#DCE3EE', fontSize: typography.small },
  chipTextActive: { color: colors.navy, fontWeight: typography.weightSemibold },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: spacing.lg, paddingBottom: spacing.xxxl + spacing.xl },
  sectionTitle: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.xs,
    fontSize: typography.tiny,
    fontWeight: typography.weightSemibold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    marginBottom: spacing.sm,
    ...shadow.card,
  },
  pressed: { opacity: 0.7 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: typography.body, fontWeight: typography.weightSemibold, color: colors.text },
  rowSub: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  copy: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingVertical: spacing.lg, alignItems: 'center' },
  footerText: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: typography.small,
    paddingVertical: spacing.lg,
  },
});
