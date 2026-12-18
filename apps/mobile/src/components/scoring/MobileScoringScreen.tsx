import { MATCH_TYPE_LABELS, type AuthUser } from '@acc/types';
import type { LiveScoring } from '@acc/scoring';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DroppedCatchCardSection } from './DroppedCatchCardSection';
import { LiveScoringHeader } from './LiveScoringHeader';
import { LiveScoringKeypad } from './LiveScoringKeypad';
import { LiveScoringPlayerCards } from './LiveScoringPlayerCards';
import { LiveScoringScorecardTab } from './LiveScoringScorecardTab';
import { ScoringSaveStatusBar } from './ScoringSaveStatusBar';
import { canCorrectNonStriker } from './canCorrectNonStriker';
import type { ScoringSheets } from './useScoringSheets';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Text } from '../ui/Text';

export type ScoringViewTab = 'live' | 'scorecard';

const SCORING_VIEW_TAB_OPTIONS = [
  { value: 'live' as const, label: 'Live' },
  { value: 'scorecard' as const, label: 'Scorecard' },
] as const;

/** Header toggle: live keypad vs full scorecard. */
export function ScoringViewToggle({
  value,
  onChange,
}: {
  value: ScoringViewTab;
  onChange: (tab: ScoringViewTab) => void;
}): React.ReactElement {
  return (
    <SegmentedControl
      options={SCORING_VIEW_TAB_OPTIONS}
      value={value}
      onChange={onChange}
      accessibilityLabel="Live scoring view"
    />
  );
}

export interface MobileScoringScreenProps {
  scoring: LiveScoring;
  sheets: ScoringSheets;
  user: AuthUser | null;
  viewTab: ScoringViewTab;
  /** Hook keypad gate, plus a cockpit End Over step left open across a resize. */
  keypadNotReady: boolean;
  onBack: () => void;
}

