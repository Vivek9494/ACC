import { Ionicons } from '@expo/vector-icons';
import { recentBallChipStyle } from '@acc/scoring-ui';
import { groupTimelineByOver, type InningsScorecard, type TimelineEntry } from '@acc/types';
import { createElement, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'react-native';

import type { AscObsStatus } from '../../../types/asc-broadcast';
import { TYPE } from '@acc/theme';
import { CockpitPanel } from './CockpitPanel';
import { canPlayBoundaryClips, isOnAirReplayBusy } from './boundary-clip-capture';
import { dropFielderId, shortRunMark } from './cockpit-stats';
import { colors, radius } from '@acc/theme';

/**
 * Same naming authority as scorecard tables (`nameOf` from display.players + squads).
 * Null or unresolvable ids render "—" — never invent a label.
 */
function ballParticipantLabel(id: string | null, nameOf: (id: string | null) => string): string {
  if (!id) return '—';
  const label = nameOf(id);
  return label === 'Player' ? '—' : label;
}

/** Extras / event marker ("nb+4", "wd", "drop", "bonus+2") — empty for plain runs and bare wickets. */
export function extrasCellLabel(code: string): string {
  const base = code.endsWith('+W') ? code.slice(0, -2) : code;
  if (base === 'W' || base === '·' || /^\d+$/.test(base)) return '';
  return recentBallChipStyle(base, false).label;
}

/** Runs column — blank for events that aren't a ball (drop, retired hurt, impact player, end). */
export function runsCellLabel(entry: Pick<TimelineEntry, 'code' | 'runs'>): string {
  return ['Drop', 'RH', 'IMP', 'End'].includes(entry.code) ? '' : String(entry.runs);
}

/** Extras column plus the short-run mark ("sr", "nb+2 sr"). */
export function ballMarksLabel(entry: Pick<TimelineEntry, 'code' | 'runsShort'>): string {
  return [extrasCellLabel(entry.code), shortRunMark(entry)].filter(Boolean).join(' ');
}

/** Spoken ball reference: "ball 3.4", or "wd in over 4" for a ball that isn't legal. */
export function ballReference(
  entry: Pick<TimelineEntry, 'label' | 'code' | 'overNumber'>,
): string {
  if (entry.label) return `ball ${entry.label}`;
  const kind = extrasCellLabel(entry.code) || 'event';
  return entry.overNumber === null ? kind : `${kind} in over ${entry.overNumber}`;
}

function groupEntriesByOver(timeline: InningsScorecard['timeline']): {
  overNumber: number;
  runs: number;
  wickets: number;
  entries: InningsScorecard['timeline'];
}[] {
  const summaries = groupTimelineByOver(timeline);
  const map = new Map<number, InningsScorecard['timeline']>();
  for (const entry of timeline) {
    if (entry.overNumber === null) continue;
    const list = map.get(entry.overNumber) ?? [];
    list.push(entry);
    map.set(entry.overNumber, list);
  }
  return summaries
    .slice()
    .reverse()
    .map((over) => ({
      overNumber: over.overNumber,
      runs: over.runs,
      wickets: over.wickets,
      entries: (map.get(over.overNumber) ?? []).slice().reverse(),
    }));
}

/** Fixed columns (# 34, R 28, Extras 60, Wkt 38, Video 48) + two 80px name columns — fits a 1366 panel. */
const TABLE_MIN_WIDTH = 368;
const CELL_PAD = '3px 4px';

const SCROLL_BODY: ViewStyle = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: '100%',
  // Contain table overflow inside the panel (never clip at the viewport).
  overflow: 'auto' as unknown as ViewStyle['overflow'],
};

const TABLE_STYLE: CSSProperties = {
  width: '100%',
  minWidth: TABLE_MIN_WIDTH,
  tableLayout: 'fixed',
  borderCollapse: 'collapse',
  fontSize: TYPE.caption,
};

