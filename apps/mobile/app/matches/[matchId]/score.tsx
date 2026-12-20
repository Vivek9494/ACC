import { ScoringMode } from '@acc/types';
import { useLiveScoring, type LiveScoring, type LiveScoringAdapters } from '@acc/scoring';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScoringModalHost } from '@acc/scoring-ui';

import {
  BonusRunsDialog,
  CockpitBonusRunsDialog,
} from '../../../src/components/scoring/BonusRunsDialog';
import { ByesDialog } from '../../../src/components/scoring/ByesDialog';
import {
  CatchDropFielderPicker,
  CockpitCatchDropFielderPicker,
} from '../../../src/components/scoring/CatchDropFielderPicker';
import {
  CockpitHeaderTrailing,
  CockpitScoringDialogs,
  CockpitScoringScreen,
  useCockpitScoring,
} from '../../../src/components/scoring/CockpitScoringScreen';
import { LegByesDialog } from '../../../src/components/scoring/LegByesDialog';
import {
  MobileScoringScreen,
  ScoringViewToggle,
  type ScoringViewTab,
} from '../../../src/components/scoring/MobileScoringScreen';
import {
  CockpitMoreOptionsModal,
  MoreOptionsModal,
} from '../../../src/components/scoring/MoreOptionsModal';
import { NoBallDialog } from '../../../src/components/scoring/NoBallDialog';
import {
  CockpitPenaltyRunsDialog,
  PenaltyRunsDialog,
} from '../../../src/components/scoring/PenaltyRunsDialog';
import {
  ChangeOversDialog,
  ChangeTargetBlockedDialog,
  ChangeTargetDialog,
  CockpitChangeOversDialog,
  CockpitChangeTargetBlockedDialog,
  CockpitChangeTargetDialog,
  CockpitEndInningsConfirmDialog,
  CockpitScoringNotAllowedDialog,
  EndInningsConfirmDialog,
  ScoringNotAllowedDialog,
} from '../../../src/components/scoring/ScoringAdminDialogs';
import {
  CockpitScorerRevokedDialog,
  ScorerRevokedDialog,
} from '../../../src/components/scoring/ScorerRevokedDialog';
import {
  CockpitShortRunDialog,
  ShortRunDialog,
} from '../../../src/components/scoring/ShortRunDialog';
import {
  WicketDismissalModal,
  WicketDismissalSheet,
} from '../../../src/components/scoring/WicketDismissalSheet';
import { WideBallDialog } from '../../../src/components/scoring/WideBallDialog';
import { useScoringSheets } from '../../../src/components/scoring/useScoringSheets';
import { CockpitSettingsModal } from '../../../src/components/scoring/cockpit/CockpitSettingsModal';
import { ObsConnectionSettingsModal } from '../../../src/components/scoring/cockpit/ObsConnectionSettingsModal';
import { Button, Text, FIELD_ORANGE } from '@acc/ui';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { useAuth } from '../../../src/lib/auth-context';
import { getCockpitCapabilities, isCockpitEnvironment } from '../../../src/lib/cockpit-environment';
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
  const useCockpit = isCockpitEnvironment(isDesktop);
  const WicketDialog = useCockpit ? WicketDismissalModal : WicketDismissalSheet;
  const CatchDropDialog = useCockpit ? CockpitCatchDropFielderPicker : CatchDropFielderPicker;
  const BonusDialog = useCockpit ? CockpitBonusRunsDialog : BonusRunsDialog;
  const MoreDialog = useCockpit ? CockpitMoreOptionsModal : MoreOptionsModal;
  const TargetBlockedDialog = useCockpit
    ? CockpitChangeTargetBlockedDialog
    : ChangeTargetBlockedDialog;
  const NotAllowedDialog = useCockpit ? CockpitScoringNotAllowedDialog : ScoringNotAllowedDialog;
  const EndInningsDialog = useCockpit ? CockpitEndInningsConfirmDialog : EndInningsConfirmDialog;
  const PenaltyDialog = useCockpit ? CockpitPenaltyRunsDialog : PenaltyRunsDialog;
  const ShortRun = useCockpit ? CockpitShortRunDialog : ShortRunDialog;
  const TargetDialog = useCockpit ? CockpitChangeTargetDialog : ChangeTargetDialog;
  const OversDialog = useCockpit ? CockpitChangeOversDialog : ChangeOversDialog;
  const RevokedDialog = useCockpit ? CockpitScorerRevokedDialog : ScorerRevokedDialog;
  const capabilities = getCockpitCapabilities();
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
    presentIncomingBatter: () => sheets.adapters.presentIncomingBatter(),
    isWicketSheetOpen: () => sheets.adapters.isWicketSheetOpen(),
    presentInningsEnd: () => sheets.adapters.presentInningsEnd(),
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
  // Cockpit: More's follow-up opens in the same update, so the modal host swaps content.
  const sheets = useScoringSheets(scoring, useCockpit ? 0 : 50);
  const { match, card, inn } = scoring;
  const { refs } = sheets;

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
              This match is scorecard-only. Use the Admin scorecard entry form — live scoring is not
              available.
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
    sheets.anyOpen ||
    cockpit.showCockpitSettings ||
    cockpit.showObsSettings ||
    cockpit.batsmanDialog != null ||
    cockpit.endOverStep != null;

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
          sheets={sheets}
          matchId={matchId}
          match={match}
          user={user}
          keypadNotReady={keypadNotReady}
          dialogOpen={dialogOpen}
        />
      ) : (
        <MobileScoringScreen
          scoring={scoring}
          sheets={sheets}
          user={user}
          viewTab={scoringViewTab}
          keypadNotReady={keypadNotReady}
          onBack={goToRoleHome}
        />
      )}

      <ScoringModalHost>
        <CatchDropDialog
          ref={refs.catchDrop}
          matchId={matchId ?? ''}
          inningsId={inn?.inningsId ?? ''}
          bowlingSquad={scoring.bowlingSquad}
          pickerEpoch={scoring.wicketPickerEpoch}
          onOpen={() => sheets.setSheetOpen('catchDrop', true)}
          onCancel={() => sheets.setSheetOpen('catchDrop', false)}
          onConfirm={(fielderId) => {
            sheets.setSheetOpen('catchDrop', false);
            scoring.recordCatchDrop(fielderId);
          }}
        />

        <WicketDialog
          ref={refs.wicket}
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
          onOpen={() => sheets.setWicketOpen(true)}
          onCancel={() => sheets.setWicketOpen(false)}
          onConfirmWicket={(result) => scoring.recordWicket(result)}
          onConfirmIncoming={(userId) => scoring.confirmIncomingFromWicketSheet(userId)}
        />

        <ByesDialog
          ref={refs.byes}
          onOpen={() => sheets.setSheetOpen('byes', true)}
          onCancel={() => sheets.setSheetOpen('byes', false)}
          onSelect={(extraRuns) => {
            sheets.setSheetOpen('byes', false);
            scoring.recordBye(extraRuns);
          }}
        />

        <WideBallDialog
          ref={refs.wide}
          onOpen={() => sheets.setSheetOpen('wide', true)}
          onCancel={() => sheets.setSheetOpen('wide', false)}
          onSelect={(ranPortion) => {
            sheets.setSheetOpen('wide', false);
            scoring.recordWide(ranPortion);
          }}
        />

        <NoBallDialog
          ref={refs.noBall}
          onOpen={() => sheets.setSheetOpen('noBall', true)}
          onCancel={() => sheets.setSheetOpen('noBall', false)}
          onSelect={(selection) => {
            sheets.setSheetOpen('noBall', false);
            scoring.recordNoBall(selection);
          }}
        />

        <LegByesDialog
          ref={refs.legByes}
          onOpen={() => sheets.setSheetOpen('legByes', true)}
          onCancel={() => sheets.setSheetOpen('legByes', false)}
          onSelect={(extraRuns) => {
            sheets.setSheetOpen('legByes', false);
            scoring.recordLegBye(extraRuns);
          }}
        />

        <BonusDialog
          ref={refs.bonus}
          onOpen={() => sheets.setSheetOpen('bonus', true)}
          onCancel={() => sheets.setSheetOpen('bonus', false)}
          onSelect={(extraRuns) => {
            sheets.setSheetOpen('bonus', false);
            scoring.recordBonus(extraRuns);
          }}
        />

        <MoreDialog
          ref={refs.more}
          onOpen={() => sheets.setSheetOpen('more', true)}
          onCancel={() => sheets.setSheetOpen('more', false)}
          onSelect={sheets.handleMoreSelect}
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

        <TargetBlockedDialog
          ref={refs.changeTargetBlocked}
          onOpen={() => sheets.setSheetOpen('changeTargetBlocked', true)}
          onClose={() => {
            sheets.setSheetOpen('changeTargetBlocked', false);
            sheets.closeMoreFlows();
          }}
        />

        <NotAllowedDialog
          visible={scoring.scoringBlockedOpen}
          message={scoring.scoringBlockedMessage}
          onClose={scoring.dismissScoringBlocked}
        />

        <EndInningsDialog
          ref={refs.endInnings}
          summary={scoring.inningsEnd}
          onOpen={() => sheets.setSheetOpen('endInnings', true)}
          onCancel={sheets.cancelEndInnings}
          onConfirm={() => {
            void scoring.confirmEndInnings(sheets.closeEndInnings);
          }}
        />

        <PenaltyDialog
          ref={refs.penalty}
          teamOptions={scoring.penaltyTeamOptions}
          onOpen={() => sheets.setSheetOpen('penalty', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(teamId) => {
            sheets.closeMoreFlows();
            scoring.recordPenalty(teamId);
          }}
        />

        <ShortRun
          ref={refs.shortRun}
          onOpen={() => sheets.setSheetOpen('shortRun', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={({ runsRun, runsShort }) => {
            sheets.closeMoreFlows();
            scoring.recordShortRun(runsRun, runsShort);
          }}
        />

        <TargetDialog
          ref={refs.changeTarget}
          currentTarget={card?.effectiveTarget ?? inn?.target ?? null}
          onOpen={() => sheets.setSheetOpen('changeTarget', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(target) => scoring.changeTarget(target, sheets.closeMoreFlows)}
        />

        <OversDialog
          ref={refs.changeOvers}
          currentOvers={scoring.totalOvers}
          legalBalls={inn?.legalBalls ?? 0}
          onOpen={() => sheets.setSheetOpen('changeOvers', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(overs) => scoring.changeOvers(overs, sheets.closeMoreFlows)}
        />

        <RevokedDialog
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
      </ScoringModalHost>
    </SafeAreaView>
  );
}
