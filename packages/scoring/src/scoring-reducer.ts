/**
 * Pure synchronous transitions for live scoring state (what score.tsx kept in useState).
 * Guards that must be read synchronously (pending write, picker suppress keys, in-flight
 * flags) stay refs inside {@link useLiveScoring}.
 */
import type {
  InningsScorecard,
  MatchDetail,
  ScorecardResponse,
  ScorerRevokedReason,
} from '@acc/types';
import {
  applyBattingSlotPick,
  SCORING_NOT_ALLOWED_MESSAGE,
  syncBattingSlots,
  type BattingSlotPick,
  type BattingSlots,
} from '@acc/api-client';

import type { ScoringSaveStatus } from './types';

export type ScoringSheet =
  | 'wicket'
  | 'wide'
  | 'noBall'
  | 'legByes'
  | 'byes'
  | 'bonus'
  | 'catchDrop'
  | 'more'
  | 'shortRun'
  | 'penalty'
  | 'changeTarget'
  | 'changeOvers'
  | 'changeTargetBlocked'
  | 'endInnings';

/** More menu and the sheets it hands off to — closed together. */
const MORE_FLOW_SHEETS = [
  'more',
  'shortRun',
  'penalty',
  'changeTarget',
  'changeOvers',
  'changeTargetBlocked',
] as const satisfies readonly ScoringSheet[];

export type LiveScoringState = {
  match: MatchDetail | null;
  card: ScorecardResponse | null;
  loading: boolean;
  working: boolean;
  /** 403 from the scoring session — shown instead of the scoring UI. */
  sessionBlocked: string | null;
  error: string | null;
  saveStatus: ScoringSaveStatus;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  battingSlots: BattingSlots;
  scorerRevokedOpen: boolean;
  scorerRevokedReason: ScorerRevokedReason | undefined;
  scoringBlockedOpen: boolean;
  scoringBlockedMessage: string;
  /** Bumps so the wicket sheet refreshes preloaded fielder / incoming lists. */
  wicketPickerEpoch: number;
  sheets: Record<ScoringSheet, boolean>;
};

export type LiveScoringEvent =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; match: MatchDetail | null; card: ScorecardResponse }
  | { type: 'LOAD_BLOCKED'; message: string }
  | { type: 'LOAD_FAILED'; message: string }
  | { type: 'SYNC_CARD'; card: ScorecardResponse; match: MatchDetail | null }
  | { type: 'SET_CREASE'; strikerId?: string | null; nonStrikerId?: string | null; bowlerId?: string | null }
  | { type: 'CLEAR_CREASE' }
  | { type: 'APPLY_PICK'; pick: BattingSlotPick }
  | { type: 'SET_MATCH'; match: MatchDetail }
  | { type: 'SET_YOUTUBE_URL'; youtubeUrl: string | null }
  | { type: 'SET_WORKING'; working: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'SET_SAVE_STATUS'; saveStatus: ScoringSaveStatus }
  | { type: 'SCORER_REVOKED'; reason: ScorerRevokedReason | undefined }
  | { type: 'SCORER_REVOKED_DISMISSED' }
  | { type: 'SCORING_BLOCKED'; message: string }
  | { type: 'SCORING_BLOCKED_DISMISSED' }
  | { type: 'BUMP_WICKET_EPOCH' }
  | { type: 'SET_SHEET'; sheet: ScoringSheet; open: boolean }
  | { type: 'CLOSE_MORE_FLOWS' };

export function initialLiveScoringState(): LiveScoringState {
  return {
    match: null,
    card: null,
    loading: true,
    working: false,
    sessionBlocked: null,
    error: null,
    saveStatus: { kind: 'idle' },
    strikerId: null,
    nonStrikerId: null,
    bowlerId: null,
    battingSlots: { batsman1Id: null, batsman2Id: null },
    scorerRevokedOpen: false,
    scorerRevokedReason: undefined,
    scoringBlockedOpen: false,
    scoringBlockedMessage: SCORING_NOT_ALLOWED_MESSAGE,
    wicketPickerEpoch: 0,
    sheets: {
      wicket: false,
      wide: false,
      noBall: false,
      legByes: false,
      byes: false,
      bonus: false,
      catchDrop: false,
      more: false,
      shortRun: false,
      penalty: false,
      changeTarget: false,
      changeOvers: false,
      changeTargetBlocked: false,
      endInnings: false,
    },
  };
}

type MatchOpeners = Pick<
  MatchDetail,
  'openingStrikerUserId' | 'openingNonStrikerUserId' | 'openingBowlerUserId'
>;