/** Phone / narrow-web scoring body: header card, crease cards, prompt banner, keypad. */
export function MobileScoringScreen({
  scoring,
  sheets,
  user,
  viewTab,
  keypadNotReady,
  onBack,
}: MobileScoringScreenProps): React.ReactElement {
  const insets = useSafeAreaInsets();
  const {
    match,
    card,
    inn,
    error,
    displayError,
    working,
    rainPaused,
    battingSlots,
    nonStrikerId,
    bowlerId,
  } = scoring;
  const sheetRefs = sheets.refs;
  const noop = (): void => undefined;

  const teamsLabel =
    match?.homeTeamName && (match?.awayTeamName || match?.externalOpponentName)
      ? `${match.homeTeamName} vs ${match.awayTeamName ?? match.externalOpponentName}`
      : (match?.homeTeamName ?? 'Match');
  const tournamentName = match?.tournamentName ?? null;
  const matchTypeLabel = match?.matchType ? MATCH_TYPE_LABELS[match.matchType] : '';

  const batsman1Card = inn?.batters.find((b) => b.playerId === battingSlots.batsman1Id);
  const batsman2Card = inn?.batters.find((b) => b.playerId === battingSlots.batsman2Id);
  const bowlerCard = inn?.bowlers.find((b) => b.playerId === bowlerId);
  const nonStrikerCard = inn?.batters.find((b) => b.playerId === nonStrikerId);
  const canChangeNonStriker = canCorrectNonStriker(nonStrikerId, nonStrikerCard);

  return (
    <View className="min-h-0 flex-1">
      {!inn ? (
        <View className="flex-1 justify-center gap-4 px-4">
          {error ? (
            <View className="rounded-control bg-primary-50 px-3 py-2">
              <Text className="font-sans text-xs text-primary">{error}</Text>
            </View>
          ) : null}
          <View className="rounded-control border border-outline-variant bg-surface p-4">
            <Text className="font-sans text-sm text-on-surface">
              {scoring.canCompleteScoringSetup
                ? 'The match is live but the first innings has not been opened yet. Complete setup to begin scoring.'
                : 'Complete match setup (toss and first innings) from your dashboard before scoring.'}
            </Text>
          </View>
          {scoring.canCompleteScoringSetup ? (
            <Button
              className=""
              disabled={working}
              label={working ? 'Opening innings…' : 'Complete match setup'}
              onPress={() => void scoring.completeScoringSetup()}
            />
          ) : (
            <Button className="" label="Go Back" onPress={onBack} />
          )}
        </View>
      ) : (
        <View className="min-h-0 flex-1">
          <ScrollView
            className="min-h-0 flex-1"
            contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {displayError ? (
              <View className="rounded-control bg-primary-50 px-3 py-2">
                <Text className="font-sans text-xs text-primary">{displayError}</Text>
              </View>
            ) : null}

            {rainPaused ? (
              <View
                className="rounded-control px-3 py-2.5"
                style={{ backgroundColor: '#E3ECFD', borderWidth: 1, borderColor: '#B8CCF5' }}
              >
                <Text className="font-sans-semibold text-sm" style={{ color: '#2F5FD0' }}>
                  🌧️ Play stopped — Rain
                </Text>
              </View>
            ) : null}

            <LiveScoringHeader
              compact
              tournamentName={tournamentName}
              teamsLabel={teamsLabel}
              matchTypeLabel={matchTypeLabel}
              resultLine={scoring.completedResultLine}
              matchState={match?.state ?? 'LIVE'}
              innings={inn}
              totalOvers={scoring.totalOvers}
              originalTarget={
                card?.originalTarget ??
                (card?.innings[0] != null ? card.innings[0].runs + 1 : null)
              }
              showRunStats={scoring.openersReady}
            />

            {viewTab === 'live' ? (
              <>
                <LiveScoringPlayerCards
                  compact
                  batsman1Id={battingSlots.batsman1Id}
                  batsman2Id={battingSlots.batsman2Id}
                  onStrikePlayerId={inn.currentStrikerId}
                  bowlerId={bowlerId}
                  batsman1Card={batsman1Card}
                  batsman2Card={batsman2Card}
                  bowlerCard={bowlerCard}
                  inningsBowlers={inn.bowlers}
                  needsIncomingBatter={scoring.needsIncomingBatter}
                  needsBowlerPick={scoring.needsBowlerForNewOver}
                  nameOf={scoring.nameOf}
                  onOpenBatsmanPicker={rainPaused ? noop : scoring.openBatsmanPickerFromBatIcon}
                  onPickBatsman1={rainPaused ? noop : () => scoring.openBatsmanPicker('striker')}
                  onPickBatsman2={rainPaused ? noop : () => scoring.openBatsmanPicker('nonStriker')}
                  nonStrikerPlayerId={nonStrikerId}
                  canChangeNonStriker={canChangeNonStriker && !rainPaused}
                  onPickBowler={rainPaused ? noop : () => scoring.openBowlerPicker()}
                />

                <DroppedCatchCardSection
                  card={card}
                  match={match}
                  user={user}
                  nameOf={scoring.nameOf}
                  innings={inn}
                />

                {scoring.scoringPrompt ? (
                  <View
                    className={`rounded-control border px-3 py-1.5 ${
                      inn?.closed
                        ? 'border-outline-variant bg-surface-container-low'
                        : 'border-primary bg-primary-container'
                    }`}
                  >
                    <Text
                      className={`font-sans-semibold text-caption ${
                        inn?.closed ? 'text-on-surface' : 'text-on-primary-container'
                      }`}
                    >
                      {scoring.scoringPrompt}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : card ? (
              <LiveScoringScorecardTab card={card} match={match} />
            ) : (
              <View className="rounded-control border border-outline-variant bg-surface-container-low px-4 py-8">
                <Text className="text-center font-sans text-sm text-on-surface-variant">
                  Scorecard unavailable
                </Text>
              </View>
            )}
          </ScrollView>

          {viewTab === 'live' ? (
            <View
              className="flex-shrink-0 gap-1.5 px-4"
              style={{
                paddingTop: 8,
                paddingBottom: Math.max(insets.bottom, 0) + 8,
              }}
            >
              <ScoringSaveStatusBar
                status={scoring.saveStatus}
                onRetry={() => {
                  void scoring.retryFailedWrite();
                }}
                onDiscard={scoring.discardFailedWrite}
              />
              <LiveScoringKeypad
                compact
                disabled={keypadNotReady}
                busy={scoring.keypadBusy}
                timeline={inn.timeline}
                pendingLabel={scoring.pendingBallLabel}
                pendingFailed={scoring.pendingFailed}
                onRuns={scoring.recordRuns}
                onWicket={sheets.openWicketSheet}
                onWide={() => sheetRefs.wide.current?.present()}
                onNoBall={() => sheetRefs.noBall.current?.present()}
                onLegBye={() => sheetRefs.legByes.current?.present()}
                onBye={() => sheetRefs.byes.current?.present()}
                onBonus={() => sheetRefs.bonus.current?.present()}
                onUndo={scoring.undo}
                onMore={rainPaused ? noop : () => sheetRefs.more.current?.present()}
                onCatchDrop={rainPaused ? noop : () => sheetRefs.catchDrop.current?.present()}
              />
            </View>
          ) : (
            <View style={{ height: Math.max(insets.bottom, 0) + 8 }} />
          )}
        </View>
      )}
    </View>
  );
}
