import {
  InningsType,
  type InningsScorecard,
  type ScorecardResponse,
  type TimelineEntry,
} from '@acc/types';

export function innings(overrides: Partial<InningsScorecard> = {}): InningsScorecard {
  return {
    inningsId: 'inn-1',
    sequence: 1,
    inningsType: InningsType.Normal,
    battingTeamId: 'home',
    bowlingTeamId: 'away',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    oversText: '0.0',
    oversAllotted: 20,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 },
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    recentOvers: [],
    timeline: [],
    partnership: null,
    partnerships: [],
    currentStrikerId: 'h1',
    currentNonStrikerId: 'h2',
    currentBowlerId: 'a1',
    freeHitNext: false,
    closed: false,
    closeReason: null,
    target: null,
    droppedCatches: [],
    droppedCatchEvents: [],
    ...overrides,
  };
}

export function ball(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    sequence: 1,
    overNumber: 0,
    ballNumber: 1,
    label: '0.1',
    code: '1',
    runs: 1,
    isWicket: false,
    isBoundary: false,
    description: '1 run',
    strikerId: 'h1',
    nonStrikerId: 'h2',
    bowlerId: 'a1',
    ...overrides,
  };
}

export function scorecard(live: InningsScorecard[], version = 1): ScorecardResponse {
  return {
    matchId: 'match-1',
    version,
    originalTarget: null,
    dlsTarget: null,
    effectiveTarget: null,
    innings: live,
    result: {
      decided: false,
      isTie: false,
      isNoResult: false,
      winningTeamId: null,
      marginRuns: null,
      marginWickets: null,
      superOverRequired: false,
      note: null,
    },
    display: { players: {}, innings: [] },
  };
}
