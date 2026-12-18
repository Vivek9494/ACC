import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  creaseOnLoad,
  initialLiveScoringState,
  scoringReducer,
  type LiveScoringState,
} from './scoring-reducer';
import { innings, scorecard } from './testing/fixtures';

const openers = {
  openingStrikerUserId: 'o1',
  openingNonStrikerUserId: 'o2',
  openingBowlerUserId: 'ob',
};

function loaded(overrides: Partial<LiveScoringState> = {}): LiveScoringState {
  return { ...initialLiveScoringState(), loading: false, ...overrides };
}

describe('load', () => {
  test('first innings without a server crease falls back to the match openers', () => {
    const live = innings({ currentStrikerId: null, currentNonStrikerId: null, currentBowlerId: null });
    assert.deepEqual(creaseOnLoad(live, openers), {
      strikerId: 'o1',
      nonStrikerId: 'o2',
      battingSlots: { batsman1Id: 'o1', batsman2Id: 'o2' },
      bowlerId: 'ob',
    });
  });

  test('server crease wins; chase never uses the match openers', () => {
    assert.deepEqual(creaseOnLoad(innings({ sequence: 2 }), openers), {
      strikerId: 'h1',
      nonStrikerId: 'h2',
      battingSlots: { batsman1Id: 'h1', batsman2Id: 'h2' },
      bowlerId: 'a1',
    });
    const emptyChase = innings({ sequence: 2, currentStrikerId: null, currentNonStrikerId: null, currentBowlerId: null });
    assert.equal(creaseOnLoad(emptyChase, openers).strikerId, null);
    assert.equal(creaseOnLoad(emptyChase, openers).bowlerId, null);
  });

  test('success sets card + crease and clears error; start keeps the old error', () => {
    const card = scorecard([innings()]);
    let s = scoringReducer(loaded({ error: 'old' }), { type: 'LOAD_START' });
    assert.equal(s.loading, true);
    assert.equal(s.error, 'old');
    s = scoringReducer(s, { type: 'LOAD_SUCCESS', match: null, card });
    assert.equal(s.loading, false);
    assert.equal(s.error, null);
    assert.equal(s.card, card);
    assert.equal(s.strikerId, 'h1');
    assert.equal(s.bowlerId, 'a1');
  });

  test('403 blocks the session and drops match/card; other failures keep them', () => {
    const card = scorecard([innings()]);
    const blocked = scoringReducer(loaded({ card }), { type: 'LOAD_BLOCKED', message: 'Not your match' });
    assert.equal(blocked.sessionBlocked, 'Not your match');
    assert.equal(blocked.card, null);
    const failed = scoringReducer(loaded({ card }), { type: 'LOAD_FAILED', message: 'offline' });
    assert.equal(failed.error, 'offline');
    assert.equal(failed.card, card);
  });
});

describe('crease sync', () => {
  test('card sync takes the live crease and keeps batting slots stable across strike rotation', () => {
    const before = loaded({ battingSlots: { batsman1Id: 'h1', batsman2Id: 'h2' } });
    const rotated = scorecard([innings({ currentStrikerId: 'h2', currentNonStrikerId: 'h1' })], 2);
    const s = scoringReducer(before, { type: 'SYNC_CARD', card: rotated, match: null });
    assert.equal(s.strikerId, 'h2');
    assert.equal(s.nonStrikerId, 'h1');
    assert.deepEqual(s.battingSlots, { batsman1Id: 'h1', batsman2Id: 'h2' });
  });

  test('a dismissed batter leaves their slot; the incoming one fills it', () => {
    const before = loaded({ battingSlots: { batsman1Id: 'h1', batsman2Id: 'h2' } });
    const out = scoringReducer(before, {
      type: 'SYNC_CARD',
      card: scorecard([innings({ currentStrikerId: null })]),
      match: null,
    });
    assert.deepEqual(out.battingSlots, { batsman1Id: null, batsman2Id: 'h2' });
    const incoming = scoringReducer(out, {
      type: 'SYNC_CARD',
      card: scorecard([innings({ currentStrikerId: 'h3' })]),
      match: null,
    });
    assert.deepEqual(incoming.battingSlots, { batsman1Id: 'h3', batsman2Id: 'h2' });
  });

  test('card with no innings only replaces the card', () => {
    const before = loaded({ strikerId: 'h1' });
    const s = scoringReducer(before, { type: 'SYNC_CARD', card: scorecard([]), match: null });
    assert.equal(s.strikerId, 'h1');
  });

  test('clear crease empties every slot', () => {
    const s = scoringReducer(loaded({ strikerId: 'h1', bowlerId: 'a1' }), { type: 'CLEAR_CREASE' });
    assert.deepEqual(
      [s.strikerId, s.nonStrikerId, s.bowlerId, s.battingSlots],
      [null, null, null, { batsman1Id: null, batsman2Id: null }],
    );
  });
});

describe('save status, dialogs, bail-out', () => {
  test('unchanged values keep the same state object (useState bail-out)', () => {
    const s = loaded();
    assert.equal(scoringReducer(s, { type: 'SET_WORKING', working: false }), s);
    assert.equal(scoringReducer(s, { type: 'SET_SHEET', sheet: 'more', open: false }), s);
    assert.equal(scoringReducer(s, { type: 'CLOSE_MORE_FLOWS' }), s);
  });

  test('failed save status round-trips', () => {
    const failed = { kind: 'failed', label: '4', message: 'Save timed out. Tap Retry.' } as const;
    const s = scoringReducer(loaded(), { type: 'SET_SAVE_STATUS', saveStatus: failed });
    assert.deepEqual(s.saveStatus, failed);
  });

  test('closing More flows leaves the wicket and end-innings sheets alone', () => {
    let s = loaded();
    for (const sheet of ['more', 'penalty', 'shortRun', 'wicket', 'endInnings'] as const) {
      s = scoringReducer(s, { type: 'SET_SHEET', sheet, open: true });
    }
    s = scoringReducer(s, { type: 'CLOSE_MORE_FLOWS' });
    assert.equal(s.sheets.more, false);
    assert.equal(s.sheets.penalty, false);
    assert.equal(s.sheets.shortRun, false);
    assert.equal(s.sheets.wicket, true);
    assert.equal(s.sheets.endInnings, true);
  });

  test('scoring-blocked dialog replaces the inline error', () => {
    const s = scoringReducer(loaded({ error: 'x' }), { type: 'SCORING_BLOCKED', message: 'Not live' });
    assert.equal(s.scoringBlockedOpen, true);
    assert.equal(s.scoringBlockedMessage, 'Not live');
    assert.equal(s.error, null);
  });

  test('wicket epoch always bumps', () => {
    const s = loaded();
    assert.equal(scoringReducer(s, { type: 'BUMP_WICKET_EPOCH' }).wicketPickerEpoch, 1);
  });
});
