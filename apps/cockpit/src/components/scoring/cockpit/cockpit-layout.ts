import { useCallback, useEffect, useState } from 'react';

/** Cockpit cards in default reading order. */
export const COCKPIT_CARDS = [
  { id: 'summary', label: 'Score Summary & Play Control', closable: false },
  { id: 'scoring', label: 'Scoring', closable: false },
  { id: 'balls', label: 'Ball by Ball', closable: true },
  { id: 'obs', label: 'Broadcast / OBS', closable: true },
  { id: 'scoreboard', label: 'Main Scoreboard', closable: true },
  { id: 'overlay', label: 'Overlay Control', closable: true },
  { id: 'wagon', label: 'Wagon Wheel', closable: true },
  { id: 'scorecard', label: 'Scorecard', closable: true },
] as const;

export type CockpitCardId = (typeof COCKPIT_CARDS)[number]['id'];

/** x/w in grid columns; y/h in px (1px rows). Each h includes the gap below the card. */
export interface CardRect {
  i: CockpitCardId;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `rects: null` = the original layout, sized live from content + window (until a resize). */
export interface CockpitLayout {
  hidden: CockpitCardId[];
  rects: CardRect[] | null;
}

export const DEFAULT_COCKPIT_LAYOUT: CockpitLayout = { hidden: [], rects: null };

export const COCKPIT_GRID_COLS = 20;
/** Below this the cockpit stacks in one column and resizing is off. */
export const COCKPIT_WIDE_MIN_PX = 1024;

/** minW in columns, minH in px. */
export const CARD_MIN: Record<CockpitCardId, { minW: number; minH: number }> = {
  summary: { minW: 5, minH: 120 },
  scoring: { minW: 5, minH: 120 },
  balls: { minW: 3, minH: 100 },
  obs: { minW: 3, minH: 100 },
  scoreboard: { minW: 3, minH: 100 },
  overlay: { minW: 5, minH: 120 },
  wagon: { minW: 3, minH: 100 },
  scorecard: { minW: 4, minH: 100 },
};

const CARD_IDS = new Set<string>(COCKPIT_CARDS.map((c) => c.id));

/** What the original CSS-grid layout sized itself from. */
export interface CockpitMeasures {
  /** Natural (content) heights of the content-sized cards, px. */
  summary: number;
  scoring: number;
  obs: number;
  /** Visible height of the scroll area, px. */
  viewport: number;
  gap: number;
  showObs: boolean;
}

/** Original bottom band minimum; main scoreboard preview cap beside OBS. */
const BOTTOM_MIN_PX = 168;
const SCOREBOARD_WITH_OBS_MAX_PX = 220;

/**
 * The pre-grid layout: top 40:30:30 (summary+scoring stack at natural height, Ball by Ball
 * and OBS+scoreboard stretched to it), bottom 40:20:40 filling the rest of the window.
 */
export function defaultRects(m: CockpitMeasures): CardRect[] {
  const g = m.gap;
  const topH = m.summary + g + m.scoring + g;
  const bottomH = Math.max(BOTTOM_MIN_PX, m.viewport - 2 * g - topH) + g;
  const obsH = m.obs + g;
  const scoreboardPx = Math.max(60, Math.min(SCOREBOARD_WITH_OBS_MAX_PX, topH - obsH - g));
  return [
    { i: 'summary', x: 0, y: 0, w: 8, h: m.summary + g },
    { i: 'scoring', x: 0, y: m.summary + g, w: 8, h: m.scoring + g },
    { i: 'balls', x: 8, y: 0, w: 6, h: topH },
    { i: 'obs', x: 14, y: 0, w: 6, h: obsH },
    m.showObs
      ? { i: 'scoreboard', x: 14, y: obsH, w: 6, h: scoreboardPx + g }
      : { i: 'scoreboard', x: 14, y: 0, w: 6, h: topH },
    { i: 'overlay', x: 0, y: topH, w: 8, h: bottomH },
    { i: 'wagon', x: 8, y: topH, w: 4, h: bottomH },
    { i: 'scorecard', x: 12, y: topH, w: 8, h: bottomH },
  ];
}

function isCardId(value: unknown): value is CockpitCardId {
  return typeof value === 'string' && CARD_IDS.has(value);
}

function parseRect(value: unknown): CardRect | null {
  if (typeof value !== 'object' || value === null) return null;
  const { i, x, y, w, h } = value as Record<string, unknown>;
  if (!isCardId(i)) return null;
  if (![x, y, w, h].every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0)) return null;
  const rect = { i, x: x as number, y: y as number, w: w as number, h: h as number };
  if (rect.w < 1 || rect.h < 1 || rect.x + rect.w > COCKPIT_GRID_COLS) return null;
  return rect;
}

