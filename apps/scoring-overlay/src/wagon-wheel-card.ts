/**
 * Premium WAGON WHEEL — shot lines for a batter or the batting side, drawn on the
 * same normalized ground the cockpit uses for shot placement.
 */

import './wagon-wheel-card.css';
import {
  WAGON_WHEEL_INNER_RING_RADIUS,
  WAGON_WHEEL_STRIKER_ORIGIN,
  WAGON_WHEEL_VIEWBOX,
  filterTimelineForWagonWheel,
  wagonWheelLineColor,
  wagonWheelRunsFromEntry,
  type WagonWheelFilter,
} from '@acc/types';
import {
  battingTeamLabel,
  findInningsByKey,
  playerName,
  resolveActiveInnings,
} from './graphics-format';
import { concealGraphic, revealGraphic } from './graphic-visibility';
import { setTeamLogo, teamLogoUrl } from './team-logo';
import type {
  GraphicsCommandMessage,
  InningsScorecard,
  MatchContext,
  ScorecardResponse,
  TimelineEntry,
} from './types';
import { inningsTeamIds, teamInitials } from './view-model';

type WagonWheelPayload = NonNullable<GraphicsCommandMessage['payload']>;

const SECTION_STAGGER_MS = 45;
const EXIT_MS = 320;
const SVG_NS = 'http://www.w3.org/2000/svg';
const PITCH_HALF_LENGTH = 0.11;
const PITCH_HALF_WIDTH = 0.018;
const SHOT_LINE_WIDTH = 0.014;
const SHOT_DOT_RADIUS = 0.02625;
const SHOT_DOT_RING_WIDTH = 0.009;
const FOUR_COLOR = '#FACC15';
/** ~0.5px at the on-air field size (560px across a 2.16-unit viewBox); scales with SHOT_LINE_WIDTH. */
const FOUR_OUTLINE_WIDTH = 0.00195;
const FOUR_OUTLINE_COLOR = 'rgba(11, 20, 36, 0.6)';

/** Entrance timings (ms). Ground starts as the card's field section finishes sliding in. */
const GROUND_DELAY_MS = 300;
const GROUND_FADE_MS = 500;
const EMPTY_GROUND_PAUSE_MS = 200;
const LINE_DRAW_MS = 700;
const DOT_POP_MS = 200;
const SHOT_STAGGER_MS = 120;
/** First line start → last line finish; the stagger shrinks to fit many shots. */
const SHOTS_MAX_SPAN_MS = 3000;
const LINES_START_MS = GROUND_DELAY_MS + GROUND_FADE_MS + EMPTY_GROUND_PAUSE_MS;

function shotStaggerMs(count: number): number {
  if (count <= 1) {
    return 0;
  }
  return Math.min(SHOT_STAGGER_MS, (SHOTS_MAX_SPAN_MS - LINE_DRAW_MS) / (count - 1));
}

function shotKey(entry: TimelineEntry): string {
  return `${entry.sequence}:${entry.shotX ?? ''}:${entry.shotY ?? ''}:${wagonWheelRunsFromEntry(entry)}`;
}

function shotColor(runs: number): string {
  return runs === 4 ? FOUR_COLOR : wagonWheelLineColor(runs);
}

type PaintMode = 'enter' | 'static' | 'update';

export interface WagonWheelShowOptions {
  inningsId?: string | null;
  subject?: WagonWheelPayload['subject'];
  filter?: WagonWheelPayload['filter'];
  animate?: boolean;
}

export interface WagonWheelCardController {
  host: HTMLElement;
  isOnAir: () => boolean;
  hide: () => void;
  show: (
    card: ScorecardResponse | null,
    ctx: MatchContext | null,
    options?: WagonWheelShowOptions,
  ) => boolean;
  update: (card: ScorecardResponse | null, ctx: MatchContext | null) => boolean;
}

function warnGraphics(err: unknown): void {
  console.warn('[wagon-wheel]', err);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function inningsHeading(innings: InningsScorecard): string {
  const n = innings.sequence;
  if (n === 1) {
    return '1st Innings';
  }
  if (n === 2) {
    return '2nd Innings';
  }
  if (n === 3) {
    return '3rd Innings';
  }
  return `${n}th Innings`;
}

function batterIdOf(subject: WagonWheelPayload['subject']): string | null {
  const id = subject?.trim();
  return id && id !== 'team' ? id : null;
}

function sharedFilter(
  subject: WagonWheelPayload['subject'],
  filter: WagonWheelPayload['filter'],
): WagonWheelFilter {
  if (filter === '4s') {
    return 'fours';
  }
  if (filter === '6s') {
    return 'sixes';
  }
  if (filter === '4s6s') {
    return 'boundaries';
  }
  return batterIdOf(subject) ? 'batter' : 'team';
}

function filterLabel(filter: WagonWheelPayload['filter']): string {
  if (filter === '4s') {
    return 'Fours';
  }
  if (filter === '6s') {
    return 'Sixes';
  }
  if (filter === '4s6s') {
    return 'Fours & sixes';
  }
  return 'All shots';
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    node.setAttribute(name, String(value));
  }
  return node;
}

