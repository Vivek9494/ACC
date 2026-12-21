import {
  formatMatchTossSummaryLine,
  MATCH_STATE_LABELS,
  scorecardHasBallByBall,
  type AuthUser,
  type BatterCard,
  type BowlerCard,
  type InningsScorecard,
  type MatchDetail,
  type ScorecardResponse,
  type SquadPlayerView,
} from '@acc/types';
import type { ViewStyle } from 'react-native';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { useScoringKeyboardShortcuts } from '../../../hooks/useScoringKeyboardShortcuts';
import { COCKPIT_MAX_WIDTH_PX } from '../../../lib/desktop-layout';
import { freshestScorecard, isMatchScoringAllowed, useLiveScore } from '@acc/api-client';
import { Text } from '@acc/ui';
import { ScoringSaveStatusBar, type ScoringSaveStatus } from '../ScoringSaveStatusBar';
import type { NoBallDeliverySelection as NoBallSelection } from '@acc/api-client';
import { BallByBallPanel } from './BallByBallPanel';
import { BroadcastObsPanel, hasAscObsBridge } from './BroadcastObsPanel';
import { formatMatchFolderStamp } from './clip-storage-paths';
import { CockpitStubSlot } from './CockpitPanel';
import { OverlayControlPanel } from './OverlayControlPanel';
import { OverlayScoreboardPanel } from './OverlayScoreboardPanel';
import { ScorecardDockPanel } from './ScorecardDockPanel';
import { ScoreSummaryPanel } from './ScoreSummaryPanel';
import { ScoringInputPanel } from './ScoringInputPanel';
import { WagonWheelPanel } from './WagonWheelPanel';

/**
 * Mockup v6 structure (theme unchanged):
 * Top: natural height from left stack; columns 40:30:30 (Summary : Ball-by-Ball : Scoreboard).
 * Bottom: Overlay Control : Wagon Wheel : Scorecard at 40:20:40.
 *
 * Shell is CSS-sized (width 100% + maxWidth) so Electron BrowserView resizes reflow
 * without waiting on RN-web Dimensions. Outer centers only when the viewport exceeds
 * COCKPIT_MAX_WIDTH_PX (never alignSelf on the width:100% node).
 */
/** One prompt banner: mt-1 + py-1.5 + caption line + border. */
const BANNER_SLOT_H = 34;

const COCKPIT_OUTER: ViewStyle = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: '100%',
  alignItems: 'center',
};

const COCKPIT_SHELL: ViewStyle = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: '100%',
  maxWidth: COCKPIT_MAX_WIDTH_PX,
};

/** Short windows (1366×768 laptops): tighter gaps so the keypad stays above the status bar. */
const COMPACT_MAX_HEIGHT_PX = 800;

const COCKPIT_ROOT: ViewStyle = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: '100%',
};

/** Fills the window when it fits; scrolls (never clips) when it doesn't. */
function cockpitRootContent(compact: boolean): ViewStyle {
  const gap = compact ? 4 : 7;
  return { flexGrow: 1, minWidth: 0, width: '100%', gap, padding: gap };
}

const TOP_GRID: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  width: '100%',
  minWidth: 0,
  maxWidth: '100%',
  flexGrow: 0,
  flexShrink: 0,
  flexBasis: 'auto',
  gap: 7,
  gridTemplateColumns: 'minmax(0, 40fr) minmax(0, 30fr) minmax(0, 30fr)',
  gridTemplateRows: 'auto',
  gridTemplateAreas: '"stack balls scoreboard"',
  alignItems: 'stretch',
  overflow: 'hidden',
} as ViewStyle;

const STACK_COL: ViewStyle = {
  gridArea: 'stack',
  minWidth: 0,
  maxWidth: '100%',
  gap: 7,
  display: 'flex',
  flexDirection: 'column',
  alignSelf: 'start',
  width: '100%',
  overflow: 'hidden',
} as unknown as ViewStyle;

const BALLS_COL: ViewStyle = {
  gridArea: 'balls',
  minWidth: 0,
  maxWidth: '100%',
  minHeight: 0,
  width: '100%',
  alignSelf: 'stretch',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
} as ViewStyle;