/** Stored JSON → layout; null when missing or invalid (caller falls back to the default). */
export function parseCockpitLayout(raw: string | null): CockpitLayout | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { hidden, rects } = data as Record<string, unknown>;
  if (!Array.isArray(hidden) || !hidden.every(isCardId)) return null;
  if (rects === null) return { hidden: [...new Set(hidden)], rects: null };
  if (!Array.isArray(rects)) return null;
  const valid = rects.map(parseRect).filter((r): r is CardRect => r !== null);
  if (valid.length !== CARD_IDS.size || new Set(valid.map((r) => r.i)).size !== CARD_IDS.size) {
    return null;
  }
  return { hidden: [...new Set(hidden)], rects: valid };
}

function overlapsRows(a: CardRect, b: CardRect): boolean {
  return a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Remove `id` from view and let neighbours take its space so no hole is left: the card
 * directly below in the same column grows up, else left neighbours widen, else right
 * neighbours slide left and widen. The hidden card keeps its own rect for later.
 */
export function absorbCard(
  rects: CardRect[],
  id: CockpitCardId,
  isVisible: (id: CockpitCardId) => boolean,
): CardRect[] {
  const gone = rects.find((r) => r.i === id);
  if (!gone) return rects;
  const others = rects.filter((r) => r.i !== id && isVisible(r.i));

  const below = others.find((r) => r.x === gone.x && r.w === gone.w && r.y === gone.y + gone.h);
  const left = others.filter((r) => r.x + r.w === gone.x && overlapsRows(r, gone));
  const right = others.filter((r) => r.x === gone.x + gone.w && overlapsRows(r, gone));

  const grow = new Map<CockpitCardId, CardRect>();
  if (below) {
    grow.set(below.i, { ...below, y: gone.y, h: below.h + gone.h });
  } else if (left.length > 0) {
    for (const r of left) grow.set(r.i, { ...r, w: r.w + gone.w });
  } else {
    for (const r of right) grow.set(r.i, { ...r, x: gone.x, w: r.w + gone.w });
  }
  return rects.map((r) => grow.get(r.i) ?? r);
}

/** Rects to render: saved sizes, or the live default with hidden cards' space absorbed. */
export function effectiveRects(
  layout: CockpitLayout,
  m: CockpitMeasures,
  isAvailable: (id: CockpitCardId) => boolean,
): CardRect[] {
  if (layout.rects) return layout.rects;
  const hidden: CockpitCardId[] = [];
  return layout.hidden.reduce((rects, id) => {
    hidden.push(id);
    return absorbCard(rects, id, (c) => isAvailable(c) && !hidden.includes(c));
  }, defaultRects(m));
}

/** Narrow screens: visible cards in reading order, one full-width column. */
export function stackCards(rects: CardRect[]): CardRect[] {
  let y = 0;
  return [...rects]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((r) => {
      const stacked = { ...r, x: 0, y, w: 1 };
      y += r.h;
      return stacked;
    });
}

export function cockpitLayoutStorageKey(userId: string | null | undefined): string {
  return `cockpitLayout:v2:${userId ?? 'anonymous'}`;
}

function readStored(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: CockpitLayout): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode / quota: layout just won't persist.
  }
}

/** Card visibility + sizes, persisted per user in localStorage. */
export function useCockpitLayout(userId: string | null | undefined, showObs: boolean) {
  const key = cockpitLayoutStorageKey(userId);
  const load = useCallback(() => parseCockpitLayout(readStored(key)) ?? DEFAULT_COCKPIT_LAYOUT, [key]);
  const [layout, setLayout] = useState<CockpitLayout>(load);
  useEffect(() => setLayout(load()), [load]);

  const commit = useCallback(
    (next: CockpitLayout) => {
      setLayout(next);
      writeStored(key, next);
    },
    [key],
  );

  const isAvailable = (id: CockpitCardId): boolean => id !== 'obs' || showObs;
  const isVisible = (id: CockpitCardId): boolean => isAvailable(id) && !layout.hidden.includes(id);

  return {
    layout,
    isAvailable,
    isVisible,
    hide: (id: CockpitCardId) => {
      if (layout.hidden.includes(id)) return;
      commit({
        hidden: [...layout.hidden, id],
        rects: layout.rects && absorbCard(layout.rects, id, isVisible),
      });
    },
    /** Saved sizes: the card returns at its last rect and the grid pushes overlaps down. */
    show: (id: CockpitCardId) => commit({ ...layout, hidden: layout.hidden.filter((h) => h !== id) }),
    reset: () => commit(DEFAULT_COCKPIT_LAYOUT),
    /** After a resize: freeze every card's rect, with the grid's new values for visible ones. */
    saveRects: (
      current: CardRect[],
      changed: readonly { i: string; x: number; y: number; w: number; h: number }[],
    ) => {
      const byId = new Map(changed.map((r) => [r.i, r]));
      commit({
        hidden: layout.hidden,
        rects: current.map((r) => {
          const c = byId.get(r.i);
          return c ? { i: r.i, x: c.x, y: c.y, w: c.w, h: c.h } : r;
        }),
      });
    },
  };
}

export type CockpitLayoutControls = ReturnType<typeof useCockpitLayout>;
