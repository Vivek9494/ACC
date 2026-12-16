import type { CenterDetail, ProvinceDetail } from '@acc/types';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NameFormSheet, type NameFormTarget } from '../../../src/components/admin/NameFormSheet';
import { Button } from '../../../src/components/ui/Button';
import { OverflowMenu } from '../../../src/components/ui/OverflowMenu';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import { Text } from '../../../src/components/ui/Text';
import {
  ApiRequestError,
  createCenter,
  deleteCenter,
  listCentersAdmin,
  listProvincesAdmin,
  updateCenter,
} from '../../../src/lib/api';
import { confirmDestructiveDeleteAlert } from '../../../src/lib/confirm-destructive-delete';

const CARD_CLASS =
  'flex-row items-center rounded-control border border-outline-variant bg-surface-container-lowest px-4 py-[14px]';

function sortCentersByName(rows: CenterDetail[]): CenterDetail[] {
  return [...rows].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}

export default function ProvinceCentersScreen(): React.ReactElement {
  const router = useRouter();
  const { provinceId } = useLocalSearchParams<{ provinceId: string }>();
  const [province, setProvince] = useState<ProvinceDetail | null>(null);
  const [centers, setCenters] = useState<CenterDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [centerForm, setCenterForm] = useState<
    null | { mode: 'add' } | { mode: 'edit'; center: CenterDetail }
  >(null);

  const centerSheetTarget = useMemo((): NameFormTarget | null => {
    if (centerForm == null) {
      return null;
    }
    if (centerForm.mode === 'add') {
      return { mode: 'add' };
    }
    return { mode: 'edit', initialName: centerForm.center.name };
  }, [centerForm]);

  const load = useCallback(() => {
    if (!provinceId) return;
    setLoading(true);
    setError(null);
    Promise.all([listProvincesAdmin(), listCentersAdmin(provinceId)])
      .then(([provinces, centerRows]) => {
        setProvince(provinces.find((p) => p.id === provinceId) ?? null);
        setCenters(sortCentersByName(centerRows));
      })
      .catch((err) => {
        setError(err instanceof ApiRequestError ? err.message : 'Could not load centers.');
      })
      .finally(() => setLoading(false));
  }, [provinceId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function requestDeleteCenter(center: CenterDetail): void {
    confirmDestructiveDeleteAlert({
      title: `Delete center '${center.name}'?`,
      message: `Permanently delete "${center.name}"?`,
      onConfirm: async () => {
        await deleteCenter(center.id);
        setCenters((rows) => rows.filter((row) => row.id !== center.id));
        setProvince((current) =>
          current
            ? {
                ...current,
                centerCount: Math.max(0, current.centerCount - 1),
              }
            : current,
        );
        Alert.alert('Center deleted', `"${center.name}" was removed.`);
      },
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        title={province?.name ?? 'Province'}
        subtitle="Centers"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerClassName="gap-4 px-4 py-6">
        {error ? <Text className="font-sans text-sm text-primary">{error}</Text> : null}
        {loading ? (
          <ActivityIndicator color={FIELD_ORANGE} />
        ) : (
          centers.map((center) => (
            <View key={center.id} className={CARD_CLASS}>
              <Text className="min-w-0 flex-1 font-sans-bold text-lg text-on-surface">
                {center.name}
              </Text>
              <OverflowMenu
                accessibilityLabel={`More options for ${center.name}`}
                iconColor={FIELD_ORANGE}
                triggerVariant="plain"
                actions={[
                  {
                    key: 'edit',
                    label: 'Edit',
                    icon: 'pencil',
                    secondary: true,
                    onPress: () => setCenterForm({ mode: 'edit', center }),
                  },
                  {
                    key: 'delete',
                    label: 'Delete',
                    icon: 'trash-outline',
                    destructive: true,
                    onPress: () => requestDeleteCenter(center),
                  },
                ]}
              />
            </View>
          ))
        )}

        <Button
          label="Add Center"
          className=""
          onPress={() => setCenterForm({ mode: 'add' })}
        />
      </ScrollView>

      <NameFormSheet
        target={centerSheetTarget}
        entityLabel="Center"
        placeholder="e.g. Brampton"
        onDismiss={() => setCenterForm(null)}
        onSubmit={async (name) => {
          const form = centerForm;
          if (!form || !provinceId) {
            return;
          }
          const wasAdd = form.mode === 'add';
          const saved = wasAdd
            ? await createCenter({ name, provinceId })
            : await updateCenter(form.center.id, { name });
          setCenters((rows) => {
            const exists = rows.some((row) => row.id === saved.id);
            const next = exists
              ? rows.map((row) => (row.id === saved.id ? saved : row))
              : [...rows, saved];
            return sortCentersByName(next);
          });
          if (wasAdd) {
            setProvince((current) =>
              current ? { ...current, centerCount: current.centerCount + 1 } : current,
            );
          }
          Alert.alert(
            wasAdd ? 'Center added' : 'Center updated',
            wasAdd ? `"${saved.name}" was added.` : `"${saved.name}" was saved.`,
          );
        }}
      />
    </SafeAreaView>
  );
}
