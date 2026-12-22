import {
  COCKPIT_CARDS,
  DEFAULT_COCKPIT_LAYOUT,
  absorbCard,
  cockpitLayoutStorageKey,
  defaultRects,
  effectiveRects,
  parseCockpitLayout,
  stackCards,
  type CardRect,
  type CockpitCardId,
  type CockpitMeasures,
} from '../../src/components/scoring/cockpit/cockpit-layout';

const m: CockpitMeasures = { summary: 230, scoring: 280, obs: 190, viewport: 800, gap: 7, showObs: true };
const all = (): boolean => true;
const rect = (rects: CardRect[], id: CockpitCardId) => rects.find((r) => r.i === id);

describe('cockpit default layout', () => {
  it('starts with every card visible and no saved sizes', () => {
    expect(DEFAULT_COCKPIT_LAYOUT).toEqual({ hidden: [], rects: null });
    expect(cockpitLayoutStorageKey('u1')).toBe('cockpitLayout:v2:u1');
  });

  it('matches the original grid: 40:30:30 top at natural height, 40:20:40 bottom filling the window', () => {
    const r = defaultRects(m);
    // Card px = h - gap (each cell carries the gap below it).
    expect(rect(r, 'summary')).toEqual({ i: 'summary', x: 0, y: 0, w: 8, h: 237 });
    expect(rect(r, 'scoring')).toEqual({ i: 'scoring', x: 0, y: 237, w: 8, h: 287 });
    expect(rect(r, 'balls')).toEqual({ i: 'balls', x: 8, y: 0, w: 6, h: 524 });
    expect(rect(r, 'obs')).toEqual({ i: 'obs', x: 14, y: 0, w: 6, h: 197 });
    // Preview capped at 220px beside OBS, as before.
    expect(rect(r, 'scoreboard')).toEqual({ i: 'scoreboard', x: 14, y: 197, w: 6, h: 227 });
    // 800 viewport - 2 gaps - 524 top = 262px band.
    expect(rect(r, 'overlay')).toEqual({ i: 'overlay', x: 0, y: 524, w: 8, h: 269 });
    expect(rect(r, 'wagon')).toMatchObject({ x: 8, y: 524, w: 4, h: 269 });
    expect(rect(r, 'scorecard')).toMatchObject({ x: 12, y: 524, w: 8, h: 269 });
    // Short windows keep the 168px bottom minimum.
    expect(rect(defaultRects({ ...m, viewport: 400 }), 'overlay')?.h).toBe(175);
    // Browser (no OBS): scoreboard spans the top band.
    expect(rect(defaultRects({ ...m, showObs: false }), 'scoreboard')).toMatchObject({ y: 0, h: 524 });
  });
});

describe('cockpit layout storage', () => {
  it('round-trips and rejects bad or incomplete data', () => {
    expect(parseCockpitLayout(JSON.stringify(DEFAULT_COCKPIT_LAYOUT))).toEqual(DEFAULT_COCKPIT_LAYOUT);
    const sized = { hidden: ['wagon'], rects: defaultRects(m) };
    expect(parseCockpitLayout(JSON.stringify(sized))).toEqual(sized);
    expect(parseCockpitLayout(null)).toBeNull();
    expect(parseCockpitLayout('{oops')).toBeNull();
    expect(parseCockpitLayout(JSON.stringify({ hidden: ['nope'], rects: null }))).toBeNull();
    expect(parseCockpitLayout(JSON.stringify({ hidden: [], rects: sized.rects.slice(1) }))).toBeNull();
    const tooWide = sized.rects.map((r) => (r.i === 'summary' ? { ...r, w: 99 } : r));
    expect(parseCockpitLayout(JSON.stringify({ hidden: [], rects: tooWide }))).toBeNull();
  });
});

describe('hiding cards', () => {
  it('hands the space to a neighbour', () => {
    const base = defaultRects(m);
    expect(rect(absorbCard(base, 'wagon', all), 'overlay')).toMatchObject({ x: 0, w: 12 });
    expect(rect(absorbCard(base, 'overlay', all), 'wagon')).toMatchObject({ x: 0, w: 12 });
    expect(rect(absorbCard(base, 'obs', all), 'scoreboard')).toMatchObject({ y: 0, h: 424 });
    expect(rect(absorbCard(base, 'scoreboard', all), 'balls')?.w).toBe(12);
    const noBalls = absorbCard(base, 'balls', all);
    expect(rect(noBalls, 'summary')?.w).toBe(14);
    expect(rect(noBalls, 'scoring')?.w).toBe(14);
  });

  it('on the default layout, un-hiding restores the exact default', () => {
    const hidden = effectiveRects({ hidden: ['wagon'], rects: null }, m, all);
    expect(rect(hidden, 'overlay')?.w).toBe(12);
    expect(effectiveRects(DEFAULT_COCKPIT_LAYOUT, m, all)).toEqual(defaultRects(m));
  });

  it('only the six side cards get a close (×) button', () => {
    expect(COCKPIT_CARDS.filter((c) => c.closable).map((c) => c.label)).toEqual([
      'Ball by Ball',
      'Broadcast / OBS',
      'Main Scoreboard',
      'Overlay Control',
      'Wagon Wheel',
      'Scorecard',
    ]);
  });

  it('narrow screens stack visible cards in reading order', () => {
    expect(stackCards(defaultRects(m)).map((r) => r.i)).toEqual([
      'summary',
      'balls',
      'obs',
      'scoreboard',
      'scoring',
      'overlay',
      'wagon',
      'scorecard',
    ]);
  });
});
