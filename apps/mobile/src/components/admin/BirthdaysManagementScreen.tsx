import {
  DEFAULT_VENUE_TIMEZONE,
  formatBirthdayDisplay,
  groupBirthdaysByMonthFromPresent,
  isBirthdayTodayInZone,
  type BirthdayUserSummary,
} from '@acc/types';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiRequestError, getBirthdayDirectory } from '@acc/api-client';
import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { EMPTY_BIRTHDAYS_ILLUSTRATION, EmptyState } from '../ui/EmptyState';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { palette } from '@/theme/colors';

export interface BirthdaysManagementScreenProps {
  /** When set, rows navigate to user detail (Admin / Club Manager). */
  userDetailHref?: (userId: string) => Href;
}

function BirthdayUserRow({
  person,
  userDetailHref,
  onNavigate,
}: {
  person: BirthdayUserSummary;
  userDetailHref?: (userId: string) => Href;
  onNavigate: (href: Href) => void;
}): React.ReactElement {
  const content = (
    <>
      <PlayerAvatar
        firstName={person.firstName}
        profilePhotoUrl={person.profilePhotoUrl}
        size="sm"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-semibold text-base text-on-surface">
          {person.firstName} {person.lastName}
        </Text>
        <Text className="font-sans text-sm text-on-surface-variant">
          {formatBirthdayDisplay(person.dateOfBirth)}
        </Text>
      </View>
    </>
  );

  if (userDetailHref) {
    return (
      <Pressable
        onPress={() => onNavigate(userDetailHref(person.id))}
        className="flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface px-4 py-3 active:opacity-90"
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View className="flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface px-4 py-3">
      {content}
    </View>
  );
}

/** Birthday directory — all users grouped by month from the present month. */
export function BirthdaysManagementScreen({
  userDetailHref,
}: BirthdaysManagementScreenProps): React.ReactElement {
  const router = useRouter();
  const [items, setItems] = useState<BirthdayUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showUpcoming, setShowUpcoming] = useState(false);

  const todayPeople = useMemo(
    () =>
      items.filter((person) =>
        isBirthdayTodayInZone(person.dateOfBirth, DEFAULT_VENUE_TIMEZONE),
      ),
    [items],
  );

  const sections = useMemo(() => groupBirthdaysByMonthFromPresent(items), [items]);
  const hasUpcoming = sections.length > 0;
  const showTodayEmpty = !loading && !error && todayPeople.length === 0 && !showUpcoming;

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setShowUpcoming(false);
    getBirthdayDirectory()
      .then(setItems)
      .catch((err: unknown) => {
        setItems([]);
        setError(err instanceof ApiRequestError ? err.message : 'Could not load birthdays.');
      })
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader title="Birthdays" onBack={() => router.back()} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {!loading && error ? (
        <View className="flex-1 items-center justify-center px-6">
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        </View>
      ) : null}

      {showTodayEmpty ? (
        <View className="flex-1 items-center justify-center px-4" style={{ paddingVertical: 32 }}>
          <EmptyState
            image={EMPTY_BIRTHDAYS_ILLUSTRATION}
            imageSize={120}
            title="No birthdays today"
            description="Check back tomorrow to send wishes."
            padForTabBar={false}
            className="px-0"
            action={
              hasUpcoming ? (
                <Pressable
                  onPress={() => setShowUpcoming(true)}
                  accessibilityRole="link"
                  accessibilityLabel="See upcoming birthdays"
                  hitSlop={8}
                  className="active:opacity-80"
                >
                  <Text
                    className="text-center font-sans-semibold text-sm"
                    style={{ color: palette.teal }}
                  >
                    See upcoming birthdays
                  </Text>
                </Pressable>
              ) : undefined
            }
          />
        </View>
      ) : null}

      {!loading && !error && (todayPeople.length > 0 || showUpcoming) ? (
        <ScrollView contentContainerClassName="gap-6 px-4 pb-8 pt-2">
          {showUpcoming && todayPeople.length === 0 ? (
            <Pressable
              onPress={() => setShowUpcoming(false)}
              accessibilityRole="button"
              hitSlop={8}
              className="self-start active:opacity-80"
            >
              <Text className="font-sans-semibold text-sm text-primary">Back to today</Text>
            </Pressable>
          ) : null}

          {sections.length === 0 ? (
            <Text className="font-sans text-sm text-on-surface-variant">
              No upcoming birthdays this year.
            </Text>
          ) : (
            sections.map((section) => (
              <View key={section.month} className="gap-3">
                <Text className="font-sans-semibold text-sm uppercase tracking-wider text-on-surface-variant">
                  {section.label}
                </Text>
                {section.users.map((person) => (
                  <BirthdayUserRow
                    key={person.id}
                    person={person}
                    userDetailHref={userDetailHref}
                    onNavigate={(href) => router.push(href)}
                  />
                ))}
              </View>
            ))
          )}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}
