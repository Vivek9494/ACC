import { ScoringMode } from '@acc/types';
import { useLiveScoring, type LiveScoring, type LiveScoringAdapters } from '@acc/scoring';
import {
  BonusRunsModal,
  CatchDropFielderModal,
  ChangeOversModal,
  ChangeTargetBlockedModal,
  ChangeTargetModal,
  EndInningsConfirmModal,
  MoreOptionsModal,
  PenaltyRunsModal,
  ScorerRevokedModal,
  ScoringModalHost,
  ScoringNotAllowedModal,
  ShortRunModal,
  WicketDismissalModal,
} from '@acc/scoring-ui';
import { colors } from '@acc/theme';
import { Button, Text } from '@acc/ui';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactElement } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  CockpitScoringDialogs,
  CockpitScoringScreen,
  cockpitMenuActions,
  useCockpitScoring,
} from '../../../src/components/scoring/CockpitScoringScreen';
import { CATCH_DROP_SLOTS, WICKET_SLOTS } from '../../../src/components/scoring/cockpit-slots';
import { hasAscObsBridge } from '../../../src/components/scoring/cockpit/BroadcastObsPanel';
import { useCockpitLayout } from '../../../src/components/scoring/cockpit/cockpit-layout';
import { CockpitLayoutMenu } from '../../../src/components/scoring/cockpit/CockpitLayoutMenu';
import { useCockpitLogout } from '../../../src/components/scoring/cockpit/useCockpitLogout';
import { CockpitSettingsModal } from '../../../src/components/scoring/cockpit/CockpitSettingsModal';
import { ObsConnectionSettingsModal } from '../../../src/components/scoring/cockpit/ObsConnectionSettingsModal';
import { useScoringSheets } from '../../../src/components/scoring/useScoringSheets';
import { CockpitHeader } from '../../../src/components/ui/CockpitHeader';
import { useAuth } from '../../../src/lib/auth-context';
import { cockpitHomeRoute, getCockpitCapabilities } from '../../../src/lib/cockpit-environment';

