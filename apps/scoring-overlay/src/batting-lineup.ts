/**
 * Full batting lineup rows (batters in order, then the rest of the XI) shared by
 * the Batting card and the innings-break Batting tab.
 */

import {
  formatDismissalShort,
  formatStat,
  playerName,
  resolveBattingSide,
  shortName,
  type SidePlayer,
} from './graphics-format';
import type { BatterCard, InningsScorecard, MatchContext, ScorecardResponse } from './types';

export interface BattingLineupRow {
  name: string;
  howOut: string;
  /** R, B, 4s, 6s, SR — null for players who haven't batted (cells stay empty). */
  figures: string[] | null;
  batter: BatterCard | null;
}

export interface BattingRowOptions {
  /** Motion class of the host graphic (`bc-section` / `isc-section`). */
  sectionClass: string;
  /** Class of the R cell (`bc-col-runs` / `bc-col-num`). */
  runsClass: string;
  highlight: boolean;
  star: boolean;
}

function dismissalName(card: ScorecardResponse, id: string | null): string {
  if (!id) {
    return '—';
  }
  const full = playerName(card.display, id);
  return full === '—' ? '—' : shortName(full);
}

function howOutText(card: ScorecardResponse, batter: BatterCard, notOutLabel: string): string {
  if (batter.retiredHurt && !batter.isOut) {
    return 'retired hurt';
  }
  if (!batter.isOut) {
    return notOutLabel;
  }
  return formatDismissalShort(batter, (id) => dismissalName(card, id)).trim() || 'out';
}

function strikeRateText(batter: BatterCard): string {
  if (batter.balls <= 0) {
    return '—';
  }
  if (Number.isFinite(batter.strikeRate)) {
    return formatStat(batter.strikeRate, 2);
  }
  return formatStat((batter.runs / batter.balls) * 100, 2);
}

function dnbInRosterOrder(xi: SidePlayer[], seen: ReadonlySet<string>): SidePlayer[] {
  const remaining = xi.filter((p) => !seen.has(String(p.playerId)));
  if (remaining.length === 0 || !remaining.every((p) => p.order != null)) {
    return remaining;
  }
  return [...remaining].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function yetToBatNames(
  card: ScorecardResponse,
  innings: InningsScorecard,
  ctx: MatchContext | null,
): string[] {
  const side = resolveBattingSide(card, innings, ctx);
  if (!side || side.players.length === 0) {
    return [];
  }
  const seen = new Set(innings.batters.map((b) => String(b.playerId)));
  const names: string[] = [];
  for (const p of dnbInRosterOrder(side.players, seen)) {
    const fromDisplay = playerName(card.display, p.playerId);
    const label = fromDisplay !== '—' ? fromDisplay : p.name.trim() || '—';
    if (label !== '—') {
      names.push(label);
    }
  }
  return names;
}

export function battingLineupRows(
  card: ScorecardResponse,
  innings: InningsScorecard,
  ctx: MatchContext | null,
  labels: { notOut: string; waiting: string },
): BattingLineupRow[] {
  const rows: BattingLineupRow[] = innings.batters.map((batter) => ({
    name: playerName(card.display, batter.playerId),
    howOut: howOutText(card, batter, labels.notOut),
    figures: [
      String(batter.runs),
      String(batter.balls),
      String(batter.fours),
      String(batter.sixes),
      strikeRateText(batter),
    ],
    batter,
  }));
  for (const name of yetToBatNames(card, innings, ctx)) {
    rows.push({ name, howOut: labels.waiting, figures: null, batter: null });
  }
  return rows;
}

export function battingRowElement(
  row: BattingLineupRow,
  index: number,
  opts: BattingRowOptions,
): HTMLElement {
  const el = document.createElement('div');
  el.className = `${opts.sectionClass} bc-row bc-col-grid`;
  el.classList.add(index % 2 === 0 ? 'bc-row-alt-a' : 'bc-row-alt-b');
  if (opts.highlight) {
    el.classList.add('is-batting');
  }

  const name = document.createElement('span');
  name.className = 'bc-col-name';
  name.textContent = `${row.name}${opts.star ? ' *' : ''}`;
  if (row.name !== '—') {
    name.title = row.name;
  }

  const how = document.createElement('span');
  how.className = 'bc-col-how';
  if (opts.highlight) {
    how.classList.add('is-batting-how');
  }
  how.textContent = row.howOut;
  how.title = row.howOut;

  const runs = document.createElement('span');
  runs.className = opts.runsClass;
  el.append(name, how, runs);

  const [runsText = '', ...rest] = row.figures ?? [];
  runs.textContent = runsText;
  for (let i = 0; i < 4; i += 1) {
    const span = document.createElement('span');
    span.className = 'bc-col-num';
    span.textContent = rest[i] ?? '';
    el.appendChild(span);
  }
  return el;
}