const TH_STYLE: CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  padding: CELL_PAD,
  textAlign: 'left',
  fontSize: TYPE.caption,
  fontWeight: 600,
  textTransform: 'uppercase',
  color: 'var(--color-on-surface-variant, #78716c)',
  backgroundColor: 'var(--color-surface-container-low, #f5f5f4)',
  borderBottom: '1px solid var(--color-outline-variant, #e7e5e4)',
  whiteSpace: 'nowrap',
  // Overflowing header text would widen the scroll area.
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const TD_STYLE: CSSProperties = {
  padding: CELL_PAD,
  fontSize: TYPE.caption,
  color: 'var(--color-on-surface, #1c1917)',
  borderBottom:
    '1px solid color-mix(in srgb, var(--color-outline-variant, #e7e5e4) 50%, transparent)',
  verticalAlign: 'middle',
};

const TD_ELLIPSIS: CSSProperties = {
  ...TD_STYLE,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const TD_RIGHT: CSSProperties = {
  ...TD_STYLE,
  textAlign: 'right',
};

const TD_CENTER: CSSProperties = {
  ...TD_STYLE,
  textAlign: 'center',
};

const TH_RUNS: CSSProperties = {
  ...TH_STYLE,
  textAlign: 'right',
  paddingRight: 6,
};

const TD_RUNS: CSSProperties = {
  ...TD_RIGHT,
  paddingRight: 6,
};

const TH_EXTRAS: CSSProperties = TH_STYLE;

const TD_EXTRAS: CSSProperties = TD_ELLIPSIS;

const OVER_ROW: CSSProperties = {
  padding: CELL_PAD,
  fontSize: TYPE.caption,
  fontWeight: 700,
  color: 'var(--color-on-surface-variant, #78716c)',
  backgroundColor: 'var(--color-surface-container-low, #f5f5f4)',
};

const WKT_CHIP: CSSProperties = {
  display: 'inline-block',
  minWidth: 18,
  padding: '0 5px',
  borderRadius: radius,
  backgroundColor: 'var(--color-error, #E5484D)',
  color: '#fff',
  fontSize: TYPE.caption,
  fontWeight: 700,
  lineHeight: '16px',
  textAlign: 'center',
};

const VIDEO_PLACEHOLDER: CSSProperties = {
  display: 'inline-block',
  padding: 0,
  margin: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--color-on-surface-variant, #a8a29e)',
  fontSize: TYPE.caption,
  cursor: 'default',
  whiteSpace: 'nowrap',
};

/** Icon-only 32px video controls. */
const VIDEO_ICON_BOX: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 20,
  padding: 0,
  margin: 0,
  borderRadius: radius,
  verticalAlign: 'middle',
};

const VIDEO_MARKED: CSSProperties = {
  ...VIDEO_ICON_BOX,
  border: '1px solid color-mix(in srgb, var(--color-primary, #ff7a0f) 45%, transparent)',
  background: 'color-mix(in srgb, var(--color-primary, #ff7a0f) 12%, transparent)',
  cursor: 'default',
};

const PLAY_BTN: CSSProperties = {
  ...VIDEO_ICON_BOX,
  border: 'none',
  background: 'var(--color-primary, #ff7a0f)',
  cursor: 'pointer',
};

const PLAY_BTN_DISABLED: CSSProperties = {
  ...PLAY_BTN,
  opacity: 0.4,
  cursor: 'default',
};

function Colgroup(): ReactNode {
  return createElement(
    'colgroup',
    null,
    createElement('col', { style: { width: 34 } }),
    createElement('col'),
    createElement('col'),
    createElement('col', { style: { width: 28 } }),
    createElement('col', { style: { width: 60 } }),
    createElement('col', { style: { width: 38 } }),
    createElement('col', { style: { width: 48 } }),
  );
}