/** Crease after a full load: server crease first; the first innings falls back to the match openers. */
export function creaseOnLoad(
  live: InningsScorecard,
  m: MatchOpeners | null,
): Pick<LiveScoringState, 'strikerId' | 'nonStrikerId' | 'battingSlots' | 'bowlerId'> {
  const useMatchOpeners = live.sequence === 1;
  return {
    strikerId: live.currentStrikerId ?? (useMatchOpeners ? m?.openingStrikerUserId : null) ?? null,
    nonStrikerId:
      live.currentNonStrikerId ?? (useMatchOpeners ? m?.openingNonStrikerUserId : null) ?? null,
    battingSlots: {
      batsman1Id:
        (useMatchOpeners ? m?.openingStrikerUserId : null) ?? live.currentStrikerId ?? null,
      batsman2Id:
        (useMatchOpeners ? m?.openingNonStrikerUserId : null) ?? live.currentNonStrikerId ?? null,
    },
    bowlerId: live.currentBowlerId ?? (useMatchOpeners ? m?.openingBowlerUserId : null) ?? null,
  };
}

/** Same bail-out as useState: unchanged values keep the old state object. */
function patch(state: LiveScoringState, next: Partial<LiveScoringState>): LiveScoringState {
  const changed = (Object.keys(next) as (keyof LiveScoringState)[]).some(
    (key) => !Object.is(state[key], next[key]),
  );
  return changed ? { ...state, ...next } : state;
}

function setSheets(
  state: LiveScoringState,
  names: readonly ScoringSheet[],
  open: boolean,
): LiveScoringState {
  if (names.every((name) => state.sheets[name] === open)) return state;
  const sheets = { ...state.sheets };
  for (const name of names) sheets[name] = open;
  return { ...state, sheets };
}

export function scoringReducer(state: LiveScoringState, event: LiveScoringEvent): LiveScoringState {
  switch (event.type) {
    case 'LOAD_START':
      return patch(state, { loading: true, sessionBlocked: null });
    case 'LOAD_SUCCESS': {
      const live = event.card.innings.at(-1);
      return patch(state, {
        match: event.match,
        card: event.card,
        ...(live ? creaseOnLoad(live, event.match) : {}),
        error: null,
        loading: false,
      });
    }
    case 'LOAD_BLOCKED':
      return patch(state, { sessionBlocked: event.message, match: null, card: null, loading: false });
    case 'LOAD_FAILED':
      return patch(state, { error: event.message, loading: false });
    case 'SYNC_CARD': {
      const live = event.card.innings.at(-1);
      if (!live) return patch(state, { card: event.card });
      return patch(state, {
        card: event.card,
        strikerId: live.currentStrikerId,
        nonStrikerId: live.currentNonStrikerId,
        battingSlots: syncBattingSlots(live, event.match, state.battingSlots),
        bowlerId: live.currentBowlerId,
      });
    }
    case 'SET_CREASE': {
      const next: Partial<LiveScoringState> = {};
      if (event.strikerId !== undefined) next.strikerId = event.strikerId;
      if (event.nonStrikerId !== undefined) next.nonStrikerId = event.nonStrikerId;
      if (event.bowlerId !== undefined) next.bowlerId = event.bowlerId;
      return patch(state, next);
    }
    case 'CLEAR_CREASE':
      return patch(state, {
        strikerId: null,
        nonStrikerId: null,
        bowlerId: null,
        battingSlots: { batsman1Id: null, batsman2Id: null },
      });
    case 'APPLY_PICK':
      return patch(state, { battingSlots: applyBattingSlotPick(event.pick, state.battingSlots) });
    case 'SET_MATCH':
      return patch(state, { match: event.match });
    case 'SET_YOUTUBE_URL':
      return state.match
        ? patch(state, { match: { ...state.match, youtubeUrl: event.youtubeUrl } })
        : state;
    case 'SET_WORKING':
      return patch(state, { working: event.working });
    case 'SET_ERROR':
      return patch(state, { error: event.error });
    case 'SET_SAVE_STATUS':
      return patch(state, { saveStatus: event.saveStatus });
    case 'SCORER_REVOKED':
      return patch(state, { scorerRevokedReason: event.reason, scorerRevokedOpen: true });
    case 'SCORER_REVOKED_DISMISSED':
      return patch(state, { scorerRevokedOpen: false, scorerRevokedReason: undefined });
    case 'SCORING_BLOCKED':
      return patch(state, {
        scoringBlockedMessage: event.message,
        scoringBlockedOpen: true,
        error: null,
      });
    case 'SCORING_BLOCKED_DISMISSED':
      return patch(state, { scoringBlockedOpen: false });
    case 'BUMP_WICKET_EPOCH':
      return { ...state, wicketPickerEpoch: state.wicketPickerEpoch + 1 };
    case 'SET_SHEET':
      return setSheets(state, [event.sheet], event.open);
    case 'CLOSE_MORE_FLOWS':
      return setSheets(state, MORE_FLOW_SHEETS, false);
    default: {
      const exhaustive: never = event;
      return exhaustive;
    }
  }
}
