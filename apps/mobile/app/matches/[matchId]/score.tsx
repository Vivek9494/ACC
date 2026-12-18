import { ScoringMode } from '@acc/types';
import { useLiveScoring, type LiveScoring, type LiveScoringAdapters } from '@acc/scoring';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BonusRunsDialog } from '../../../src/components/scoring/BonusRunsDialog';
import { ByesDialog } from '../../../src/components/scoring/ByesDialog';
import { CatchDropFielderPicker } from '../../../src/components/scoring/CatchDropFielderPicker';
import {
  CockpitHeaderTrailing,
  CockpitScoringDialogs,
  CockpitScoringScreen,
  cockpitCapabilities,
  useCockpitScoring,
} from '../../../src/components/scoring/CockpitScoringScreen';
import { LegByesDialog } from '../../../src/components/scoring/LegByesDialog';
import {
  MobileScoringScreen,
  ScoringViewToggle,
  type ScoringViewTab,
} from '../../../src/components/scoring/MobileScoringScreen';
import { MoreOptionsModal } from '../../../src/components/scoring/MoreOptionsModal';
import { NoBallDialog } from '../../../src/components/scoring/NoBallDialog';
import { PenaltyRunsDialog } from '../../../src/components/scoring/PenaltyRunsDialog';
import {
  ChangeOversDialog,
  ChangeTargetBlockedDialog,
  ChangeTargetDialog,
  EndInningsConfirmDialog,
  ScoringNotAllowedDialog,
} from '../../../src/components/scoring/ScoringAdminDialogs';
import { ScorerRevokedDialog } from '../../../src/components/scoring/ScorerRevokedDialog';
import { ShortRunDialog } from '../../../src/components/scoring/ShortRunDialog';
import { WicketDismissalSheet } from '../../../src/components/scoring/WicketDismissalSheet';
import { WideBallDialog } from '../../../src/components/scoring/WideBallDialog';
import { CockpitSettingsModal } from '../../../src/components/scoring/cockpit/CockpitSettingsModal';
import { ObsConnectionSettingsModal } from '../../../src/components/scoring/cockpit/ObsConnectionSettingsModal';
import { Button } from '../../../src/components/ui/Button';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { Text } from '../../../src/components/ui/Text';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import { hasAscObsBridge } from '../../../src/lib/asc-broadcast-bridge';
import { useAuth } from '../../../src/lib/auth-context';
import { useDesktopLayout } from '../../../src/lib/desktop-layout';
import { homeRouteForUser } from '../../../src/lib/home-route';
import {
  consumeScoringPickResult,
  setScoringPickResult,
} from '../../../src/lib/scoring-pick-session';

/**
 * Live scoring route. Picks mobile vs cockpit (the only place that decides), wires the
 * mode adapters into `useLiveScoring`, and mounts the shared sheets/dialogs.
 */