function groundNode(): SVGGElement {
  const ground = svgEl('g', { class: 'ww-ground' });
  const nodes: SVGElement[] = [
    svgEl('circle', { cx: 0, cy: 0, r: 1, fill: '#ecfdf5', stroke: '#166534', 'stroke-width': 0.012 }),
    svgEl('circle', {
      cx: 0,
      cy: 0,
      r: WAGON_WHEEL_INNER_RING_RADIUS,
      fill: 'none',
      stroke: 'rgba(22, 101, 52, 0.45)',
      'stroke-width': 0.009,
      'stroke-dasharray': '0.04 0.03',
    }),
  ];
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    nodes.push(
      svgEl('line', {
        x1: 0,
        y1: 0,
        x2: Math.cos(angle),
        y2: Math.sin(angle),
        stroke: 'rgba(120, 113, 108, 0.35)',
        'stroke-width': 0.006,
      }),
    );
  }
  nodes.push(
    svgEl('rect', {
      x: -PITCH_HALF_WIDTH,
      y: -PITCH_HALF_LENGTH,
      width: PITCH_HALF_WIDTH * 2,
      height: PITCH_HALF_LENGTH * 2,
      fill: '#fef3c7',
      stroke: '#92400e',
      'stroke-width': 0.012,
      rx: 0.004,
    }),
  );
  ground.append(...nodes);
  return ground;
}

/** `delayMs` null = drawn in place; otherwise the line grows from the batting point after the delay. */
function shotNode(entry: TimelineEntry, delayMs: number | null): SVGGElement {
  const origin = WAGON_WHEEL_STRIKER_ORIGIN;
  const runs = wagonWheelRunsFromEntry(entry);
  const color = shotColor(runs);
  const line = {
    x1: origin.x,
    y1: origin.y,
    x2: entry.shotX ?? origin.x,
    y2: entry.shotY ?? origin.y,
    'stroke-linecap': 'round',
    pathLength: 1,
    class: 'ww-shot-line',
  };
  const group = svgEl('g', { opacity: 0.92, class: 'ww-shot', 'data-ww-shot': shotKey(entry) });
  if (delayMs != null) {
    group.classList.add('is-animated');
    group.style.setProperty('--ww-delay', `${Math.round(delayMs)}ms`);
  }
  if (runs === 4) {
    group.append(
      svgEl('line', {
        ...line,
        stroke: FOUR_OUTLINE_COLOR,
        'stroke-width': SHOT_LINE_WIDTH + FOUR_OUTLINE_WIDTH * 2,
      }),
    );
  }
  group.append(
    svgEl('line', { ...line, stroke: color, 'stroke-width': SHOT_LINE_WIDTH }),
    svgEl('circle', {
      cx: entry.shotX ?? origin.x,
      cy: entry.shotY ?? origin.y,
      r: SHOT_DOT_RADIUS,
      fill: color,
      stroke: '#fff',
      'stroke-width': SHOT_DOT_RING_WIDTH,
      class: 'ww-shot-dot',
    }),
  );
  return group;
}

function originNode(): SVGElement {
  const origin = WAGON_WHEEL_STRIKER_ORIGIN;
  return svgEl('circle', {
    cx: origin.x,
    cy: origin.y,
    r: 0.022,
    fill: '#92400e',
    stroke: '#fff',
    'stroke-width': 0.01,
    class: 'ww-origin',
  });
}

function setTimingVars(svg: SVGSVGElement): void {
  svg.style.setProperty('--ww-ground-delay', `${GROUND_DELAY_MS}ms`);
  svg.style.setProperty('--ww-ground-ms', `${GROUND_FADE_MS}ms`);
  svg.style.setProperty('--ww-line-ms', `${LINE_DRAW_MS}ms`);
  svg.style.setProperty('--ww-dot-ms', `${DOT_POP_MS}ms`);
}

