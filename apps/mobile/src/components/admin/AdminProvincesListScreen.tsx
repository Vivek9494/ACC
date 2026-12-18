import type { ProvinceDetail, TournamentTypeDefinitionSummary } from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CircularAddButton } from '../ui/CircularAddButton';
import { OverflowMenu } from '../ui/OverflowMenu';
import { ScreenHeader } from '../ui/ScreenHeader';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';
import {
  ApiRequestError,
  createProvince,
  deleteProvince,
  deleteTournamentTypeDefinition,
  listProvincesAdmin,
  listTournamentTypeDefinitions,
  updateProvince,
} from '@acc/api-client';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';
import { NameFormSheet, type NameFormTarget } from './NameFormSheet';

function sortProvincesByName(rows: ProvinceDetail[]): ProvinceDetail[] {
  return [...rows].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}

export interface AdminProvincesListScreenProps {
  /** Tab root omits the stack back header; stack pushes show ScreenHeader. */
  variant?: 'tab' | 'stack';
}

const CARD_CLASS =
  'flex-row items-center rounded-control border border-outline-variant bg-surface-container-lowest px-4 py-[14px]';

/** Admin province + center directory list with edit/delete actions. */
export function AdminProvincesListScreen({
  variant = 'stack',
}: AdminProvincesListScreenProps): React.ReactElement {
  const router = useRouter();
  const [provinces, setProvinces] = useState<ProvinceDetail[]>([]);
  const [tournamentTypes, setTournamentTypes] = useState<TournamentTypeDefinitionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [provinceForm, setProvinceForm] = useState<
    null | { mode: 'add' } | { mode: 'edit'; province: ProvinceDetail }
  >(null);

  const provinceSheetTarget = useMemo((): NameFormTarget | null => {
    if (provinceForm == null) {
      return null;
    }
    if (provinceForm.mode === 'add') {
      return { mode: 'add' };
    }
    return { mode: 'edit', initialName: provinceForm.province.name };
  }, [provinceForm]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([listProvincesAdmin(), listTournamentTypeDefinitions()])
      .then(([provinceRows, typeRows]) => {
        setProvinces(provinceRows);
        setTournamentTypes(typeRows);
      })
      .catch((err) => {
        setError(err instanceof ApiRequestError ? err.message : 'Could not load geography.');
      })
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function requestDeleteProvince(province: ProvinceDetail): void {
    confirmDestructiveDeleteAlert({
      title: 'Delete province?',
      message: `Permanently delete "${province.name}"? This only works when it has no centers.`,
      onConfirm: async () => {
        await deleteProvince(province.id);
        load();
      },
    });
  }

  function requestDeleteTournamentType(type: TournamentTypeDefinitionSummary): void {
    confirmDestructiveDeleteAlert({
      title: `Delete tournament type '${type.name}'?`,
      message: `Permanently delete "${type.name}"?`,
      onConfirm: async () => {
        await deleteTournamentTypeDefinition(type.id);
        load();
        Alert.alert('Tournament type deleted', `"${type.name}" was removed.`);
      },
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      {variant === 'stack' ? (
        <ScreenHeader title="Provinces" onBack={() => router.back()} />
      ) : (
        <ScreenHeader
          showBack={false}
          title="Geography"
          titlePlacement="inline"
          subtitle="Provinces, centers, and tournament types"
        />
      )}

      <ScrollView
        contentContainerClassName={`gap-4 px-4 ${variant === 'tab' ? 'pb-10 pt-2' : 'pb-6 pt-2'}`}
      >
        {error ? (
          <Text className="font-sans text-sm text-primary">{error}</Text>
        ) : null}

        {loading ? (
          <ActivityIndicator color={FIELD_ORANGE} />
        ) : (
          <>
            <View className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-sans-semibold text-xs uppercase tracking-wider text-primary">
                  Tournament Types
                </Text>
                <CircularAddButton
                  shape="square"
                  accessibilityLabel="Add tournament type"
                  onPress={() => router.push('/admin/tournament-types/new')}
                />
              </View>
              {tournamentTypes.length === 0 ? (
                <Text className="font-sans text-sm text-on-surface-variant">
                  No tournament types yet.
                </Text>
              ) : null}
              {tournamentTypes.map((type) => (
                <View key={type.id} className={CARD_CLASS}>
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className="font-sans-bold text-lg text-on-surface">{type.name}</Text>
                    <Text className="font-sans text-sm text-on-surface-variant">
                      {type.provinceName} · {type.centerCount} center
                      {type.centerCount === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <OverflowMenu
                    accessibilityLabel={`More options for ${type.name}`}
                    iconColor={FIELD_ORANGE}
                    triggerVariant="plain"
                    actions={[
                      {
                        key: 'edit',
                        label: 'Edit',
                        icon: 'pencil',
                        secondary: true,
                        onPress: () => router.push(`/admin/tournament-types/${type.id}`),
                      },
                      {
                        key: 'delete',
                        label: 'Delete',
                        icon: 'trash-outline',
                        destructive: true,
                        onPress: () => requestDeleteTournamentType(type),
                      },
                    ]}
                  />
                </View>
              ))}
            </View>

            <View className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-sans-semibold text-xs uppercase tracking-wider text-primary">
                  Provinces
                </Text>
                <CircularAddButton
                  shape="square"
                  accessibilityLabel="Add province"
                  onPress={() => setProvinceForm({ mode: 'add' })}
                />
              </View>
              {provinces.map((province) => (
                <View key={province.id} className={CARD_CLASS}>
                  <Pressable
                    className="min-w-0 flex-1 gap-1"
                    onPress={() => router.push(`/admin/provinces/${province.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${province.name}`}
                  >
                    <Text className="font-sans-bold text-lg text-on-surface">
                      {province.name}
                    </Text>
                    <Text className="font-sans text-sm text-on-surface-variant">
                      {province.centerCount} center{province.centerCount === 1 ? '' : 's'}
                    </Text>
                  </Pressable>
                  <OverflowMenu
                    accessibilityLabel={`More options for ${province.name}`}
                    iconColor={FIELD_ORANGE}
                    triggerVariant="plain"
                    actions={[
                      {
                        key: 'edit',
                        label: 'Edit',
                        icon: 'pencil',
                        secondary: true,
                        onPress: () => setProvinceForm({ mode: 'edit', province }),
                      },
                      {
                        key: 'delete',
                        label: 'Delete',
                        icon: 'trash-outline',
                        destructive: true,
                        onPress: () => requestDeleteProvince(province),
                      },
                    ]}
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <NameFormSheet
        target={provinceSheetTarget}
        entityLabel="Province"
        placeholder="e.g. Ontario"
        onDismiss={() => setProvinceForm(null)}
        onSubmit={async (name) => {
          const form = provinceForm;
          if (!form) {
            return;
          }
          const wasAdd = form.mode === 'add';
          const saved = wasAdd
            ? await createProvince({ name })
            : await updateProvince(form.province.id, { name });
          setProvinces((rows) => {
            const exists = rows.some((row) => row.id === saved.id);
            const next = exists
              ? rows.map((row) => (row.id === saved.id ? saved : row))
              : [...rows, saved];
            return sortProvincesByName(next);
          });
          setTournamentTypes((rows) =>
            rows.map((row) =>
              row.provinceId === saved.id ? { ...row, provinceName: saved.name } : row,
            ),
          );
          Alert.alert(
            wasAdd ? 'Province added' : 'Province updated',
            wasAdd ? `"${saved.name}" was added.` : `"${saved.name}" was saved.`,
          );
        }}
      />
    </SafeAreaView>
  );
}
