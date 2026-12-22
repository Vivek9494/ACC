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
import { colors } from '@acc/theme';
import { useState } from 'react';
import type { ViewStyle } from 'react-native';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import GridLayout from 'react-grid-layout';

import { useScoringKeyboardShortcuts } from '../../../hooks/useScoringKeyboardShortcuts';
import { COCKPIT_MAX_WIDTH_PX } from '../../../lib/desktop-layout';
import { freshestScorecard, isMatchScoringAllowed, useLiveScore } from '@acc/api-client';
import { Text } from '@acc/ui';
import { ScoringSaveStatusBar, type ScoringSaveStatus } from '../ScoringSaveStatusBar';
import type { NoBallDeliverySelection as NoBallSelection } from '@acc/api-client';
import { BallByBallPanel } from './BallByBallPanel';
import { BroadcastObsPanel, hasAscObsBridge } from './BroadcastObsPanel';
import { formatMatchFolderStamp } from './clip-storage-paths';
import {
  CARD_MIN,
  COCKPIT_CARDS,
  COCKPIT_GRID_COLS,
  COCKPIT_WIDE_MIN_PX,
  effectiveRects,
  stackCards,
  type CockpitCardId,
  type CockpitLayoutControls,
} from './cockpit-layout';
import { CockpitCardContext, CockpitStubSlot } from './CockpitPanel';
import { OverlayControlPanel } from './OverlayControlPanel';
import { OverlayScoreboardPanel } from './OverlayScoreboardPanel';
import { ScorecardDockPanel } from './ScorecardDockPanel';
import { ScoreSummaryPanel } from './ScoreSummaryPanel';
import { ScoringInputPanel } from './ScoringInputPanel';
import { WagonWheelPanel } from './WagonWheelPanel';

/**
 * Cards sit on a resizable react-grid-layout grid (defaults in cockpit-layout.ts keep the
 * mockup v6 40:30:30 / 40:20:40 split). Below COCKPIT_WIDE_MIN_PX they stack in one column.
 *
 * Shell is CSS-sized (width 100% + maxWidth) so Electron BrowserView resizes reflow
 * without waiting on RN-web Dimensions. Outer centers only when the viewport exceeds
 * COCKPIT_MAX_WIDTH_PX (never alignSelf on the width:100% node).
 */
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

/**
 * Fills the window when it fits; scrolls (never clips) when it doesn't. No bottom padding:
 * every grid cell carries its own bottom gap.
 */
function cockpitRootContent(gap: number): ViewStyle {
  return { flexGrow: 1, minWidth: 0, width: '100%', padding: gap, paddingBottom: 0 };
}

const CLOSABLE = new Set<CockpitCardId>(COCKPIT_CARDS.filter((c) => c.closable).map((c) => c.id));

/** Natural heights until the content-sized cards report theirs. */
const INITIAL_MEASURES = { summary: 230, scoring: 280, obs: 190 };

/** Grid rows are 1px with no vertical margin; the gap below each card is cell padding. */
function gridCellStyle(gap: number): React.CSSProperties {
  return { display: 'flex', flexDirection: 'column', boxSizing: 'border-box', paddingBottom: gap };
}