/** Live scoring (cockpit only): wires the cockpit adapters into `useLiveScoring` and mounts every dialog. */
export default function LiveScoringScreen(): ReactElement {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const router = useRouter();
  const { user, status: authStatus } = useAuth();
  const capabilities = getCockpitCapabilities();
  const cockpitLayout = useCockpitLayout(user?.id, hasAscObsBridge());
  const logout = useCockpitLogout();

  const cockpit = useCockpitScoring(capabilities, () => scoring);

  const adapters: LiveScoringAdapters = {
    ...cockpit.adapters,
    dismissBatterPick: () => cockpit.setBatsmanDialog(null),
    presentIncomingBatter: () => sheets.adapters.presentIncomingBatter(),
    isWicketSheetOpen: () => sheets.adapters.isWicketSheetOpen(),
    presentInningsEnd: () => sheets.adapters.presentInningsEnd(),
    // Stay on the cockpit: the dock shows the final scorecard and Electron builds the highlight.
    onMatchCompleted: () => undefined,
  };

  const scoring: LiveScoring = useLiveScoring(
    matchId,
    {
      userId: user?.id,
      authenticated: authStatus === 'authenticated',
      useFocusEffect,
      // Pickers are cockpit dialogs, never routes.
      consumeRoutePick: () => null,
      restoreRoutePick: () => undefined,
    },
    adapters,
  );
  const sheets = useScoringSheets(scoring);
  const { match, card, inn } = scoring;
  const { refs } = sheets;

  /** Electron → Match-ID entry; browser → the match list. */
  function goHome(): void {
    const returnToBroadcastHome = capabilities.nativeWindow?.returnToBroadcastHome;
    if (returnToBroadcastHome) {
      returnToBroadcastHome();
      return;
    }
    router.replace(cockpitHomeRoute());
  }

  function notice(message: string): ReactElement {
    return (
      <View className="flex-1 bg-background">
        <CockpitHeader onBack={goHome} />
        <View className="w-full max-w-[560px] flex-1 justify-center gap-4 self-center px-4">
          <View className="rounded-control border border-outline-variant bg-surface-container-lowest p-4">
            <Text className="font-sans text-sm text-on-surface">{message}</Text>
          </View>
          <Button label="Go Back" onPress={goHome} />
        </View>
      </View>
    );
  }

  if (scoring.loading) {
    return (
      <View className="flex-1 bg-background">
        <CockpitHeader onBack={goHome} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      </View>
    );
  }
  if (scoring.sessionBlocked) {
    return notice(scoring.sessionBlocked);
  }
  if (match?.scoringMode === ScoringMode.ScorecardOnly) {
    return notice(
      'This match is scorecard-only. Enter its scorecard in the mobile app or web admin — live scoring is not available.',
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
    <View className="flex-1 bg-background">
      <CockpitHeader
        onBack={goHome}
        leading={
          <CockpitLayoutMenu
            layout={cockpitLayout}
            actions={cockpitMenuActions({
              scoring,
              cockpit,
              capabilities,
              match,
              onNewMatch: goHome,
            })}
            onLogout={logout}
          />
        }
      />
      {match && matchId ? (
        <CockpitScoringScreen
          scoring={scoring}
          sheets={sheets}
          matchId={matchId}
          match={match}
          user={user}
          keypadNotReady={keypadNotReady}
          dialogOpen={dialogOpen}
          layout={cockpitLayout}
        />
      ) : null}

      <ScoringModalHost>
        <CatchDropFielderModal
          ref={refs.catchDrop}
          slots={CATCH_DROP_SLOTS}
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

        <WicketDismissalModal
          ref={refs.wicket}
          slots={WICKET_SLOTS}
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

        <BonusRunsModal
          ref={refs.bonus}
          onOpen={() => sheets.setSheetOpen('bonus', true)}
          onCancel={() => sheets.setSheetOpen('bonus', false)}
          onSelect={(extraRuns) => {
            sheets.setSheetOpen('bonus', false);
            scoring.recordBonus(extraRuns);
          }}
        />

        <MoreOptionsModal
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

        <ChangeTargetBlockedModal
          ref={refs.changeTargetBlocked}
          onOpen={() => sheets.setSheetOpen('changeTargetBlocked', true)}
          onClose={() => {
            sheets.setSheetOpen('changeTargetBlocked', false);
            sheets.closeMoreFlows();
          }}
        />

        <ScoringNotAllowedModal
          visible={scoring.scoringBlockedOpen}
          message={scoring.scoringBlockedMessage}
          onClose={scoring.dismissScoringBlocked}
        />

        <EndInningsConfirmModal
          ref={refs.endInnings}
          summary={scoring.inningsEnd}
          onOpen={() => sheets.setSheetOpen('endInnings', true)}
          onCancel={sheets.cancelEndInnings}
          onConfirm={() => {
            void scoring.confirmEndInnings(sheets.closeEndInnings);
          }}
        />

        <PenaltyRunsModal
          ref={refs.penalty}
          teamOptions={scoring.penaltyTeamOptions}
          onOpen={() => sheets.setSheetOpen('penalty', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(teamId) => {
            sheets.closeMoreFlows();
            scoring.recordPenalty(teamId);
          }}
        />

        <ShortRunModal
          ref={refs.shortRun}
          onOpen={() => sheets.setSheetOpen('shortRun', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={({ runsRun, runsShort }) => {
            sheets.closeMoreFlows();
            scoring.recordShortRun(runsRun, runsShort);
          }}
        />

        <ChangeTargetModal
          ref={refs.changeTarget}
          currentTarget={card?.effectiveTarget ?? inn?.target ?? null}
          onOpen={() => sheets.setSheetOpen('changeTarget', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(target) => scoring.changeTarget(target, sheets.closeMoreFlows)}
        />

        <ChangeOversModal
          ref={refs.changeOvers}
          currentOvers={scoring.totalOvers}
          legalBalls={inn?.legalBalls ?? 0}
          onOpen={() => sheets.setSheetOpen('changeOvers', true)}
          onCancel={sheets.closeMoreFlows}
          onConfirm={(overs) => scoring.changeOvers(overs, sheets.closeMoreFlows)}
        />

        <ScorerRevokedModal
          visible={scoring.scorerRevokedOpen}
          reason={scoring.scorerRevokedReason}
          onDismiss={() => {
            scoring.dismissScorerRevoked();
            goHome();
          }}
        />

        {matchId && inn?.inningsId ? (
          <CockpitScoringDialogs
            scoring={scoring}
            cockpit={cockpit}
            matchId={matchId}
            inningsId={inn.inningsId}
            inn={inn}
          />
        ) : null}
      </ScoringModalHost>
    </View>
  );
}
