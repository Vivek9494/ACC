/**
 * Premium TEAM PARTNERSHIPS — full-innings wicket-by-wicket stand table.
 * Distinct from the single-stand Current Partnership card.
 */

import './team-partnerships-card.css';
import { battingTeamLabel, findInningsByKey, resolveActiveInnings } from './graphics-format';
import { concealGraphic, revealGraphic } from './graphic-visibility';
import { partnershipRowElements } from './partnership-rows';
import { setTeamLogo, teamLogoUrl } from './team-logo';
import type { InningsScorecard, MatchContext, ScorecardResponse } from './types';
import { inningsTeamIds, teamInitials } from './view-model';

const MAX_STANDS = 10;
const SECTION_STAGGER_MS = 45;
const BAR_WIPE_START_MS = 300;
const BAR_WIPE_STEP_MS = 45;
const EXIT_MS = 320;

export interface TeamPartnershipsShowOptions {
  inningsId?: string | null;
  animate?: boolean;
}

export interface TeamPartnershipsCardController {
  host: HTMLElement;
  isOnAir: () => boolean;
  hide: () => void;
  show: (
    card: ScorecardResponse | null,
    ctx: MatchContext | null,
    options?: TeamPartnershipsShowOptions,
  ) => boolean;
  update: (
    card: ScorecardResponse | null,
    ctx: MatchContext | null,
    options?: Pick<TeamPartnershipsShowOptions, 'inningsId'>,
  ) => boolean;
}

