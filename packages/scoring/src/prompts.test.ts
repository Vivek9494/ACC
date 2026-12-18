import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { InningsCloseReason, InningsType } from '@acc/types';

import {
  lastTimelineBallLabel,
  lastTimelineDeliveryId,
  needIncomingBatter,
  needOpeningBatters,
  needsBowlerSelection,
  scoringPrompt,
  type ScoringPromptInput,
} from './prompts';
import { ball, innings } from './testing/fixtures';

describe('crease predicates', () => {
  test('incoming batter: one crease vacant mid-innings', () => {
    assert.equal(needIncomingBatter(innings({ legalBalls: 7, wickets: 1, currentNonStrikerId: null })), true);
    assert.equal(needIncomingBatter(innings({ legalBalls: 7 })), false);
    assert.equal(needIncomingBatter(innings({ legalBalls: 7, currentStrikerId: null, currentNonStrikerId: null })), false);
  });

  test('incoming batter: never when closed or all out', () => {
    assert.equal(needIncomingBatter(innings({ legalBalls: 7, currentStrikerId: null, closed: true })), false);
    assert.equal(needIncomingBatter(innings({ wickets: 10, currentStrikerId: null })), false);
    assert.equal(
      needIncomingBatter(innings({ inningsType: InningsType.SuperOver, wickets: 2, currentStrikerId: null })),
      false,
    );
  });

  test('retired hurt before ball 1 needs incoming, not openers', () => {
    const live = innings({ currentStrikerId: null, timeline: [ball({ code: 'RH' })] });
    assert.equal(needIncomingBatter(live), true);
    assert.equal(needOpeningBatters(live), false);
  });

  test('openers only before any play', () => {
    assert.equal(needOpeningBatters(innings({ currentStrikerId: null, currentNonStrikerId: null })), true);
    assert.equal(needOpeningBatters(innings({ legalBalls: 3, currentStrikerId: null })), false);
    assert.equal(needOpeningBatters(innings()), false);
  });

  test('bowler needed only at an over boundary without a bowler', () => {
    assert.equal(needsBowlerSelection(innings({ legalBalls: 6, currentBowlerId: null })), true);
    assert.equal(needsBowlerSelection(innings({ legalBalls: 6, currentBowlerId: null }), 'a2'), false);
    assert.equal(needsBowlerSelection(innings({ legalBalls: 5, currentBowlerId: null })), false);
    assert.equal(needsBowlerSelection(innings({ legalBalls: 0, currentBowlerId: null })), false);
    assert.equal(needsBowlerSelection(innings({ legalBalls: 6, currentBowlerId: null, closed: true })), false);
  });
});

describe('timeline helpers', () => {
  test('last delivery id skips id-less events', () => {
    const live = innings({ timeline: [ball({ deliveryId: 'd1' }), ball({ deliveryId: null, code: 'pen' })] });
    assert.equal(lastTimelineDeliveryId(live), 'd1');
    assert.equal(lastTimelineDeliveryId(innings()), null);
    assert.equal(lastTimelineDeliveryId(null), null);
  });

  test('last ball label falls back to description, then "last ball"', () => {
    assert.equal(lastTimelineBallLabel(innings({ timeline: [ball({ code: '4' })] })), '4');
    assert.equal(lastTimelineBallLabel(innings({ timeline: [ball({ code: '', description: 'FOUR' })] })), 'FOUR');
    assert.equal(lastTimelineBallLabel(innings()), 'last ball');
  });
});

describe('scoringPrompt priority (one at a time)', () => {
  const base: ScoringPromptInput = {
    rainPaused: false,
    resultLine: null,
    live: innings({ legalBalls: 6, currentBowlerId: null }),
    inningsTransitionPending: false,
    needsBowlerForNewOver: true,
  };

  test('rain beats everything', () => {
    assert.equal(scoringPrompt({ ...base, rainPaused: true, resultLine: 'Home won' }), '🌧️ Play stopped — Rain');
  });

  test('result line beats crease prompts', () => {
    assert.equal(scoringPrompt({ ...base, resultLine: 'Home won by 5 runs' }), 'Home won by 5 runs');
  });

  test('no innings → no prompt', () => {
    assert.equal(scoringPrompt({ ...base, live: null }), null);
  });

  test('openers: first innings, chase, super over', () => {
    const open = { currentStrikerId: null, currentNonStrikerId: null, currentBowlerId: null };
    assert.equal(
      scoringPrompt({ ...base, live: innings(open) }),
      'Select opening batters and bowler to start scoring',
    );
    assert.equal(
      scoringPrompt({ ...base, live: innings({ ...open, sequence: 2 }) }),
      'Select opening batters and bowler for the chase',
    );
    assert.equal(
      scoringPrompt({ ...base, live: innings({ ...open, sequence: 3, inningsType: InningsType.SuperOver }) }),
      'Super Over — select batters and bowler (2 wickets ends the innings)',
    );
  });

  test('incoming batter beats next bowler at an over boundary', () => {
    const live = innings({ legalBalls: 6, wickets: 1, currentStrikerId: null, currentBowlerId: null });
    assert.equal(scoringPrompt({ ...base, live }), 'Select incoming batter');
  });

  test('innings-end banner while the transition is pending', () => {
    const closed = { closed: true, runs: 120, wickets: 10, oversText: '18.2' };
    assert.equal(
      scoringPrompt({
        ...base,
        inningsTransitionPending: true,
        live: innings({ ...closed, closeReason: InningsCloseReason.AllOut }),
      }),
      'All out — 120/10 (18.2 ov)',
    );
    assert.equal(
      scoringPrompt({
        ...base,
        inningsTransitionPending: true,
        live: innings({ ...closed, closeReason: InningsCloseReason.TargetReached }),
      }),
      'Target reached',
    );
    assert.equal(
      scoringPrompt({
        ...base,
        inningsTransitionPending: true,
        live: innings({ ...closed, closeReason: InningsCloseReason.OversComplete }),
      }),
      'Innings complete',
    );
  });

  test('all out still shows after the transition ran', () => {
    const live = innings({ closed: true, closeReason: InningsCloseReason.AllOut, runs: 80, wickets: 10, oversText: '15.0' });
    assert.equal(scoringPrompt({ ...base, live }), 'All out — 80/10 (15.0 ov)');
  });

  test('next bowler last; nothing when the crease is ready', () => {
    assert.equal(scoringPrompt(base), 'Select next bowler');
    assert.equal(scoringPrompt({ ...base, needsBowlerForNewOver: false }), null);
  });
});
