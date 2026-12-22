import { Ionicons } from '@expo/vector-icons';
import {
  BATTING_STYLE_LABELS,
  PLAYER_REGISTRATION_ROLE_LABELS,
  REGISTRATION_PLAYER_TYPE_LABELS,
  type VerifiedRegisteredPlayerRow,
} from '@acc/types';
import { CLOSE_FILL, NAVY, OPTION_BORDER } from '@acc/scoring-ui';
import { AppBottomSheet, Button, Text, type AppBottomSheetHandle } from '@acc/ui';
import {
  BottomSheetFooter,
  BottomSheetScrollView,
  type BottomSheetFooterProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useImperativeHandle, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlayerAvatar } from './PlayerAvatar';
import { VerifyPlayerRatingsRow } from './verify-players/VerifyPlayerRatingsRow';
import { VerifyPlayerVerificationBadge } from './verify-players/VerifyPlayerVerificationBadge';

const SNAP_POINTS = ['60%', '90%'];
const FOOTER_SPACE = 132;

export interface RegisteredPlayerDetailsSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface RegisteredPlayerDetailsSheetProps {
  player: VerifiedRegisteredPlayerRow | null;
  /** Tab label for the status badge (Waitlist / Confirmed / Declined). */
  statusLabel: string;
  onViewProfile: () => void;
  onToggleFavourite?: () => void;
  favouritePending?: boolean;
  onViewVideo?: () => void;
}

function DetailRow({ label, value }: { label: string; value: string | null }): ReactElement {
  return (
    <View style={styles.row}>
      <Text className="min-w-0 flex-1 font-sans text-sm text-text-muted">{label}</Text>
      <Text className="max-w-[55%] text-right font-sans-semibold text-sm text-on-surface">
        {value?.trim() ? value : '—'}
      </Text>
    </View>
  );
}

/** Read-only registration answers for one registrant, with the screen's per-player actions. */
export const RegisteredPlayerDetailsSheet = forwardRef<
  RegisteredPlayerDetailsSheetHandle,
  RegisteredPlayerDetailsSheetProps
>(function RegisteredPlayerDetailsSheet(
  { player, statusLabel, onViewProfile, onToggleFavourite, favouritePending = false, onViewVideo },
  ref,
): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const insets = useSafeAreaInsets();

  useImperativeHandle(
    ref,
    () => ({
      present: () => sheetRef.current?.present(),
      dismiss: () => sheetRef.current?.dismiss(),
    }),
    [],
  );

  const showVideo = Boolean(player?.hasSkillVideo && onViewVideo);

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={insets.bottom}>
        <View style={styles.footer}>
          {onToggleFavourite || showVideo ? (
            <View className="flex-row gap-3">
              {onToggleFavourite ? (
                <Button
                  variant="tertiary"
                  icon={player?.isFavourited ? 'heart' : 'heart-outline'}
                  label={player?.isFavourited ? 'Favourited' : 'Favourite'}
                  loading={favouritePending}
                  onPress={onToggleFavourite}
                  className="flex-1"
                />
              ) : null}
              {showVideo ? (
                <Button
                  variant="tertiary"
                  icon="play-circle-outline"
                  label="View Video"
                  onPress={onViewVideo}
                  className="flex-1"
                />
              ) : null}
            </View>
          ) : null}
          <Pressable
            onPress={() => {
              sheetRef.current?.dismiss();
              onViewProfile();
            }}
            accessibilityRole="link"
            hitSlop={8}
            className="items-center py-1 active:opacity-70"
          >
            <Text className="font-sans-semibold text-sm text-primary">View full profile</Text>
          </Pressable>
        </View>
      </BottomSheetFooter>
    ),
    [favouritePending, insets.bottom, onToggleFavourite, onViewProfile, onViewVideo, player?.isFavourited, showVideo],
  );

  return (
    <AppBottomSheet
      ref={sheetRef}
      snapPoints={SNAP_POINTS}
      wrapInBottomSheetView={false}
      footerComponent={renderFooter}
    >
      {player ? (
        <>
          <View style={styles.header}>
            <PlayerAvatar
              firstName={player.firstName}
              profilePhotoUrl={player.profilePhotoUrl}
              size="md"
              shape="circle"
            />
            <View className="min-w-0 flex-1 gap-1">
              <View>
                <Text className="font-sans-bold text-lg text-primary" numberOfLines={2}>
                  {player.firstName} {player.lastName}
                </Text>
                {player.centerName ? (
                  <Text className="font-sans text-sm text-text-muted">{player.centerName}</Text>
                ) : null}
              </View>
              <VerifyPlayerVerificationBadge status={player.status} label={statusLabel} />
            </View>
            <Pressable
              onPress={() => sheetRef.current?.dismiss()}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.close}
            >
              <Ionicons name="close" size={18} color={NAVY} />
            </Pressable>
          </View>

          <BottomSheetScrollView
            contentContainerStyle={[styles.body, { paddingBottom: FOOTER_SPACE + insets.bottom }]}
          >
            <View className="rounded-control bg-surface-container-low px-2 py-2">
              <VerifyPlayerRatingsRow
                batting={player.battingRating}
                bowling={player.bowlingRating}
                fielding={player.fieldingRating}
              />
            </View>

            <View>
              <Text className="mb-1 font-sans-bold text-base text-primary">
                Registration details
              </Text>
              <DetailRow
                label="Batting/Bowling Hand"
                value={player.battingStyle ? BATTING_STYLE_LABELS[player.battingStyle] : null}
              />
              <DetailRow
                label="Player Role"
                value={player.playerRole ? PLAYER_REGISTRATION_ROLE_LABELS[player.playerRole] : null}
              />
              {player.playerType ? (
                <DetailRow
                  label="Player Type"
                  value={REGISTRATION_PLAYER_TYPE_LABELS[player.playerType]}
                />
              ) : null}
              <DetailRow label="Batting Position" value={player.battingPosition} />
              <DetailRow label="Bowling Type" value={player.bowlingType} />
              <DetailRow label="Fielding Position" value={player.fieldingPosition} />
            </View>
          </BottomSheetScrollView>
        </>
      ) : null}
    </AppBottomSheet>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: OPTION_BORDER,
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: OPTION_BORDER,
  },
  footer: {
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: OPTION_BORDER,
  },
});
