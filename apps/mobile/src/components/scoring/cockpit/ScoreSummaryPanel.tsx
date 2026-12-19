import {
  formatBowlerEconomyDisplay,
  formatMatchTossSummaryLine,
  type BatterCard,
  type BowlerCard,
  type InningsScorecard,
  type MatchDetail,
} from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import type { ViewStyle } from 'react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { createElement, useRef, useState } from 'react';

import { Text, Button, FIELD_ORANGE } from '@acc/ui';
import { colors } from '../../../theme/colors';
import { TYPE } from '../../../theme/typography';
import { canCorrectNonStriker } from '../canCorrectNonStriker';
import { recentBallChipStyle } from '@acc/scoring-ui';
import { BatterInlineSelect } from './BatterInlineSelect';
import { BOWLER_PLAY_CONTROL_DROPDOWN_W, BowlerInlineSelect } from './BowlerInlineSelect';
import { CockpitPanel } from './CockpitPanel';
import { CockpitRecordTossDialog } from './CockpitRecordTossDialog';
import {
  bowlerFieldTooltip,
  currentOverSummary,
  currentRunRate,
  lastFiveOversLine,
  lastWicketLine,
  oversRemainingText,
  partnershipBoundaryCounts,
} from './cockpit-stats';

export interface ScoreSummaryPanelProps {
  matchId: string;
  match: MatchDetail;
  /** Null before toss / first innings — shows teams + Start Match only. */
  innings: InningsScorecard | null;
  battingTeamName: string;
  bowlingTeamName: string;
  nameOf: (id: string | null) => string;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  strikerCard: BatterCard | undefined;
  nonStrikerCard: BatterCard | undefined;
  bowlerCard: BowlerCard | undefined;
  /** Desktop inline select — same setInningsParticipants path as the mobile picker. */
  onSelectStriker: (userId: string) => void;
  onSelectNonStriker: (userId: string) => void;
  onSelectBowler: (userId: string) => void;
  /** Vacant crease after a wicket — open wicket sheet Next batter (not the inline dropdown). */
  needsIncomingBatter?: boolean;
  onPickIncomingBatter?: () => void;
  /** Live undo last delivery (same as keyboard Backspace). */
  onUndo: () => void;
  working?: boolean;
  pendingLabel?: string | null;
  pendingFailed?: boolean;
  /** Match result when decided — shown under Toss (same string as cockpit prompt). */
  resultLine?: string | null;
  /** Reload match + scorecard after cockpit Match Setup (toss) succeeds. */
  onTossRecorded?: () => void | Promise<void>;
}

const SUMMARY_TOP: ViewStyle = {
  display: 'flex',
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 22,
};

const SUMMARY_LEFT: ViewStyle = {
  flex: 1,
  minWidth: 0,
};

const SUMMARY_STATS: ViewStyle = {
  flexGrow: 0,
  flexShrink: 0,
  flexBasis: 'auto',
  minWidth: 188,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingLeft: 20,
  borderLeftWidth: 1,
  borderLeftColor: '#e7e5e4',
};

const STAT_ROW: ViewStyle = {
  display: 'flex',
  flexDirection: 'row',
  justifyContent: 'space-between',
  gap: 16,
};

/** Bowler row: label 70 + dropdown 148 + figures 168 + two 5px gaps. */
const PLAY_COL_MIN_W = 396;