function buildMarkup(): string {
  const v = WAGON_WHEEL_VIEWBOX;
  return `
    <div class="panel panel-wagon-wheel">
      <section class="ww-section ww-id-strip">
        <p data-ww-id-line class="ww-id-line">WAGON WHEEL</p>
      </section>
      <section class="ww-section ww-header">
        <div data-ww-shield class="ww-mono-shield team-badge" aria-hidden="true"></div>
        <div class="ww-header-copy">
          <p data-ww-kicker class="ww-kicker">Wagon wheel</p>
          <p data-ww-title class="ww-title premium-title">—</p>
        </div>
        <div class="ww-total-block">
          <p data-ww-runs class="ww-total-badge premium-title">0</p>
          <p data-ww-shots class="ww-total-meta">0 shots</p>
        </div>
        <div class="ww-header-sweep" aria-hidden="true"></div>
      </section>
      <section class="ww-section ww-field">
        <svg data-ww-svg class="ww-svg" viewBox="${v.minX} ${v.minY} ${v.width} ${v.height}" role="img" aria-label="Wagon wheel"></svg>
        <p data-ww-empty class="ww-empty" hidden>No shots recorded yet</p>
      </section>
      <section class="ww-section ww-legend">
        <span class="ww-legend-item"><i style="background:${wagonWheelLineColor(1)}"></i>1–3</span>
        <span class="ww-legend-item"><i style="background:${FOUR_COLOR}"></i>Four</span>
        <span class="ww-legend-item"><i style="background:${wagonWheelLineColor(6)}"></i>Six</span>
      </section>
    </div>
  `.trim();
}