const SCOREBOARD_COL: ViewStyle = {
  gridArea: 'scoreboard',
  minWidth: 0,
  maxWidth: '100%',
  minHeight: 0,
  width: '100%',
  alignSelf: 'stretch',
  display: 'flex',
  flexDirection: 'column',
  gap: 7,
  overflow: 'hidden',
} as ViewStyle;

/** When Broadcast/OBS is present, cap the stream preview so OBS controls fit. */
const SCOREBOARD_PREVIEW_WITH_OBS: ViewStyle = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  maxHeight: 220,
};

const BOTTOM_BAND: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  width: '100%',
  minWidth: 0,
  maxWidth: '100%',
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 'auto',
  minHeight: 168,
  gap: 7,
  gridTemplateColumns: 'minmax(0, 40fr) minmax(0, 20fr) minmax(0, 40fr)',
  gridTemplateRows: 'minmax(0, 1fr)',
  alignItems: 'stretch',
  overflow: 'hidden',
} as ViewStyle;

const OVERLAY_CONTROL_COL: ViewStyle = {
  minWidth: 0,
  maxWidth: '100%',
  minHeight: 0,
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
} as ViewStyle;

const WAGON_COL: ViewStyle = {
  minWidth: 0,
  maxWidth: '100%',
  minHeight: 0,
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
} as ViewStyle;

const SCORECARD_COL: ViewStyle = {
  minWidth: 0,
  maxWidth: '100%',
  minHeight: 0,
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
} as ViewStyle;

export interface ScoringCockpitProps {
  matchId: string;
  match: MatchDetail;
  card: ScorecardResponse | null;
  /** Null before toss / first innings — cockpit still mounts for Start Match + Squads. */
  innings: InningsScorecard | null;
  user: AuthUser | null | undefined;
  nameOf: (id: string | null) => string;
  battingTeamName: string;
  bowlingTeamName: string;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  strikerCard: BatterCard | undefined;
  nonStrikerCard: BatterCard | undefined;
  bowlerCard: BowlerCard | undefined;
  battingXi: SquadPlayerView[];
  bowlingXi: SquadPlayerView[];
  keypadDisabled: boolean;
  keypadBusy?: boolean;
  keyboardEnabled: boolean;
  error: string | null;
  saveStatus?: ScoringSaveStatus;
  onRetrySave?: () => void;
  onDiscardSave?: () => void;
  pendingLabel?: string | null;
  pendingFailed?: boolean;
  prompt: string | null;
  /** Match result when decided — under Toss + same value as top prompt on completion. */
  resultLine?: string | null;
  onRuns: (runs: number, isBoundary: boolean) => void;
  onWide: (ranPortion: number) => void;
  onNoBall: (selection: NoBallSelection) => void;
  onBye: (extraRuns: number) => void;
  onLegBye: (extraRuns: number) => void;
  onWicket: () => void;
  onOpenCatchDrop: () => void;
  onOpenBonus: () => void;
  onOpenMore: () => void;
  onPenalty: () => void;
  onUndo: () => void;
  onPickStriker: () => void;
  onPickNonStriker: () => void;
  onPickBowler: () => void;
  /** Vacant crease after a wicket — open wicket sheet Next batter. */
  needsIncomingBatter?: boolean;
  onPickIncomingBatter?: () => void;
  working?: boolean;
  onSetShotPlacement: (
    target: { deliveryId?: string; sequence: number },
    shotX: number | null,
    shotY: number | null,
  ) => void;
  /** Reload after cockpit Match Setup / startScoring. */
  onTossRecorded?: () => void | Promise<void>;
}

