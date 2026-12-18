import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { BatsmanPickerRole, DeliveryType } from '@acc/types';

import { ball, innings } from './testing/fixtures';
import {
  deliverySaveMeta,
  participantsBodyFromPick,
  undoConflictRetry,
  withLiveCrease,
  type PendingDeliveryWrite,
} from './writes';

describe('deliverySaveMeta', () => {
  const four = { type: DeliveryType.Legal, runsBat: 4 };

  test('6th legal ball completes the over; extras and earlier balls do not', () => {
    assert.equal(deliverySaveMeta(four, 5, 'a1').completesOver, true);
    assert.equal(deliverySaveMeta(four, 4, 'a1').completesOver, false);
    assert.equal(deliverySaveMeta({ type: DeliveryType.Wide, extraRuns: 1 }, 5, 'a1').completesOver, false);
    assert.equal(deliverySaveMeta({ type: DeliveryType.Bye, extraRuns: 1 }, 11, 'a1').completesOver, true);
  });

  test('penalty never prompts the bowler', () => {
    const meta = deliverySaveMeta({ type: DeliveryType.PenaltyRuns, extraRuns: 5 }, 5, 'a1');
    assert.equal(meta.completesOver, false);
    assert.deepEqual(meta.opts, { promptBowlers: false });
  });

  test('over-end UI holds the bowler prompt only on the over-completing ball', () => {
    assert.deepEqual(deliverySaveMeta(four, 5, 'a1', {}, true).opts, { promptBowlers: false });
    assert.deepEqual(deliverySaveMeta(four, 5, 'a1', {}, false).opts, {});
    assert.deepEqual(deliverySaveMeta(four, 2, 'a1', {}, true).opts, {});
  });

  test('base opts win over the hold', () => {
    assert.deepEqual(deliverySaveMeta(four, 5, 'a1', { promptBowlers: true }, true).opts, { promptBowlers: true });
  });
});

describe('retry helpers', () => {
  const write: PendingDeliveryWrite = {
    kind: 'delivery',
    label: '1',
    body: { type: DeliveryType.Legal, runsBat: 1 },
    strikerId: 'stale-s',
    nonStrikerId: 'stale-n',
    bowlerId: 'stale-b',
    opts: {},
  };

  test('delivery Retry rebuilds the crease from the refreshed live innings', () => {
    const fresh = withLiveCrease(write, innings({ currentStrikerId: 'h2', currentNonStrikerId: 'h1', currentBowlerId: 'a2' }));
    assert.deepEqual([fresh.strikerId, fresh.nonStrikerId, fresh.bowlerId], ['h2', 'h1', 'a2']);
    assert.equal(fresh.body, write.body);
  });

  test('vacant live slots keep the tapped crease', () => {
    const fresh = withLiveCrease(write, innings({ currentStrikerId: null, currentBowlerId: null }));
    assert.deepEqual([fresh.strikerId, fresh.nonStrikerId, fresh.bowlerId], ['stale-s', 'h2', 'stale-b']);
    assert.deepEqual(withLiveCrease(write, null), write);
  });

  test('undo conflict retargets the new last ball and asks again', () => {
    const live = innings({ timeline: [ball({ deliveryId: 'd1' }), ball({ deliveryId: 'd2', code: '6' })] });
    assert.deepEqual(undoConflictRetry(live), {
      write: { kind: 'undo', label: 'Undo', deliveryId: 'd2' },
      saveStatus: { kind: 'failed', label: 'Undo', message: 'The last ball has changed — undo 6?' },
    });
  });
});

describe('participantsBodyFromPick', () => {
  test('maps picks to the participants write', () => {
    assert.deepEqual(participantsBodyFromPick({ kind: 'bowler', userId: 'a2' }, 3), { expectedVersion: 3, bowlerId: 'a2' });
    assert.deepEqual(
      participantsBodyFromPick({ kind: 'batsman', role: BatsmanPickerRole.NonStriker, userId: 'h4' }, 3),
      { expectedVersion: 3, nonStrikerId: 'h4' },
    );
    assert.deepEqual(
      participantsBodyFromPick(
        { kind: 'batsman', role: BatsmanPickerRole.Incoming, userId: 'h5', incomingSlot: 'striker' },
        3,
      ),
      { expectedVersion: 3, strikerId: 'h5' },
    );
  });
});
