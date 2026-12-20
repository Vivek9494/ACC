/**
 * Proves the fake scoring server rejects what the real API rejects — the guards
 * added in Step 1b (distinct crease, non-striker change limits, delivery
 * validation). Uses the same engine helpers as ScoringService.
 */
import { DeliveryType, DismissalType } from '@acc/types';

import { ApiRequestError } from '@acc/api-client';
import { FakeScoringServer } from '@acc/scoring/testing/fake-scoring-server';

function expectApiError(fn: () => unknown, code: string): void {
  try {
    fn();
    throw new Error(`expected ApiRequestError ${code}`);
  } catch (err) {
    expect(err).toBeInstanceOf(ApiRequestError);
    expect((err as ApiRequestError).error.code).toBe(code);
  }
}

describe('FakeScoringServer rejects like the real API', () => {
  let server: FakeScoringServer;
  beforeEach(() => {
    server = new FakeScoringServer();
  });

  describe('setInningsParticipants', () => {
    it('DUPLICATE_CREASE_PLAYERS when both ends are the same batter', () => {
      expectApiError(
        () =>
          server.setInningsParticipants('inn-1', {
            expectedVersion: 1,
            strikerId: 'h1',
            nonStrikerId: 'h1',
          }),
        'DUPLICATE_CREASE_PLAYERS',
      );
    });

    it('DUPLICATE_CREASE_PLAYERS when the new non-striker matches the current striker', () => {
      expectApiError(
        () =>
          server.setInningsParticipants('inn-1', {
            expectedVersion: 1,
            nonStrikerId: 'h1',
          }),
        'DUPLICATE_CREASE_PLAYERS',
      );
    });

    it('NON_STRIKER_ALREADY_BATTED after the non-striker has faced a ball', () => {
      server.recordDelivery('inn-1', {
        type: DeliveryType.Legal,
        runsBat: 1,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
        expectedVersion: 1,
      });
      // After the ball, selected* are cleared; put the crease back as the UI would.
      server.setInningsParticipants('inn-1', {
        expectedVersion: 2,
        strikerId: 'h2',
        nonStrikerId: 'h1',
        bowlerId: 'a1',
      });
      // h1 now has 1 ball — cannot be swapped off the non-striker end.
      expectApiError(
        () =>
          server.setInningsParticipants('inn-1', {
            expectedVersion: 3,
            nonStrikerId: 'h3',
          }),
        'NON_STRIKER_ALREADY_BATTED',
      );
    });

    it('allows replacing a non-striker who has not faced a ball', () => {
      const card = server.setInningsParticipants('inn-1', {
        expectedVersion: 1,
        nonStrikerId: 'h3',
      });
      expect(card.innings[0]?.currentNonStrikerId).toBe('h3');
      expect(card.innings[0]?.currentStrikerId).toBe('h1');
    });
  });

  describe('recordDelivery', () => {
    it('PARTICIPANTS_REQUIRED when the crease is incomplete', () => {
      expectApiError(
        () =>
          server.recordDelivery('inn-1', {
            type: DeliveryType.Legal,
            runsBat: 0,
            strikerId: 'h1',
            nonStrikerId: null,
            bowlerId: 'a1',
            expectedVersion: 1,
          }),
        'PARTICIPANTS_REQUIRED',
      );
    });

    it('INVALID_NO_BALL_EXTRAS when off-bat and byes are both set', () => {
      expectApiError(
        () =>
          server.recordDelivery('inn-1', {
            type: DeliveryType.NoBall,
            runsBat: 1,
            extraRuns: 1,
            noBallByeRuns: 1,
            strikerId: 'h1',
            nonStrikerId: 'h2',
            bowlerId: 'a1',
            expectedVersion: 1,
          }),
        'INVALID_NO_BALL_EXTRAS',
      );
    });

    it('INVALID_SHORT_RUNS when a boundary is also marked short', () => {
      expectApiError(
        () =>
          server.recordDelivery('inn-1', {
            type: DeliveryType.Legal,
            runsBat: 4,
            isBoundary: true,
            runsShort: 1,
            strikerId: 'h1',
            nonStrikerId: 'h2',
            bowlerId: 'a1',
            expectedVersion: 1,
          }),
        'INVALID_SHORT_RUNS',
      );
    });

    it('INVALID_BONUS_RUNS for a zero penalty adjustment', () => {
      expectApiError(
        () =>
          server.recordDelivery('inn-1', {
            type: DeliveryType.PenaltyRuns,
            extraRuns: 0,
            expectedVersion: 1,
          }),
        'INVALID_BONUS_RUNS',
      );
    });

    it('FREE_HIT_WICKET_NOT_ALLOWED for a bowled dismissal on a free hit', () => {
      server.recordDelivery('inn-1', {
        type: DeliveryType.NoBall,
        runsBat: 0,
        extraRuns: 1,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
        expectedVersion: 1,
      });
      expectApiError(
        () =>
          server.recordDelivery('inn-1', {
            type: DeliveryType.Legal,
            runsBat: 0,
            strikerId: 'h1',
            nonStrikerId: 'h2',
            bowlerId: 'a1',
            dismissal: { type: DismissalType.Bowled, dismissedId: 'h1', fielderId: null },
            expectedVersion: 2,
          }),
        'FREE_HIT_WICKET_NOT_ALLOWED',
      );
    });

    it('allows run out on a free hit', () => {
      server.recordDelivery('inn-1', {
        type: DeliveryType.NoBall,
        runsBat: 0,
        extraRuns: 1,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
        expectedVersion: 1,
      });
      const card = server.recordDelivery('inn-1', {
        type: DeliveryType.Legal,
        runsBat: 0,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
        dismissal: {
          type: DismissalType.RunOut,
          dismissedId: 'h1',
          fielderId: 'a4',
          fielder2Id: null,
          batsmenCrossed: false,
        },
        expectedVersion: 2,
      });
      expect(card.innings[0]?.wickets).toBe(1);
    });
  });

  describe('Law 17.8 (previous over bowler)', () => {
    const ball = (bowlerId: string) =>
      server.recordDelivery('inn-1', {
        type: DeliveryType.Legal,
        runsBat: 0,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId,
        expectedVersion: server.version,
      });

    it('rejects the previous over bowler as a mid-over replacement', () => {
      for (let i = 0; i < 6; i += 1) ball('a1');
      for (let i = 0; i < 2; i += 1) ball('a2');
      expectApiError(
        () =>
          server.setInningsParticipants('inn-1', {
            expectedVersion: server.version,
            bowlerId: 'a1',
          }),
        'CONSECUTIVE_OVER',
      );
      expectApiError(() => ball('a1'), 'CONSECUTIVE_OVER');
    });

    it('rejects both bowlers of a split over for the next over', () => {
      for (let i = 0; i < 3; i += 1) ball('a1');
      for (let i = 0; i < 3; i += 1) ball('a2');
      expectApiError(() => ball('a1'), 'CONSECUTIVE_OVER');
      expectApiError(() => ball('a2'), 'CONSECUTIVE_OVER');
      expect(() => ball('a3')).not.toThrow();
    });
  });
});