/** Bottom-right diagonal grip (react-resizable drives mouse + touch). */
function resizeHandle(ref: React.Ref<HTMLElement>, gap: number): React.ReactNode {
  return (
    <span
      ref={ref}
      style={{
        position: 'absolute',
        right: 1,
        bottom: gap + 1,
        width: 14,
        height: 14,
        cursor: 'nwse-resize',
        touchAction: 'none',
        zIndex: 2,
      }}
      aria-hidden
    >
      <svg width={14} height={14} viewBox="0 0 14 14">
        <path
          d="M13 5L5 13M13 9L9 13"
          stroke={colors.textMuted}
          strokeOpacity={0.7}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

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
  /** Card visibility and sizes (owned by the route so the header menu shares it). */
  layout: CockpitLayoutControls;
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
  layout,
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
  const viewport = useWindowDimensions();
  const compact = viewport.height <= COMPACT_MAX_HEIGHT_PX;
  const gap = compact ? 4 : 7;
  const rootContent = cockpitRootContent(gap);
  const [gridWidth, setGridWidth] = useState(0);
  const [scrollHeight, setScrollHeight] = useState(0);
  const [measured, setMeasured] = useState(INITIAL_MEASURES);
  const measure = (id: keyof typeof INITIAL_MEASURES) => (px: number) =>
    setMeasured((m) => (m[id] === px ? m : { ...m, [id]: px }));
  const width = gridWidth || viewport.width;
  const wide = width >= COCKPIT_WIDE_MIN_PX;
  const allRects = effectiveRects(
    layout.layout,
    { ...measured, viewport: scrollHeight || viewport.height, gap, showObs },
    layout.isAvailable,
  );
  const visibleRects = allRects.filter((r) => layout.isVisible(r.i));
  const gridLayout = (wide ? visibleRects : stackCards(visibleRects)).map((r) => ({
    ...r,
    ...(wide ? CARD_MIN[r.i] : {}),
  }));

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

  const ballLevelNote = showBallLevel
    ? 'Available after toss'
    : 'Not available for scorecard-only matches';
  const cards: Record<CockpitCardId, React.ReactNode> = {
    summary: (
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
    ),
    scoring: (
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
    ),
    balls:
      showBallLevel && displayInnings ? (
        <BallByBallPanel innings={displayInnings} nameOf={nameOf} />
      ) : (
        <CockpitStubSlot title="Ball by Ball" note={ballLevelNote} />
      ),
    obs:
      showObs && displayCard ? (
        <BroadcastObsPanel
          matchId={matchId}
          matchFolderStamp={matchFolderStamp}
          card={displayCard}
          matchState={match.state}
        />
      ) : (
        <CockpitStubSlot title="Broadcast / OBS" note="Available after toss" />
      ),
    scoreboard: <OverlayScoreboardPanel youtubeUrl={match.youtubeUrl} />,
    overlay:
      displayInnings && displayCard ? (
        <OverlayControlPanel
          matchId={matchId}
          match={match}
          card={displayCard}
          innings={displayInnings}
          nameOf={nameOf}
        />
      ) : (
        <CockpitStubSlot title="Overlay Control" note="Available after toss" />
      ),
    wagon:
      showBallLevel && displayInnings ? (
        <WagonWheelPanel
          innings={displayInnings}
          nameOf={nameOf}
          working={working}
          onSetShotPlacement={onSetShotPlacement}
        />
      ) : (
        <CockpitStubSlot title="Wagon Wheel" note={ballLevelNote} />
      ),
    scorecard: (
      <ScorecardDockPanel
        match={match}
        card={displayCard}
        innings={displayInnings}
        battingXi={battingXi}
        nameOf={nameOf}
      />
    ),
  };

  return (
    <View style={COCKPIT_OUTER}>
      <View style={COCKPIT_SHELL}>
        <View className="min-h-0 min-w-0 flex-1 bg-background" style={{ width: '100%' }}>
          <View>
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

          <ScrollView
            style={COCKPIT_ROOT}
            contentContainerStyle={rootContent}
            onLayout={(e) => setScrollHeight(e.nativeEvent.layout.height)}
          >
            <View onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
              <GridLayout
                width={width}
                layout={gridLayout}
                gridConfig={{
                  cols: wide ? COCKPIT_GRID_COLS : 1,
                  rowHeight: 1,
                  margin: [gap, 0],
                  containerPadding: [0, 0],
                }}
                dragConfig={{ enabled: false }}
                resizeConfig={{
                  enabled: wide,
                  handles: ['se'],
                  handleComponent: (_axis, ref) => resizeHandle(ref, gap),
                }}
                onResizeStop={(next) => layout.saveRects(allRects, next)}
                style={{ position: 'relative' }}
              >
                {gridLayout.map(({ i }) => (
                  <div key={i} style={gridCellStyle(gap)}>
                    <CockpitCardContext.Provider
                      value={{
                        onClose: CLOSABLE.has(i) ? () => layout.hide(i) : undefined,
                        onMeasure:
                          i === 'summary' || i === 'scoring' || i === 'obs' ? measure(i) : undefined,
                      }}
                    >
                      <View style={{ flex: 1, minHeight: 0, minWidth: 0 }}>{cards[i]}</View>
                    </CockpitCardContext.Provider>
                  </div>
                ))}
              </GridLayout>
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