/** Per-ball video cell — Play (OBS on air) / Marked / —. */
function VideoCell({
  ballId,
  ballRef,
  deliveryId,
  highlightMarker,
  videoPath,
  canPlayOnAir,
  replayBusy,
  onPlay,
}: {
  ballId: string;
  /** "ball 3.4" — for labels; `ballId` stays a data attribute only. */
  ballRef: string;
  deliveryId?: string | null;
  highlightMarker: TimelineEntry['highlightMarker'];
  videoPath?: string | null;
  canPlayOnAir: boolean;
  replayBusy: boolean;
  onPlay: (opts: { videoPath: string; deliveryId?: string }) => void;
}): ReactNode {
  const clipPath =
    (typeof videoPath === 'string' && videoPath.trim()) ||
    (typeof highlightMarker?.videoPath === 'string' && highlightMarker.videoPath.trim()) ||
    null;

  if (clipPath && canPlayOnAir) {
    const disabled = replayBusy;
    return createElement(
      'button',
      {
        type: 'button',
        'data-ball-id': ballId,
        'data-highlight-status': 'CLIP_READY',
        disabled,
        title: disabled
          ? 'Replay on air — return to live before playing another clip'
          : `Watch clip of ${ballRef} (plays on air)${clipPath ? `\n${clipPath}` : ''}`,
        'aria-label': `Watch clip of ${ballRef}`,
        style: disabled ? PLAY_BTN_DISABLED : PLAY_BTN,
        onClick: () => {
          if (disabled) return;
          onPlay({
            videoPath: clipPath,
            ...(deliveryId ? { deliveryId } : {}),
          });
        },
      },
      <Ionicons name="play" size={14} color={colors.textInverse} />,
    );
  }

  if (highlightMarker || clipPath) {
    // No OBS bridge (plain Chrome) or mark-only — never browser-play the local path.
    return createElement(
      'span',
      {
        'data-ball-id': ballId,
        'data-highlight-status': highlightMarker?.status ?? 'MARKED',
        title: highlightMarker
          ? `${highlightMarker.boundaryRuns} marked @ ${highlightMarker.markedAt}`
          : 'Boundary marked',
        'aria-label': `Boundary highlight marked for ${ballRef}`,
        role: 'img',
        style: VIDEO_MARKED,
      },
      <Ionicons name="bookmark" size={12} color={colors.primary} />,
    );
  }

  return createElement(
    'button',
    {
      type: 'button',
      'data-ball-id': ballId,
      disabled: true,
      title: 'Ball clip — coming soon',
      'aria-label': `No clip for ${ballRef}`,
      style: VIDEO_PLACEHOLDER,
    },
    '—',
  );
}