function warnGraphics(err: unknown): void {
  console.warn('[team-partnerships]', err);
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

/** Non-decimal overs from legal balls (255 → 42.3). */
function oversFromLegalBalls(legalBalls: number): string {
  const whole = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${whole}.${rem}`;
}

function buildMarkup(): string {
  return `
    <div class="panel panel-team-partnerships">
      <section class="tp-section tp-id-strip" data-tp-section="id">
        <p data-tp-id-line class="tp-id-line">TEAM PARTNERSHIPS</p>
      </section>
      <section class="tp-section tp-header" data-tp-section="header">
        <div data-tp-shield class="tp-mono-shield team-badge" aria-hidden="true"></div>
        <div class="tp-header-copy">
          <p class="tp-kicker">Innings stands</p>
          <p class="tp-title premium-title">Team Partnerships</p>
        </div>
        <div class="tp-total-block">
          <p data-tp-total class="tp-total-badge">0/0</p>
          <p data-tp-overs class="tp-total-meta">0.0 ov</p>
        </div>
        <div class="tp-header-sweep" aria-hidden="true"></div>
      </section>
      <section class="tp-section tp-col-heads" data-tp-section="cols">
        <span>Wicket</span>
        <span>Batter</span>
        <span>Contribution</span>
        <span>Batter</span>
      </section>
      <div data-tp-rows class="tp-rows"></div>
      <p data-tp-empty class="tp-empty" hidden>No partnerships yet</p>
    </div>
  `.trim();
}

export function mountTeamPartnershipsCard(
  host: HTMLElement,
): TeamPartnershipsCardController {
  let onAir = false;
  let motionGen = 0;
  let exitTimer: number | null = null;
  const entranceTimers: number[] = [];

  const qs = <T extends HTMLElement>(selector: string): T | null =>
    host.querySelector(selector) as T | null;

  const panel = (): HTMLElement | null =>
    host.querySelector('.panel-team-partnerships');

  const ensureMarkup = (): void => {
    if (!host.querySelector('.panel-team-partnerships')) {
      host.innerHTML = buildMarkup();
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
      p.classList.remove('tp-exiting', 'tp-entering', 'tp-bars-ready');
      for (const section of p.querySelectorAll('.tp-section')) {
        section.classList.remove('tp-section-visible');
      }
      for (const fill of p.querySelectorAll('.tp-bar-fill')) {
        fill.classList.remove('is-ready');
      }
    }
  };

  const runEntrance = (): void => {
    cancelMotion();
    const p = panel();
    if (!p) {
      return;
    }
    const gen = motionGen;
    const sections = [...p.querySelectorAll<HTMLElement>('.tp-section')];
    const fills = [...p.querySelectorAll<HTMLElement>('.tp-bar-fill')];
    const reduced = prefersReducedMotion();

    if (reduced) {
      p.classList.add('tp-entering', 'tp-bars-ready');
      for (const section of sections) {
        section.classList.add('tp-section-visible');
      }
      for (const fill of fills) {
        fill.classList.add('is-ready');
      }
      return;
    }

    p.classList.remove('tp-exiting', 'tp-bars-ready');
    p.classList.add('tp-entering');
    for (const section of sections) {
      section.classList.remove('tp-section-visible');
    }
    for (const fill of fills) {
      fill.classList.remove('is-ready');
    }

    sections.forEach((section, index) => {
      const timer = window.setTimeout(() => {
        if (gen !== motionGen) {
          return;
        }
        section.classList.add('tp-section-visible');
      }, index * SECTION_STAGGER_MS);
      entranceTimers.push(timer);
    });

    fills.forEach((fill, index) => {
      const timer = window.setTimeout(() => {
        if (gen !== motionGen) {
          return;
        }
        p.classList.add('tp-bars-ready');
        fill.classList.add('is-ready');
      }, BAR_WIPE_START_MS + index * BAR_WIPE_STEP_MS);
      entranceTimers.push(timer);
    });

    const sweep = p.querySelector<HTMLElement>('.tp-header-sweep');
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
  ): boolean => {
    ensureMarkup();
    const idLine = qs<HTMLElement>('[data-tp-id-line]');
    const shield = qs<HTMLElement>('[data-tp-shield]');
    const total = qs<HTMLElement>('[data-tp-total]');
    const overs = qs<HTMLElement>('[data-tp-overs]');
    const rowsHost = qs<HTMLElement>('[data-tp-rows]');
    const empty = qs<HTMLElement>('[data-tp-empty]');
    const cols = qs<HTMLElement>('[data-tp-section="cols"]');

    if (!idLine || !shield || !total || !overs || !rowsHost || !empty || !cols) {
      return false;
    }

    const battingName = battingTeamLabel(card, innings);
    const heading = inningsHeading(innings);
    idLine.textContent = `${battingName.toUpperCase()} · ${heading.toUpperCase()}`;
    setTeamLogo(
      shield,
      teamLogoUrl(ctx, inningsTeamIds(card, innings).batting),
      teamInitials(battingName),
    );
    total.textContent = `${innings.runs}/${innings.wickets}`;
    overs.textContent = `${innings.oversText?.trim() || oversFromLegalBalls(innings.legalBalls)} ov`;

    const rows = partnershipRowElements(card, innings, 'tp-section', MAX_STANDS);
    for (const row of rows) {
      row.setAttribute('data-tp-section', 'row');
    }
    rowsHost.replaceChildren(...rows);
    empty.hidden = rows.length > 0;
    cols.hidden = rows.length === 0;

    return true;
  };

  const resolve = (
    card: ScorecardResponse | null,
    inningsId: string | null | undefined,
  ): { card: ScorecardResponse; innings: InningsScorecard } | null => {
    if (!card) {
      return null;
    }
    const innings =
      (inningsId?.trim()
        ? findInningsByKey(card, inningsId.trim())
        : null) ?? resolveActiveInnings(card);
    if (!innings) {
      return null;
    }
    return { card, innings };
  };

  const hideNode = (): void => {
    cancelMotion();
    onAir = false;
    const p = panel();
    const reduced = prefersReducedMotion();
    const ms = reduced ? 0 : EXIT_MS;

    if (p && !reduced) {
      p.classList.add('tp-exiting');
      p.classList.remove('tp-entering', 'tp-bars-ready');
      for (const section of p.querySelectorAll('.tp-section')) {
        section.classList.remove('tp-section-visible');
      }
    }

    host.classList.remove('is-visible');
    exitTimer = window.setTimeout(() => {
      exitTimer = null;
      concealGraphic(host);
    }, ms);
  };

  const reveal = (animate: boolean): void => {
    revealGraphic(host);
    if (animate) {
      requestAnimationFrame(() => runEntrance());
      return;
    }
    const p = panel();
    if (p) {
      p.classList.add('tp-entering', 'tp-bars-ready');
      for (const section of p.querySelectorAll('.tp-section')) {
        section.classList.add('tp-section-visible');
      }
      for (const fill of p.querySelectorAll('.tp-bar-fill')) {
        fill.classList.add('is-ready');
      }
    }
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
        const resolved = resolve(card, options?.inningsId);
        if (!resolved || !paint(resolved.card, resolved.innings, ctx)) {
          hideNode();
          return false;
        }
        onAir = true;
        reveal(options?.animate !== false);
        return true;
      } catch (err) {
        warnGraphics(err);
        hideNode();
        return false;
      }
    },
    update(card, ctx, options) {
      try {
        if (!onAir) {
          return false;
        }
        const resolved = resolve(card, options?.inningsId);
        if (!resolved || !paint(resolved.card, resolved.innings, ctx)) {
          hideNode();
          return false;
        }
        const p = panel();
        if (p) {
          p.classList.add('tp-entering', 'tp-bars-ready');
          for (const section of p.querySelectorAll('.tp-section')) {
            section.classList.add('tp-section-visible');
          }
          for (const fill of p.querySelectorAll('.tp-bar-fill')) {
            fill.classList.add('is-ready');
          }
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
