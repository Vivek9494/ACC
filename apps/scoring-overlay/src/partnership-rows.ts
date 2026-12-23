/**
 * Wicket-by-wicket stand rows shared by Team Partnerships and the innings-break
 * Partnerships tab: batter-only runs, per-stand balls faced, two-segment bar.
 */

import {
  partnershipBatterRuns,
  playerName,
  standBatterBalls,
  teamPartnershipStandRows,
} from './graphics-format';
import type { InningsScorecard, ScorecardResponse } from './types';

interface StandBatter {
  id: string;
  runs: number;
  balls: number;
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

function wicketOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${n}TH`;
  }
  const mod10 = n % 10;
  if (mod10 === 1) {
    return `${n}ST`;
  }
  if (mod10 === 2) {
    return `${n}ND`;
  }
  if (mod10 === 3) {
    return `${n}RD`;
  }
  return `${n}TH`;
}

/** Name plus that stand's runs (balls); the second batter reads figures-first toward the right edge. */
function batterCell(
  card: ScorecardResponse,
  batter: StandBatter | undefined,
  side: 'is-a' | 'is-b',
): HTMLElement {
  const cell = document.createElement('span');
  cell.className = `tp-batter ${side}`;
  if (!batter) {
    cell.textContent = '—';
    return cell;
  }
  const name = document.createElement('span');
  name.className = 'tp-batter-name';
  name.textContent = playerName(card.display, batter.id);
  const fig = document.createElement('span');
  fig.className = 'tp-batter-fig';
  const runs = document.createElement('span');
  runs.className = 'tp-fig-runs';
  runs.textContent = String(batter.runs);
  const balls = document.createElement('span');
  balls.className = 'tp-fig-balls';
  balls.textContent = `(${batter.balls})`;
  fig.append(runs, ' ', balls);
  if (side === 'is-a') {
    cell.append(name, fig);
  } else {
    cell.append(fig, name);
  }
  return cell;
}

/** One row per stand (max `maxStands`); `sectionClass` is the host graphic's motion class. */
export function partnershipRowElements(
  card: ScorecardResponse,
  innings: InningsScorecard,
  sectionClass: string,
  maxStands: number,
): HTMLElement[] {
  const stands = teamPartnershipStandRows(innings).slice(0, maxStands);
  const ballsByStand = standBatterBalls(
    innings.timeline,
    stands.map((row) => row.stand),
  );
  const figures = stands.map((row, index) =>
    row.stand.batterIds.slice(0, 2).map((id) => ({
      id,
      runs: partnershipBatterRuns(row.stand, id),
      balls: ballsByStand[index]?.get(id) ?? 0,
    })),
  );
  const standRuns = figures.map((pair) => pair.reduce((sum, b) => sum + b.runs, 0));
  const maxStandRuns = Math.max(0, ...standRuns);

  return stands.map((row, index) => {
    const [left, right] = figures[index] ?? [];
    const runsTotal = standRuns[index] ?? 0;
    const ballsTotal = (left?.balls ?? 0) + (right?.balls ?? 0);

    const el = document.createElement('div');
    el.className = `${sectionClass} tp-row${row.isCurrent ? ' is-current' : ''}`;

    const wicket = document.createElement('span');
    wicket.className = 'tp-wicket';
    wicket.textContent = `${wicketOrdinal(row.standNumber)}${row.isCurrent ? '*' : ''}`;

    const contrib = document.createElement('div');
    contrib.className = 'tp-contrib';
    const track = document.createElement('div');
    track.className = 'tp-bar-track';
    const scale = document.createElement('div');
    scale.className = 'tp-bar-scale';
    scale.style.width = `${maxStandRuns > 0 ? (runsTotal / maxStandRuns) * 100 : 0}%`;
    const fill = document.createElement('div');
    fill.className = 'tp-bar-fill';
    for (const [batter, side] of [
      [left, 'is-left'],
      [right, 'is-right'],
    ] as const) {
      if (batter && batter.runs > 0) {
        const seg = document.createElement('div');
        seg.className = `tp-bar-seg ${side}`;
        seg.style.flexGrow = String(batter.runs);
        fill.appendChild(seg);
      }
    }
    scale.appendChild(fill);
    track.appendChild(scale);
    const standTotal = document.createElement('p');
    standTotal.className = 'tp-stand-total';
    standTotal.textContent = `${plural(runsTotal, 'run')} (${plural(ballsTotal, 'ball')})`;
    contrib.append(track, standTotal);

    el.append(
      wicket,
      batterCell(card, left, 'is-a'),
      contrib,
      batterCell(card, right, 'is-b'),
    );
    return el;
  });
}