export function mountWagonWheelCard(host: HTMLElement): WagonWheelCardController {
  let onAir = false;
  let motionGen = 0;
  let exitTimer: number | null = null;
  let current: WagonWheelShowOptions = {};
  /** performance.now() when the entrance's first shot line starts; 0 when no entrance is pending. */
  let linesStartAt = 0;
  const entranceTimers: number[] = [];

  const qs = <T extends Element>(selector: string): T | null =>
    host.querySelector<T>(selector);

  const panel = (): HTMLElement | null => host.querySelector('.panel-wagon-wheel');

  const ensureMarkup = (): void => {
    if (!panel()) {
      host.innerHTML = buildMarkup();
    }
  };

  const setSectionsVisible = (p: HTMLElement): void => {
    p.classList.add('ww-entering');
    for (const section of p.querySelectorAll('.ww-section')) {
      section.classList.add('ww-section-visible');
    }
  };

  const cancelMotion = (): void => {
    motionGen += 1;
    for (const t of entranceTimers) {
      window.clearTimeout(t);
    }
    entranceTimers.length = 0;
    if (exitTimer != null) {
      window.clearTimeout(exitTimer);
      exitTimer = null;
    }
    const p = panel();
    if (p) {
      p.classList.remove('ww-exiting', 'ww-entering');
      for (const section of p.querySelectorAll('.ww-section')) {
        section.classList.remove('ww-section-visible');
      }
    }
  };

  const runEntrance = (): void => {
    cancelMotion();
    const p = panel();
    if (!p) {
      return;
    }
    if (prefersReducedMotion()) {
      setSectionsVisible(p);
      return;
    }
    const gen = motionGen;
    p.classList.add('ww-entering');
    [...p.querySelectorAll<HTMLElement>('.ww-section')].forEach((section, index) => {
      const timer = window.setTimeout(() => {
        if (gen === motionGen) {
          section.classList.add('ww-section-visible');
        }
      }, index * SECTION_STAGGER_MS);
      entranceTimers.push(timer);
    });
    const sweep = p.querySelector<HTMLElement>('.ww-header-sweep');
    if (sweep) {
      sweep.style.animation = 'none';
      void sweep.offsetWidth;
      sweep.style.animation = '';
    }
  };

  const paint = (
    card: ScorecardResponse,
    innings: InningsScorecard,
    ctx: MatchContext | null,
    mode: PaintMode,
  ): boolean => {
    ensureMarkup();
    const idLine = qs<HTMLElement>('[data-ww-id-line]');
    const shield = qs<HTMLElement>('[data-ww-shield]');
    const kicker = qs<HTMLElement>('[data-ww-kicker]');
    const title = qs<HTMLElement>('[data-ww-title]');
    const runs = qs<HTMLElement>('[data-ww-runs]');
    const shotsMeta = qs<HTMLElement>('[data-ww-shots]');
    const svg = qs<SVGSVGElement>('[data-ww-svg]');
    const empty = qs<HTMLElement>('[data-ww-empty]');
    if (!idLine || !shield || !kicker || !title || !runs || !shotsMeta || !svg || !empty) {
      return false;
    }

    const battingName = battingTeamLabel(card, innings);
    const batterId = batterIdOf(current.subject);
    const shots = filterTimelineForWagonWheel(
      innings.timeline ?? [],
      sharedFilter(current.subject, current.filter),
      batterId,
    );
    const shotRuns = shots.reduce((sum, entry) => sum + wagonWheelRunsFromEntry(entry), 0);

    idLine.textContent = `WAGON WHEEL · ${battingName.toUpperCase()} · ${inningsHeading(innings).toUpperCase()}`;
    setTeamLogo(
      shield,
      teamLogoUrl(ctx, inningsTeamIds(card, innings).batting),
      teamInitials(battingName),
    );
    kicker.textContent = filterLabel(current.filter);
    title.textContent = batterId ? playerName(card.display, batterId) : battingName;
    runs.textContent = String(shotRuns);
    shotsMeta.textContent = `runs · ${shots.length} ${shots.length === 1 ? 'shot' : 'shots'}`;

    drawShots(svg, shots, mode);
    empty.hidden = shots.length > 0;
    return true;
  };

  /**
   * `enter` rebuilds with the full sequence, `static` rebuilds fully drawn, `update` keeps
   * drawn shots untouched and animates only shots that are new since the last paint.
   */
  const drawShots = (
    svg: SVGSVGElement,
    shots: readonly TimelineEntry[],
    mode: PaintMode,
  ): void => {
    const shotsLayer = svg.querySelector<SVGGElement>(':scope > .ww-shots');
    if (mode === 'update' && shotsLayer) {
      const wanted = new Set(shots.map(shotKey));
      const drawn = new Map<string, SVGGElement>();
      for (const node of shotsLayer.querySelectorAll<SVGGElement>(':scope > .ww-shot')) {
        const key = node.getAttribute('data-ww-shot') ?? '';
        if (wanted.has(key) && !drawn.has(key)) {
          drawn.set(key, node);
        } else {
          node.remove();
        }
      }
      const animate = !prefersReducedMotion();
      const delay = Math.max(0, linesStartAt - performance.now());
      let previous: SVGGElement | null = null;
      for (const entry of shots) {
        const key = shotKey(entry);
        let node = drawn.get(key) ?? null;
        if (!node) {
          node = shotNode(entry, animate ? delay : null);
        }
        const expectedNext: ChildNode | null = previous ? previous.nextSibling : shotsLayer.firstChild;
        if (expectedNext !== node) {
          shotsLayer.insertBefore(node, expectedNext);
        }
        previous = node;
      }
      return;
    }

    const animate = mode === 'enter' && !prefersReducedMotion();
    const ground = groundNode();
    const origin = originNode();
    const layer = svgEl('g', { class: 'ww-shots' });
    const stagger = shotStaggerMs(shots.length);
    layer.append(
      ...shots.map((entry, i) => shotNode(entry, animate ? LINES_START_MS + i * stagger : null)),
    );
    if (animate) {
      ground.classList.add('is-animated');
      origin.classList.add('is-animated');
      linesStartAt = performance.now() + LINES_START_MS;
    } else {
      linesStartAt = 0;
    }
    setTimingVars(svg);
    svg.replaceChildren(ground, layer, origin);
  };

  const resolveInnings = (card: ScorecardResponse | null): InningsScorecard | null => {
    if (!card) {
      return null;
    }
    const key = current.inningsId?.trim();
    return (key ? findInningsByKey(card, key) : null) ?? resolveActiveInnings(card);
  };

  const hideNode = (): void => {
    cancelMotion();
    onAir = false;
    const p = panel();
    const reduced = prefersReducedMotion();
    if (p && !reduced) {
      p.classList.add('ww-exiting');
    }
    host.classList.remove('is-visible');
    exitTimer = window.setTimeout(
      () => {
        exitTimer = null;
        concealGraphic(host);
      },
      reduced ? 0 : EXIT_MS,
    );
  };

  return {
    host,
    isOnAir: () => onAir,
    hide() {
      try {
        hideNode();
      } catch (err) {
        warnGraphics(err);
        onAir = false;
        host.hidden = true;
        host.classList.remove('is-visible');
      }
    },
    show(card, ctx, options) {
      try {
        current = { ...options };
        const innings = resolveInnings(card);
        const mode: PaintMode = options?.animate === false ? 'static' : 'enter';
        if (!card || !innings || !paint(card, innings, ctx, mode)) {
          hideNode();
          return false;
        }
        onAir = true;
        revealGraphic(host);
        const p = panel();
        if (options?.animate === false) {
          if (p) {
            setSectionsVisible(p);
          }
        } else {
          requestAnimationFrame(() => runEntrance());
        }
        return true;
      } catch (err) {
        warnGraphics(err);
        hideNode();
        return false;
      }
    },
    update(card, ctx) {
      try {
        if (!onAir) {
          return false;
        }
        const innings = resolveInnings(card);
        if (!card || !innings || !paint(card, innings, ctx, 'update')) {
          hideNode();
          return false;
        }
        const p = panel();
        if (p) {
          setSectionsVisible(p);
        }
        return true;
      } catch (err) {
        warnGraphics(err);
        hideNode();
        return false;
      }
    },
  };
}
