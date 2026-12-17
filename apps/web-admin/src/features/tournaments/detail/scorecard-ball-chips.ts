import type { TimelineEntry } from '@acc/types';

export type BallChipTone = 'runs' | 'four' | 'six' | 'wicket' | 'extra';

export interface BallChipStyle {
  label: string;
  tone: BallChipTone;
  className: string;
}

const TONE_CLASS: Record<BallChipTone, string> = {
  runs: 'border border-[#DCEBEE] bg-white text-navy',
  four: 'border border-transparent bg-teal-tint text-teal-text',
  six: 'border border-transparent bg-orange-tint text-orange-text',
  wicket: 'border border-transparent bg-red-tint text-red-text',
  extra: 'border border-transparent bg-navy-tint text-navy',
};

function isWicketBallCode(code: string): boolean {
  return code === 'W' || code.endsWith('+W');
}

/** Maps an engine timeline code to chip label + web-admin tint colours. */
export function ballChipStyle(code: string, isWicket: boolean): BallChipStyle {
  if (isWicket || isWicketBallCode(code)) {
    const label = isWicketBallCode(code) ? code : 'W';
    return { label, tone: 'wicket', className: TONE_CLASS.wicket };
  }
  if (code === '·' || code === '0') {
    return { label: '.', tone: 'runs', className: TONE_CLASS.runs };
  }
  if (code === '4') {
    return { label: '4', tone: 'four', className: TONE_CLASS.four };
  }
  if (code === '6') {
    return { label: '6', tone: 'six', className: TONE_CLASS.six };
  }
  if (code === '1' || code === '2' || code === '3') {
    return { label: code, tone: 'runs', className: TONE_CLASS.runs };
  }
  if (code.startsWith('Wd')) {
    return { label: code.replace(/^Wd/, 'wd'), tone: 'extra', className: TONE_CLASS.extra };
  }
  if (code.startsWith('Nb')) {
    return { label: code.replace(/^Nb/, 'nb'), tone: 'extra', className: TONE_CLASS.extra };
  }
  if (code.startsWith('Lb')) {
    const runs = code.slice(2);
    const label = runs === '' || runs === '1' ? 'lb' : `lb+${runs}`;
    return { label, tone: 'extra', className: TONE_CLASS.extra };
  }
  if (/^B\d+$/.test(code)) {
    const runs = code.slice(1);
    const label = runs === '1' ? 'b' : `b+${runs}`;
    return { label, tone: 'extra', className: TONE_CLASS.extra };
  }
  if (code.startsWith('Pen+') || code.startsWith('Pen-')) {
    return { label: code.toLowerCase(), tone: 'extra', className: TONE_CLASS.extra };
  }
  if (code === 'Drop') {
    return { label: 'drop', tone: 'extra', className: TONE_CLASS.extra };
  }
  return { label: code, tone: 'extra', className: TONE_CLASS.extra };
}

export interface BallByBallOverRow {
  overNumber: number;
  bowlerId: string | null;
  entries: TimelineEntry[];
  runs: number;
  endScore: string;
}

/** Group timeline into overs (oldest first) with running score after each over. */
export function buildBallByBallOverRows(timeline: readonly TimelineEntry[]): BallByBallOverRow[] {
  const map = new Map<number, TimelineEntry[]>();
  for (const entry of timeline) {
    if (entry.overNumber === null) continue;
    const list = map.get(entry.overNumber) ?? [];
    list.push(entry);
    map.set(entry.overNumber, list);
  }

  let cumRuns = 0;
  let cumWickets = 0;
  return [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([overNumber, entries]) => {
      let runs = 0;
      let wickets = 0;
      let bowlerId: string | null = null;
      for (const entry of entries) {
        runs += entry.runs;
        if (entry.isWicket) wickets += 1;
        if (!bowlerId && entry.bowlerId) bowlerId = entry.bowlerId;
      }
      cumRuns += runs;
      cumWickets += wickets;
      return {
        overNumber,
        bowlerId,
        entries,
        runs,
        endScore: `${cumRuns}/${cumWickets}`,
      };
    });
}