export function ScoringCockpit({
  matchId,
  match,
  card,
  innings,
  user,
  nameOf,
  battingTeamName,
  bowlingTeamName,
  strikerId,
  nonStrikerId,
  bowlerId,
  strikerCard,
  nonStrikerCard,
  bowlerCard,
  battingXi,
  keypadDisabled,
  keypadBusy = false,
  keyboardEnabled,
  error,
  saveStatus = { kind: 'idle' },
  onRetrySave,
  onDiscardSave,
  pendingLabel = null,
  pendingFailed = false,
  prompt,
  resultLine = null,
  onRuns,
  onWide,
  onNoBall,
  onBye,
  onLegBye,
  onWicket,
  onOpenCatchDrop,
  onOpenBonus,
  onOpenMore,
  onPenalty,
  onUndo,
  onPickStriker,
  onPickNonStriker,
  onPickBowler,
  needsIncomingBatter = false,
  onPickIncomingBatter,
  working,
  onSetShotPlacement,
  onTossRecorded,
}: ScoringCockpitProps): React.ReactElement {
  const live = useLiveScore(matchId, card);
  /** Never prefer a stale socket frame over a newer REST card (or vice versa). */
  const displayCard = freshestScorecard(card, live.state) ?? card;
  const displayInnings = displayCard?.innings.at(-1) ?? innings;
  const toss = formatMatchTossSummaryLine(match);
  const playState = MATCH_STATE_LABELS[match.state] ?? match.state;
  const showObs = hasAscObsBridge();
  const matchFolderStamp = formatMatchFolderStamp(match);
  const scoringReady = Boolean(displayInnings && displayCard);
  const showBallLevel = scorecardHasBallByBall(displayCard ?? card);
  const compact = useWindowDimensions().height <= COMPACT_MAX_HEIGHT_PX;
  const rootContent = cockpitRootContent(compact);

  useScoringKeyboardShortcuts({
    enabled: keyboardEnabled && scoringReady,
    onRuns,
    onWicket,
    onWide: () => onWide(0),
    // N = plain no-ball off the bat (same default as mobile sheet). Nb+byes/LB via the Bat/Byes/LB toggle.
    onNoBall: () => onNoBall({ branch: 'OFF_BAT', runsBat: 0 }),
    onBye: () => onBye(1),
    onLegBye: () => onLegBye(1),
    onUndo,
    /** Scoring keypad End Ball ⏎ label only — engine commits on each key. */
    onEndBall: () => {},
  });

  return (
    <View style={COCKPIT_OUTER}>
      <View style={COCKPIT_SHELL}>
        <View className="min-h-0 min-w-0 flex-1 bg-background" style={{ width: '100%' }}>
          {/* Reserves one banner's height so prompts appearing/clearing don't shift the panels. */}
          <View style={{ minHeight: BANNER_SLOT_H }}>
            {error ? (
              <View className="mx-2 mt-1 rounded-control bg-primary-50 px-3 py-1.5">
                <Text className="font-sans text-caption text-primary">{error}</Text>
              </View>
            ) : null}
            <ScoringSaveStatusBar
              status={saveStatus}
              onRetry={onRetrySave ?? (() => {})}
              onDiscard={onDiscardSave ?? (() => {})}
              className="mx-2 mt-1"
            />
            {prompt ? (
              <Pressable
                disabled={!needsIncomingBatter || !onPickIncomingBatter}
                onPress={onPickIncomingBatter}
                className="mx-2 mt-1 rounded-control border border-primary bg-primary-container px-3 py-1.5"
                accessibilityRole={needsIncomingBatter ? 'button' : undefined}
                accessibilityLabel={needsIncomingBatter ? 'Select incoming batter' : undefined}
              >
                <Text className="font-sans-semibold text-caption text-on-primary-container">
                  {prompt}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView style={COCKPIT_ROOT} contentContainerStyle={rootContent}>
            <View style={[TOP_GRID, { gap: rootContent.gap }]}>
              <View style={[STACK_COL, { gap: rootContent.gap }]}>
                <ScoreSummaryPanel
                  compact={compact}
                  matchId={matchId}
                  match={match}
                  innings={displayInnings}
                  battingTeamName={battingTeamName}
                  bowlingTeamName={bowlingTeamName}
                  nameOf={nameOf}
                  strikerId={strikerId}
                  nonStrikerId={nonStrikerId}
                  bowlerId={bowlerId}
                  strikerCard={strikerCard}
                  nonStrikerCard={nonStrikerCard}
                  bowlerCard={bowlerCard}
                  onPickStriker={onPickStriker}
                  onPickNonStriker={onPickNonStriker}
                  onPickBowler={onPickBowler}
                  onUndo={onUndo}
                  undoDisabled={!isMatchScoringAllowed(match)}
                  working={working}
                  pendingLabel={pendingLabel}
                  pendingFailed={pendingFailed}
                  resultLine={resultLine}
                  onTossRecorded={onTossRecorded}
                />
                <ScoringInputPanel
                  compact={compact}
                  disabled={keypadDisabled || !scoringReady}
                  busy={keypadBusy}
                  onRuns={onRuns}
                  onWide={onWide}
                  onNoBall={onNoBall}
                  onBye={onBye}
                  onLegBye={onLegBye}
                  onWicket={onWicket}
                  onOpenCatchDrop={onOpenCatchDrop}
                  onOpenBonus={onOpenBonus}
                  onOpenMore={onOpenMore}
                  onPenalty={onPenalty}
                  resetKey={card?.version}
                />
              </View>
              <View style={BALLS_COL}>
                {showBallLevel && displayInnings ? (
                  <BallByBallPanel innings={displayInnings} nameOf={nameOf} />
                ) : (
                  <CockpitStubSlot
                    title="Ball by Ball"
                    note={
                      showBallLevel
                        ? 'Available after toss'
                        : 'Not available for scorecard-only matches'
                    }
                  />
                )}
              </View>
              <View style={SCOREBOARD_COL}>
                {showObs && displayCard ? (
                  <BroadcastObsPanel
                    matchId={matchId}
                    matchFolderStamp={matchFolderStamp}
                    card={displayCard}
                    matchState={match.state}
                  />
                ) : null}
                <View style={showObs ? SCOREBOARD_PREVIEW_WITH_OBS : { flex: 1, minHeight: 0 }}>
                  <OverlayScoreboardPanel youtubeUrl={match.youtubeUrl} />
                </View>
              </View>
            </View>

            <View style={[BOTTOM_BAND, { gap: rootContent.gap }]}>
              <View style={OVERLAY_CONTROL_COL}>
                {displayInnings && displayCard ? (
                  <OverlayControlPanel
                    matchId={matchId}
                    match={match}
                    card={displayCard}
                    innings={displayInnings}
                    nameOf={nameOf}
                  />
                ) : (
                  <CockpitStubSlot title="Overlay Control" note="Available after toss" />
                )}
              </View>
              <View style={WAGON_COL}>
                {showBallLevel && displayInnings ? (
                  <WagonWheelPanel
                    innings={displayInnings}
                    nameOf={nameOf}
                    working={working}
                    onSetShotPlacement={onSetShotPlacement}
                  />
                ) : (
                  <CockpitStubSlot
                    title="Wagon Wheel"
                    note={
                      showBallLevel
                        ? 'Available after toss'
                        : 'Not available for scorecard-only matches'
                    }
                  />
                )}
              </View>
              <View style={SCORECARD_COL}>
                <ScorecardDockPanel
                  match={match}
                  card={displayCard}
                  innings={displayInnings}
                  battingXi={battingXi}
                  nameOf={nameOf}
                />
              </View>
            </View>
          </ScrollView>

          <View className="h-6 flex-row items-center gap-4 border-t border-outline-variant bg-surface px-3">
            <Text className="font-sans text-caption text-on-surface-variant" numberOfLines={1}>
              {playState}
              {toss ? ` — ${toss}` : ''}
            </Text>
            <View className="flex-1" />
            <Text className="font-sans text-caption text-on-surface-variant">
              Video Sync: N/A (stub)
            </Text>
            <Text className="font-sans text-caption text-on-surface-variant">
              Scoring Sync: {live.status === 'live' ? '● live' : live.status}
            </Text>
            <Text className="font-sans-semibold text-caption text-primary">
              Role: {user?.role ?? 'Scorer'} (server-enforced)
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