/** Two equal Play Control columns (NV Play shape); stacked when the panel can't fit both. */
const PLAY_GRID: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${PLAY_COL_MIN_W}px), 1fr))`,
  gap: 10,
  marginTop: 10,
  paddingTop: 8,
  borderTopWidth: 1,
  borderTopColor: '#e7e5e4',
} as ViewStyle;

const PLAY_COL: ViewStyle = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

/** Fixed-width numeric columns so R/B/4/6 and O/M/R/W line up. */
const STAT_CELL_W = 28;
/** Left column — fits "Non-striker"; keeps batter dropdowns aligned. */
const ROW_LABEL_W = 80;
/** Right Play Control column — shorter labels sit flush to dropdowns. */
const ROW_LABEL_W_RIGHT = 70;
/** Mid-grey — clearly legible header tone (not the faintest variant). */
const HEADER_LABEL_COLOR = '#6B7280';

const STAT_BLOCK: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  flexShrink: 0,
};

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
  minHeight: 30,
};

const LABEL_DROPDOWN_GAP = 5;

/** Rows with a fixed label column + 5px before the control (batters, bowler, etc.). */
const ROW_LABEL_GAP: ViewStyle = {
  ...ROW,
  gap: LABEL_DROPDOWN_GAP,
};

const BOWLER_STAT_LABELS = ['O', 'M', 'R', 'W', 'Eco'] as const;
const BOWLER_FIGURES_GRID: ViewStyle = {
  display: 'grid' as unknown as ViewStyle['display'],
  gridTemplateColumns: '36px 24px 32px 24px 44px',
  columnGap: 2,
  flexShrink: 0,
  alignItems: 'center',
} as ViewStyle;

const BOWLER_FIGURES_HEADER_ROW: ViewStyle = {
  ...ROW_LABEL_GAP,
  minHeight: 18,
  paddingBottom: 0,
  marginBottom: -6,
};

const HEADER_BAND: ViewStyle = {
  ...ROW,
  minHeight: 18,
  paddingBottom: 0,
  marginBottom: -6,
  justifyContent: 'flex-end',
};

function StatRow({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <View style={STAT_ROW}>
      <Text className="shrink-0 font-sans text-caption text-on-surface-variant">{label}</Text>
      <Text
        className="min-w-0 text-right font-sans-semibold text-caption text-on-surface"
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

function RowLabel({
  label,
  compact,
}: {
  label: string;
  /** Right column — narrower fixed label width, text right-aligned. */
  compact?: boolean;
}): React.ReactElement {
  const width = compact ? ROW_LABEL_W_RIGHT : ROW_LABEL_W;
  return (
    <Text
      style={{
        width,
        textAlign: compact ? 'right' : 'left',
      }}
      className="shrink-0 font-sans text-caption text-on-surface-variant"
    >
      {label}
    </Text>
  );
}

/**
 * Stat-column header band. `iconSlots` reserves the same width as trailing
 * icon buttons on data rows so labels sit exactly over R/B/4/6 or O/M/R/W.
 */
function StatHeader({
  labels,
  iconSlots,
  labelWidth = ROW_LABEL_W,
  cellWidths,
}: {
  labels: readonly string[];
  iconSlots: number;
  labelWidth?: number;
  cellWidths?: readonly number[];
}): React.ReactElement {
  return (
    <View style={HEADER_BAND}>
      <View style={{ width: labelWidth }} />
      <View style={{ flex: 1 }} />
      {Array.from({ length: iconSlots }, (_, i) => (
        <View key={i} style={{ width: 28, height: 1 }} />
      ))}
      <View style={STAT_BLOCK}>
        {labels.map((label, index) => (
          <Text
            key={label}
            style={{
              width: cellWidths?.[index] ?? STAT_CELL_W,
              color: HEADER_LABEL_COLOR,
              fontSize: TYPE.caption,
              fontWeight: '700',
              textAlign: 'right',
            }}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

function BowlerFiguresGrid({
  mode,
  values,
}: {
  mode: 'header' | 'values';
  values?: readonly (string | number)[];
}): React.ReactElement {
  const cells =
    mode === 'header' ? BOWLER_STAT_LABELS : (values ?? []).map((value) => String(value));

  return (
    <View style={BOWLER_FIGURES_GRID}>
      {cells.map((cell, index) => (
        <Text
          key={mode === 'header' ? cell : `${index}-${cell}`}
          className={`w-full text-right ${mode === 'header' ? 'font-sans text-caption font-bold' : 'font-sans-semibold text-caption text-on-surface'}`}
          style={mode === 'header' ? { color: HEADER_LABEL_COLOR } : undefined}
          numberOfLines={1}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}

function StatValues({
  values,
  cellWidths,
}: {
  values: readonly (string | number)[];
  cellWidths?: readonly number[];
}): React.ReactElement {
  return (
    <View style={STAT_BLOCK}>
      {values.map((value, index) => (
        <Text
          key={index}
          style={{ width: cellWidths?.[index] ?? STAT_CELL_W }}
          className="text-right font-sans-semibold text-caption text-on-surface"
          numberOfLines={1}
        >
          {value}
        </Text>
      ))}
    </View>
  );
}

/** Current-over delivery chips — same colour mapping as mobile RecentBallsStrip. */
function ThisOverBalls({
  balls,
  pendingLabel,
  pendingFailed,
}: {
  balls: readonly string[];
  pendingLabel?: string | null;
  pendingFailed?: boolean;
}): React.ReactElement {
  const scrollRef = useRef<ScrollView>(null);
  if (balls.length === 0 && !pendingLabel) {
    return (
      <Text className="min-w-0 flex-1 font-sans-medium text-[12px] text-on-surface-variant">—</Text>
    );
  }

  // One scrolling row (pinned to the newest ball) so a long over never grows the panel.
  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flex: 1, minWidth: 0 }}
      contentContainerStyle={{ alignItems: 'center', gap: 4 }}
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
    >
      {balls.map((code, index) => {
        const chip = recentBallChipStyle(code, false);
        const textSize =
          chip.label.length > 3
            ? 'text-[8px]'
            : chip.label.length > 2
              ? 'text-[9px]'
              : 'text-[10px]';
        return (
          <View
            key={`${index}-${code}`}
            className={`h-6 min-w-6 items-center justify-center rounded-full px-0.5 ${chip.bgClass}`}
            accessibilityLabel={`Ball ${index + 1}: ${chip.label}`}
          >
            <Text className={`font-sans-bold ${textSize} ${chip.textClass}`} numberOfLines={1}>
              {chip.label}
            </Text>
          </View>
        );
      })}
      {pendingLabel ? (
        <View
          className={`h-6 min-w-6 items-center justify-center rounded-full border border-dashed px-0.5 ${pendingFailed ? 'border-error bg-error-container' : 'border-primary bg-primary-50'}`}
          accessibilityLabel={
            pendingFailed ? `Not saved ${pendingLabel}` : `Saving ${pendingLabel}`
          }
        >
          <Text
            className={`font-sans-bold text-[10px] ${pendingFailed ? 'text-error' : 'text-primary'}`}
            numberOfLines={1}
          >
            {pendingLabel}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function batterStats(card: BatterCard | undefined): (string | number)[] {
  if (!card) return ['—', '—', '—', '—'];
  return [card.runs, card.balls, card.fours, card.sixes];
}

function bowlerStats(card: BowlerCard | undefined): (string | number)[] {
  if (!card) return ['—', '—', '—', '—', '—'];
  return [
    card.oversText,
    card.maidens,
    card.runsConceded,
    card.wickets,
    formatBowlerEconomyDisplay(card),
  ];
}

function UndoIconBtn({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled?: boolean;
}): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Undo last ball"
      className={`h-7 w-7 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest ${disabled ? 'opacity-40' : 'active:opacity-80'}`}
    >
      <Ionicons name="arrow-undo" size={14} color={disabled ? colors.textMuted : FIELD_ORANGE} />
    </Pressable>
  );
}

export function ScoreSummaryPanel({
  matchId,
  match,
  innings,
  battingTeamName,
  bowlingTeamName,
  nameOf,
  strikerId,
  nonStrikerId,
  bowlerId,
  strikerCard,
  nonStrikerCard,
  bowlerCard,
  onSelectStriker,
  onSelectNonStriker,
  onSelectBowler,
  needsIncomingBatter = false,
  onPickIncomingBatter,
  onUndo,
  working,
  pendingLabel = null,
  pendingFailed = false,
  resultLine = null,
  onTossRecorded,
}: ScoreSummaryPanelProps): React.ReactElement {
  const [recordTossOpen, setRecordTossOpen] = useState(false);
  const toss = formatMatchTossSummaryLine(match);
  const result = resultLine?.trim() || null;
  const showStartMatch = !toss && Boolean(onTossRecorded);
  const teamAName = match.homeTeamName ?? battingTeamName;
  const teamBName = match.awayTeamName ?? match.externalOpponentName ?? bowlingTeamName;
  const tossPendingMessage = 'Toss is recorded when the scorer taps Start Match.';

  if (!innings) {
    return (
      <CockpitPanel title="Score Summary & Play Control" live fitContent>
        <View style={SUMMARY_LEFT} className="gap-2">
          <Text className="font-sans-bold text-xl text-on-surface" numberOfLines={1}>
            {teamAName} vs {teamBName}
          </Text>
          <Text className="font-sans text-xs text-on-surface-variant">{tossPendingMessage}</Text>
          {showStartMatch ? (
            <Button
              label="Start Match"
              onPress={() => setRecordTossOpen(true)}
              disabled={working}
              className="mt-1 h-10 self-start px-4"
            />
          ) : null}
        </View>
        {onTossRecorded ? (
          <CockpitRecordTossDialog
            visible={recordTossOpen}
            matchId={matchId}
            match={match}
            onClose={() => setRecordTossOpen(false)}
            onRecorded={onTossRecorded}
          />
        ) : null}
      </CockpitPanel>
    );
  }

  const strikerName = strikerId ? nameOf(strikerId) : 'Select striker';
  const nonStrikerName = nonStrikerId ? nameOf(nonStrikerId) : 'Select non-striker';
  const nonStrikerChangeAllowed = canCorrectNonStriker(nonStrikerId, nonStrikerCard);
  const bowlerName = bowlerId ? nameOf(bowlerId) : 'Select bowler';
  const thisOverBalls = currentOverSummary(innings)?.balls ?? [];
  const partnership = innings.partnership;
  const partnershipBounds = partnershipBoundaryCounts(innings);
  const partnershipStats: (string | number)[] = partnership
    ? [partnership.runs, partnership.balls, partnershipBounds.fours, partnershipBounds.sixes]
    : ['—', '—', '—', '—'];

  const inningsId = innings.inningsId ?? '';

  return (
    <CockpitPanel title="Score Summary & Play Control" live fitContent>
      <View style={SUMMARY_TOP}>
        <View style={SUMMARY_LEFT}>
          <View className="flex-row flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <Text
              className="min-w-0 max-w-full font-sans-bold text-xl text-on-surface"
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {battingTeamName}
            </Text>
            <Text className="font-sans-bold text-xl text-primary">
              {innings.runs}/{innings.wickets}
            </Text>
            <Text className="font-sans text-sm text-on-surface-variant">({innings.oversText})</Text>
          </View>
          <Text className="mt-0.5 font-sans text-xs text-on-surface-variant" numberOfLines={1}>
            {innings.sequence > 1 && innings.target != null
              ? `Target ${innings.target}`
              : `${battingTeamName} to bat`}
          </Text>
          {toss ? (
            <Text className="mt-0.5 font-sans text-xs text-on-surface-variant" numberOfLines={1}>
              Toss: {toss}
            </Text>
          ) : (
            <Text className="mt-0.5 font-sans text-xs text-on-surface-variant" numberOfLines={2}>
              {tossPendingMessage}
            </Text>
          )}
          {showStartMatch ? (
            <Button
              label="Start Match"
              onPress={() => setRecordTossOpen(true)}
              disabled={working}
              className="mt-1.5 h-9 self-start px-3"
            />
          ) : null}
          {result ? (
            <Text className="mt-0.5 font-sans-semibold text-xs text-primary" numberOfLines={2}>
              {result}
            </Text>
          ) : null}
        </View>

        <View style={SUMMARY_STATS}>
          <StatRow label="Run Rate" value={currentRunRate(innings)} />
          <StatRow label="Last 5 Overs" value={lastFiveOversLine(innings)} />
          <StatRow
            label="Last Wicket"
            value={lastWicketLine(innings.fallOfWickets.at(-1), nameOf)}
          />
          <StatRow label="Overs Rem." value={oversRemainingText(innings)} />
        </View>
      </View>

      <View style={PLAY_GRID}>
        {/* LEFT — batters R B 4 6 */}
        <View style={PLAY_COL}>
          <StatHeader labels={['R', 'B', '4', '6']} iconSlots={0} />

          <View style={ROW_LABEL_GAP}>
            <RowLabel label="Striker" />
            <BatterInlineSelect
              matchId={matchId}
              inningsId={inningsId}
              role="striker"
              otherSlotUserId={nonStrikerId}
              displayName={strikerName}
              selectedUserId={strikerId}
              onSelect={onSelectStriker}
              onOpenInstead={
                innings.closed || (needsIncomingBatter && !strikerId)
                  ? onPickIncomingBatter
                  : undefined
              }
            />
            <StatValues values={batterStats(strikerCard)} />
          </View>

          <View style={ROW_LABEL_GAP}>
            <RowLabel label="Non-striker" />
            <BatterInlineSelect
              matchId={matchId}
              inningsId={inningsId}
              role="nonStriker"
              otherSlotUserId={strikerId}
              displayName={nonStrikerName}
              selectedUserId={nonStrikerId}
              onSelect={onSelectNonStriker}
              changeAllowed={nonStrikerChangeAllowed}
              onOpenInstead={
                innings.closed || (needsIncomingBatter && !nonStrikerId)
                  ? onPickIncomingBatter
                  : undefined
              }
            />
            <StatValues values={batterStats(nonStrikerCard)} />
          </View>

          <View style={ROW_LABEL_GAP}>
            <RowLabel label="Partnership" />
            <View style={{ flex: 1 }} />
            <StatValues values={partnershipStats} />
          </View>
        </View>

        {/* RIGHT — bowler figures + over/ball + this over */}
        <View style={PLAY_COL}>
          <View style={BOWLER_FIGURES_HEADER_ROW}>
            <View style={{ width: ROW_LABEL_W_RIGHT }} />
            <View style={{ width: BOWLER_PLAY_CONTROL_DROPDOWN_W }} />
            <BowlerFiguresGrid mode="header" />
          </View>

          <View style={ROW_LABEL_GAP}>
            <RowLabel label="Bowler" compact />
            {createElement(
              'div',
              { title: bowlerFieldTooltip(bowlerName, bowlerCard), style: { display: 'contents' } },
              <BowlerInlineSelect
                matchId={matchId}
                inningsId={inningsId}
                displayName={bowlerName}
                selectedUserId={bowlerId}
                onSelect={onSelectBowler}
                width={BOWLER_PLAY_CONTROL_DROPDOWN_W}
              />,
            )}
            <BowlerFiguresGrid mode="values" values={bowlerStats(bowlerCard)} />
          </View>

          <View style={ROW_LABEL_GAP}>
            <RowLabel label="Over/Ball" compact />
            <View className="min-h-[28px] min-w-[72px] items-center justify-center rounded border border-outline-variant bg-surface-container-lowest px-2">
              <Text className="font-sans-semibold text-[12px] text-on-surface">
                {innings.oversText}
              </Text>
            </View>
            <UndoIconBtn onPress={onUndo} disabled={working} />
            <Text className="ml-2 shrink-0 font-sans text-caption text-on-surface-variant">
              This over
            </Text>
            <ThisOverBalls
              balls={thisOverBalls}
              pendingLabel={pendingLabel}
              pendingFailed={pendingFailed}
            />
          </View>
        </View>
      </View>

      {onTossRecorded ? (
        <CockpitRecordTossDialog
          visible={recordTossOpen}
          matchId={matchId}
          match={match}
          onClose={() => setRecordTossOpen(false)}
          onRecorded={onTossRecorded}
        />
      ) : null}
    </CockpitPanel>
  );
}