export default function LiveScoringScreen(): React.ReactElement {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const router = useRouter();
  const { user, status: authStatus } = useAuth();
  const { isDesktop } = useDesktopLayout();
  // Electron always uses cockpit (R3); browser/mobile still use the 1024px breakpoint.
  const useCockpit = Platform.OS === 'web' && (hasAscObsBridge() || isDesktop);
  const capabilities = cockpitCapabilities();
  const [scoringViewTab, setScoringViewTab] = useState<ScoringViewTab>('live');

  const cockpit = useCockpitScoring(capabilities, () => scoring);

  const routeAdapters: LiveScoringAdapters = {
    requestBatterPick: ({ matchId: id, inningsId, role, otherSlotUserId, incomingSlot }) => {
      scoring.beginRoutePicker('batsman');
      router.push({
        pathname: '/matches/[matchId]/select-batsman',
        params: {
          matchId: id,
          inningsId,
          role,
          ...(otherSlotUserId ? { otherSlotUserId } : {}),
          ...(incomingSlot ? { incomingSlot } : {}),
        },
      });
    },
    requestBowlerPick: ({ matchId: id, inningsId, selectedBowlerId }) => {
      scoring.beginRoutePicker('bowler');
      router.push({
        pathname: '/matches/[matchId]/select-bowler',
        params: {
          matchId: id,
          inningsId,
          ...(selectedBowlerId ? { selectedBowlerId } : {}),
        },
      });
    },
    dismissBatterPick: () => cockpit.setBatsmanDialog(null),
    onMatchCompleted: () => {
      // Final contest decided → leave live scoring (plain Chrome).
      // ASC Broadcast stays on the cockpit so Full Match Highlight can build + play.
      if (!capabilities.nativeWindow) {
        router.replace(`/matches/${matchId}/scorecard`);
      }
    },
    onSaved: () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    },
  };

  const scoring: LiveScoring = useLiveScoring(
    matchId,
    {
      userId: user?.id,
      authenticated: authStatus === 'authenticated',
      useFocusEffect,
      consumeRoutePick: consumeScoringPickResult,
      restoreRoutePick: setScoringPickResult,
    },
    useCockpit ? { ...routeAdapters, ...cockpit.adapters } : routeAdapters,
  );
  const { match, card, inn, sheetRefs } = scoring;

  /** Deep-linked score has no history. Electron → Match-ID entry; browser → role home. */
  function goToRoleHome(): void {
    const nativeWindow = capabilities.nativeWindow;
    if (typeof nativeWindow?.returnToBroadcastHome === 'function') {
      nativeWindow.returnToBroadcastHome();
      return;
    }
    router.replace(homeRouteForUser(user));
  }

  if (scoring.loading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      </SafeAreaView>
    );
  }

  if (scoring.sessionBlocked) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 justify-center gap-4 px-4">
          <View className="rounded-control border border-outline-variant bg-surface-container-lowest p-4">
            <Text className="font-sans text-sm text-on-surface">{scoring.sessionBlocked}</Text>
          </View>
          <Button className="" label="Go Back" onPress={goToRoleHome} />
        </View>
      </SafeAreaView>
    );
  }

  if (match?.scoringMode === ScoringMode.ScorecardOnly) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 justify-center gap-4 px-4">
          <View className="rounded-control border border-outline-variant bg-surface-container-lowest p-4">
            <Text className="font-sans text-sm text-on-surface">
              This match is scorecard-only. Use the Admin scorecard entry form — live scoring is
              not available.
            </Text>
          </View>
          <Button
            className=""
            label="Open scorecard entry"
            onPress={() =>
              router.replace(
                `/matches/${matchId}/scorecard-only-entry?tournamentId=${encodeURIComponent(
                  match.tournamentId,
                )}`,
              )
            }
          />
          <Button
            className=""
            variant="secondary"
            label="View scorecard"
            onPress={() => router.replace(`/matches/${matchId}/scorecard`)}
          />
        </View>
      </SafeAreaView>
    );
  }

  const keypadNotReady = scoring.keypadNotReady || cockpit.endOverStep != null;
  const dialogOpen =
    scoring.anySheetOpen || cockpit.showCockpitSettings || cockpit.endOverStep != null;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        compact
        showProfileMenu={false}
        onBack={goToRoleHome}
        trailing={
          useCockpit && match ? (
            <CockpitHeaderTrailing
              scoring={scoring}
              cockpit={cockpit}
              capabilities={capabilities}
              match={match}
              onNewMatch={goToRoleHome}
            />
          ) : inn != null ? (
            <ScoringViewToggle value={scoringViewTab} onChange={setScoringViewTab} />
          ) : undefined
        }
      />
      {useCockpit && match && matchId && (inn || capabilities.nativeWindow) ? (
        <CockpitScoringScreen
          scoring={scoring}
          cockpit={cockpit}
          matchId={matchId}
          match={match}
          user={user}
          keypadNotReady={keypadNotReady}
          dialogOpen={dialogOpen}
        />
      ) : (
        <MobileScoringScreen
          scoring={scoring}
          user={user}
          viewTab={scoringViewTab}
          keypadNotReady={keypadNotReady}
          onBack={goToRoleHome}
        />
      )}

      <CatchDropFielderPicker
        ref={sheetRefs.catchDrop}
        matchId={matchId ?? ''}
        inningsId={inn?.inningsId ?? ''}
        bowlingSquad={scoring.bowlingSquad}
        pickerEpoch={scoring.wicketPickerEpoch}
        onOpen={() => scoring.setSheetOpen('catchDrop', true)}
        onCancel={() => scoring.setSheetOpen('catchDrop', false)}
        onConfirm={(fielderId) => {
          scoring.setSheetOpen('catchDrop', false);
          scoring.recordCatchDrop(fielderId);
        }}
      />

      <WicketDismissalSheet
        ref={sheetRefs.wicket}
        matchId={matchId ?? ''}
        inningsId={inn?.inningsId ?? ''}
        freeHitActive={Boolean(inn?.freeHitNext)}
        strikerId={scoring.strikerId}
        nonStrikerId={scoring.nonStrikerId}
        bowlerId={scoring.bowlerId}
        battingSquad={scoring.battingSquad}
        bowlingSquad={scoring.bowlingSquad}
        nameOf={scoring.nameOf}
        pickerEpoch={scoring.wicketPickerEpoch}
        wicketAlreadySaved={scoring.needsIncomingBatter}
        onOpen={scoring.wicketSheetOpened}
        onCancel={scoring.closeWicketSheetState}
        onConfirmWicket={(result) => scoring.recordWicket(result)}
        onConfirmIncoming={(userId) => scoring.confirmIncomingFromWicketSheet(userId)}
      />

      <ByesDialog
        ref={sheetRefs.byes}
        onOpen={() => scoring.setSheetOpen('byes', true)}
        onCancel={() => scoring.setSheetOpen('byes', false)}
        onSelect={(extraRuns) => {
          scoring.setSheetOpen('byes', false);
          scoring.recordBye(extraRuns);
        }}
      />

      <WideBallDialog
        ref={sheetRefs.wide}
        onOpen={() => scoring.setSheetOpen('wide', true)}
        onCancel={() => scoring.setSheetOpen('wide', false)}
        onSelect={(ranPortion) => {
          scoring.setSheetOpen('wide', false);
          scoring.recordWide(ranPortion);
        }}
      />

      <NoBallDialog
        ref={sheetRefs.noBall}
        onOpen={() => scoring.setSheetOpen('noBall', true)}
        onCancel={() => scoring.setSheetOpen('noBall', false)}
        onSelect={(selection) => {
          scoring.setSheetOpen('noBall', false);
          scoring.recordNoBall(selection);
        }}
      />

      <LegByesDialog
        ref={sheetRefs.legByes}
        onOpen={() => scoring.setSheetOpen('legByes', true)}
        onCancel={() => scoring.setSheetOpen('legByes', false)}
        onSelect={(extraRuns) => {
          scoring.setSheetOpen('legByes', false);
          scoring.recordLegBye(extraRuns);
        }}
      />

      <BonusRunsDialog
        ref={sheetRefs.bonus}
        onOpen={() => scoring.setSheetOpen('bonus', true)}
        onCancel={() => scoring.setSheetOpen('bonus', false)}
        onSelect={(extraRuns) => {
          scoring.setSheetOpen('bonus', false);
          scoring.recordBonus(extraRuns);
        }}
      />

      <MoreOptionsModal
        ref={sheetRefs.more}
        onOpen={() => scoring.setSheetOpen('more', true)}
        onCancel={() => scoring.setSheetOpen('more', false)}
        onSelect={scoring.handleMoreSelect}
      />

      {capabilities.obs ? (
        <ObsConnectionSettingsModal
          visible={cockpit.showObsSettings}
          bridge={capabilities.obs}
          onClose={() => cockpit.setShowObsSettings(false)}
        />
      ) : null}

      <CockpitSettingsModal
        visible={cockpit.showCockpitSettings}
        matchId={matchId}
        youtubeUrl={match?.youtubeUrl ?? null}
        onClose={() => cockpit.setShowCockpitSettings(false)}
        onYoutubeUrlSaved={scoring.setYoutubeUrl}
      />

      <ChangeTargetBlockedDialog
        ref={sheetRefs.changeTargetBlocked}
        onOpen={() => scoring.setSheetOpen('changeTargetBlocked', true)}
        onClose={() => {
          scoring.setSheetOpen('changeTargetBlocked', false);
          scoring.closeMoreFlows();
        }}
      />

      <ScoringNotAllowedDialog
        visible={scoring.scoringBlockedOpen}
        message={scoring.scoringBlockedMessage}
        onClose={scoring.dismissScoringBlocked}
      />

      <EndInningsConfirmDialog
        ref={sheetRefs.endInnings}
        onOpen={() => scoring.setSheetOpen('endInnings', true)}
        onCancel={scoring.cancelEndInningsConfirm}
        onConfirm={() => {
          void scoring.confirmEndInnings();
        }}
      />

      <PenaltyRunsDialog
        ref={sheetRefs.penalty}
        teamOptions={scoring.penaltyTeamOptions}
        onOpen={() => scoring.setSheetOpen('penalty', true)}
        onCancel={scoring.closeMoreFlows}
        onConfirm={(teamId) => {
          scoring.closeMoreFlows();
          scoring.recordPenalty(teamId);
        }}
      />

      <ShortRunDialog
        ref={sheetRefs.shortRun}
        onOpen={() => scoring.setSheetOpen('shortRun', true)}
        onCancel={scoring.closeMoreFlows}
        onConfirm={({ runsRun, runsShort }) => {
          scoring.closeMoreFlows();
          scoring.recordShortRun(runsRun, runsShort);
        }}
      />

      <ChangeTargetDialog
        ref={sheetRefs.changeTarget}
        currentTarget={card?.effectiveTarget ?? inn?.target ?? null}
        onOpen={() => scoring.setSheetOpen('changeTarget', true)}
        onCancel={scoring.closeMoreFlows}
        onConfirm={scoring.changeTarget}
      />

      <ChangeOversDialog
        ref={sheetRefs.changeOvers}
        currentOvers={scoring.totalOvers}
        legalBalls={inn?.legalBalls ?? 0}
        onOpen={() => scoring.setSheetOpen('changeOvers', true)}
        onCancel={scoring.closeMoreFlows}
        onConfirm={scoring.changeOvers}
      />

      <ScorerRevokedDialog
        visible={scoring.scorerRevokedOpen}
        reason={scoring.scorerRevokedReason}
        onDismiss={() => {
          scoring.dismissScorerRevoked();
          router.replace(homeRouteForUser(user));
        }}
      />

      {useCockpit && matchId && inn?.inningsId ? (
        <CockpitScoringDialogs
          scoring={scoring}
          cockpit={cockpit}
          matchId={matchId}
          inningsId={inn.inningsId}
          inn={inn}
        />
      ) : null}
    </SafeAreaView>
  );
}