function useObsReplayLock(): { canPlayOnAir: boolean; replayBusy: boolean } {
  const canPlayOnAir = canPlayBoundaryClips();
  const [status, setStatus] = useState<AscObsStatus | null>(null);

  useEffect(() => {
    if (!canPlayOnAir || typeof window === 'undefined') {
      return;
    }
    const obs = window.ascBroadcast?.obs;
    if (!obs?.onStatus || !obs.getStatus) {
      return;
    }
    let cancelled = false;
    void obs.getStatus().then((s) => {
      if (!cancelled) setStatus(s);
    });
    const unsub = obs.onStatus((s) => {
      setStatus(s);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [canPlayOnAir]);

  return {
    canPlayOnAir,
    replayBusy: isOnAirReplayBusy(status),
  };
}

export function BallByBallPanel({
  innings,
  nameOf,
}: {
  innings: InningsScorecard;
  nameOf: (id: string | null) => string;
}): React.ReactElement {
  const overs = groupEntriesByOver(innings.timeline);
  const colCount = 7;
  const { canPlayOnAir, replayBusy } = useObsReplayLock();

  const playClip = (opts: { videoPath: string; deliveryId?: string }) => {
    const obs = window.ascBroadcast?.obs;
    if (!obs?.playDeliveryClip) {
      return;
    }
    void obs.playDeliveryClip(opts).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[boundary-clip] play on air failed:', message);
    });
  };

  const header = createElement(
    'thead',
    null,
    createElement(
      'tr',
      null,
      createElement('th', { style: TH_STYLE }, '#'),
      createElement('th', { style: TH_STYLE }, 'Batter'),
      createElement('th', { style: TH_STYLE }, 'Bowler'),
      createElement('th', { style: TH_RUNS }, 'R'),
      createElement('th', { style: TH_EXTRAS }, 'Extras'),
      createElement('th', { style: { ...TH_STYLE, textAlign: 'center' } }, 'Wkt'),
      createElement('th', { style: { ...TH_STYLE, textAlign: 'center' } }, 'Video'),
    ),
  );

  const bodyRows: ReactNode[] = [];
  if (overs.length === 0) {
    bodyRows.push(
      createElement(
        'tr',
        { key: 'empty' },
        createElement(
          'td',
          {
            colSpan: colCount,
            style: { ...TD_STYLE, textAlign: 'center', padding: '24px 8px', color: '#78716c' },
          },
          'No deliveries yet',
        ),
      ),
    );
  } else {
    for (const over of overs) {
      bodyRows.push(
        createElement(
          'tr',
          { key: `over-${over.overNumber}` },
          createElement(
            'td',
            { colSpan: colCount, style: OVER_ROW },
            `Over ${over.overNumber} · ${over.runs} runs${
              over.wickets > 0 ? ` · ${over.wickets} wkt` : ''
            }`,
          ),
        ),
      );
      for (const entry of over.entries) {
        const ballId = entry.deliveryId ?? String(entry.sequence);
        const ballRef = ballReference(entry);
        const batter = ballParticipantLabel(entry.strikerId, nameOf);
        const bowler = ballParticipantLabel(entry.bowlerId, nameOf);
        const fielderId = entry.code === 'Drop' ? dropFielderId(innings, entry.sequence) : null;
        const dropLine = fielderId ? `${batter} dropped by ${nameOf(fielderId)}` : null;
        const marks = ballMarksLabel(entry);
        const shorts = entry.runsShort ?? 0;
        bodyRows.push(
          createElement(
            'tr',
            { key: entry.sequence },
            createElement('td', { style: TD_STYLE }, entry.label),
            ...(dropLine
              ? [
                  createElement(
                    'td',
                    { key: 'who', colSpan: 2, style: TD_ELLIPSIS, title: `${dropLine} (bowler ${bowler})` },
                    dropLine,
                  ),
                ]
              : [
                  createElement('td', { key: 'bat', style: TD_ELLIPSIS, title: batter }, batter),
                  createElement('td', { key: 'bowl', style: TD_ELLIPSIS, title: bowler }, bowler),
                ]),
            createElement('td', { style: TD_RUNS }, runsCellLabel(entry)),
            createElement(
              'td',
              {
                style: TD_EXTRAS,
                title: shorts > 0 ? `${marks} — ${shorts} run${shorts === 1 ? '' : 's'} short` : marks,
              },
              marks,
            ),
            createElement(
              'td',
              { style: TD_CENTER },
              entry.isWicket ? createElement('span', { style: WKT_CHIP }, 'W') : null,
            ),
            createElement(
              'td',
              { style: TD_CENTER },
              VideoCell({
                ballId,
                ballRef,
                deliveryId: entry.deliveryId,
                highlightMarker: entry.highlightMarker,
                videoPath: entry.videoPath,
                canPlayOnAir,
                replayBusy,
                onPlay: playClip,
              }),
            ),
          ),
        );
      }
    }
  }

  const table = createElement(
    'table',
    { style: TABLE_STYLE },
    Colgroup(),
    header,
    createElement('tbody', null, ...bodyRows),
  );

  return (
    <CockpitPanel title="Ball by Ball" live bodyNoPad bodyAbsolute>
      <View style={{ flex: 1, minHeight: 0, minWidth: 0, width: '100%' }}>
        <View style={SCROLL_BODY}>{table}</View>
      </View>
    </CockpitPanel>
  );
}
