/**
 * Characterization: failed saves on the live scoring screen, both modes —
 * version conflicts (another device scored), timeouts, match-not-live,
 * scorer revocation, and Retry sharing the same post-save prompts as a first save.
 */
import { DeliveryType, DismissalType } from '@acc/types';
import { act } from '@testing-library/react-native';

import { ApiRequestError as ClientApiRequestError } from '@acc/api-client';
import { router } from '../mocks/expo-router';
import { emitScorerRevoked } from '@acc/scoring/testing/live-socket-mock';
import { WicketFlowType } from '../../src/components/scoring/WicketDismissalSheet';
import { FakeScoringServer, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';
import { probes, sheetLog } from './probes';
import { MODES, api, renderScoreScreen, wicket, type ScoreDriver } from './score-harness';

const CONFLICT_MESSAGE = 'The scorecard changed on another device. Showing the latest score.';
const TIMEOUT = new Error('Request timed out after 15000ms');

function conflict(): ClientApiRequestError {
  return new ClientApiRequestError(409, { code: 'VERSION_CONFLICT', message: CONFLICT_MESSAGE });
}

/** Nine bowled wickets so the next is all-out. */
function seedNineWickets(server: FakeScoringServer): void {
  for (let i = 0; i < 9; i += 1) {
    const live = server.getScorecard().innings.at(-1)!;
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 0,
      strikerId: live.currentStrikerId,
      nonStrikerId: live.currentNonStrikerId,
      bowlerId: live.currentBowlerId,
      dismissal: { type: DismissalType.Bowled, dismissedId: live.currentStrikerId! },
    });
    const after = server.getScorecard().innings.at(-1)!;
    server.externalParticipants(
      after.currentStrikerId ? { nonStrikerId: `h${i + 3}` } : { strikerId: `h${i + 3}` },
    );
    if (!after.currentBowlerId) server.externalParticipants({ bowlerId: 'a3' });
  }
}

describe.each(MODES)('save failures (%s)', (mode) => {
  let server: FakeScoringServer;
  let d: ScoreDriver;
  beforeEach(async () => {
    server = new FakeScoringServer();
    d = await renderScoreScreen(mode, server);
  });

  describe('delivery version conflict', () => {
    beforeEach(async () => {
      // Another device scores a single (h1 → strike moves to h2) before our tap lands.
      server.externalDelivery({
        type: DeliveryType.Legal,
        runsBat: 1,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
      });
      await d.runs(4);
    });

    it('refetches the latest score and holds the failed ball for Retry', async () => {
      expect(api.recordDelivery).toHaveBeenLastCalledWith(
        MATCH_ID,
        'inn-1',
        expect.objectContaining({ expectedVersion: 1 }),
      );
      expect(api.getScorecard).toHaveBeenCalledTimes(2);
      expect(d.view()).toMatchObject({
        score: '1/0',
        overs: '0.1',
        striker: 'h2',
        nonStriker: 'h1',
        balls: ['1'],
        saveStatus: { kind: 'failed', label: '4', message: CONFLICT_MESSAGE },
        keypadDisabled: false,
      });
    });

    it('Retry rebuilds from the refreshed crease (h2 on strike after the other device’s 1)', async () => {
      await d.retrySave();

      expect(api.recordDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
        type: DeliveryType.Legal,
        runsBat: 4,
        isBoundary: true,
        strikerId: 'h2',
        nonStrikerId: 'h1',
        bowlerId: 'a1',
        expectedVersion: 2,
      });
      expect(d.view()).toMatchObject({
        score: '5/0',
        overs: '0.2',
        batters: { h1: '1(1)', h2: '4(1)' },
        saveStatus: { kind: 'idle' },
      });
      expect(server.liveInnings.events.at(-1)).toMatchObject({
        strikerId: 'h2',
        nonStrikerId: 'h1',
        runsBat: 4,
      });
    });

    it('Discard drops the failed ball and keeps the refetched score', async () => {
      await d.discardSave();

      expect(api.recordDelivery).toHaveBeenCalledTimes(1);
      expect(d.view()).toMatchObject({
        score: '1/0',
        overs: '0.1',
        striker: 'h2',
        saveStatus: { kind: 'idle' },
      });
    });
  });

  it('timeout: no refetch, Retry saves the same ball', async () => {
    server.failNext('recordDelivery', new Error('Request timed out after 15000ms'));
    await d.runs(2);

    expect(api.getScorecard).toHaveBeenCalledTimes(1);
    expect(d.view()).toMatchObject({
      score: '0/0',
      saveStatus: { kind: 'failed', label: '2', message: 'Save timed out. Tap Retry.' },
    });

    await d.retrySave();

    expect(api.recordDelivery).toHaveBeenCalledTimes(2);
    expect(api.recordDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({ runsBat: 2, expectedVersion: 1 }),
    );
    expect(d.view()).toMatchObject({ score: '2/0', overs: '0.1', saveStatus: { kind: 'idle' } });
  });

  it('undo conflict: Retry asks about the new last ball and undoes only that one', async () => {
    await d.runs(1);
    await d.runs(2);
    const ourLastId = server.liveInnings.events.at(-1)!.deliveryId;
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 0,
      strikerId: 'h2',
      nonStrikerId: 'h1',
      bowlerId: 'a1',
    });
    const theirBallId = server.liveInnings.events.at(-1)!.deliveryId;

    await d.undo();

    expect(api.undoLastDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({ deliveryId: ourLastId, expectedVersion: 3 }),
    );
    expect(d.view()).toMatchObject({
      score: '3/0',
      overs: '0.3',
      balls: ['1', '2', '·'],
      saveStatus: {
        kind: 'failed',
        label: 'Undo',
        message: 'The last ball has changed — undo ·?',
      },
    });
    // Targeted undo left their ball on the card.
    expect(server.liveInnings.events.map((e) => e.deliveryId)).toContain(theirBallId);

    await d.retrySave();

    expect(api.undoLastDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({ deliveryId: theirBallId, expectedVersion: 4 }),
    );
    expect(d.view()).toMatchObject({
      score: '3/0',
      overs: '0.2',
      balls: ['1', '2'],
      saveStatus: { kind: 'idle' },
    });
  });

  it('match not live: blocked dialog, nothing held for Retry', async () => {
    server.failNext(
      'recordDelivery',
      new ClientApiRequestError(400, {
        code: 'MATCH_NOT_LIVE',
        message: 'The match is not live; scoring is not allowed in its current state',
      }),
    );
    await d.runs(1);

    expect(probes.ScoringNotAllowedDialog.props()).toMatchObject({
      visible: true,
      message: 'The match is not live; scoring is not allowed in its current state',
    });
    expect(d.view()).toMatchObject({ score: '0/0', saveStatus: { kind: 'idle' }, error: null });
  });

  it('incoming-batter conflict: empty crease + prompt (no optimistic batter)', async () => {
    await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }));
    server.failNext('setInningsParticipants', conflict());

    await expect(d.incoming('h3')).rejects.toThrow(CONFLICT_MESSAGE);

    expect(api.getScorecard).toHaveBeenCalled();
    expect(server.liveInnings.selectedStrikerId).toBeNull();
    expect(d.view()).toMatchObject({
      score: '0/1',
      striker: null,
      nonStriker: 'h2',
      keypadDisabled: true,
      prompt: 'Select incoming batter',
    });
  });

  it('scorer revoked mid-match shows the revoked dialog; dismiss leaves for role home', async () => {
    await act(async () => emitScorerRevoked());
    expect(probes.ScorerRevokedDialog.props().visible).toBe(true);

    await act(async () => probes.ScorerRevokedDialog.props().onDismiss());
    expect(router.replace).toHaveBeenCalledTimes(1);
  });
});

describe.each(MODES)('Retry runs the same post-save path (%s)', (mode) => {
  it('6th ball fails → Retry succeeds → End Over / next bowler opens', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen(mode, server);
    for (let i = 0; i < 5; i += 1) await d.runs(0);
    server.failNext('recordDelivery', TIMEOUT);

    await d.runs(4);

    expect(d.view()).toMatchObject({
      overs: '0.5',
      saveStatus: { kind: 'failed', label: '4', message: 'Save timed out. Tap Retry.' },
    });
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(d.opened().route).toBeNull();

    await d.retrySave();

    expect(d.view()).toMatchObject({ score: '4/0', overs: '1.0', saveStatus: { kind: 'idle' } });
    if (mode === 'cockpit') {
      expect(d.opened().cockpitDialogs).toEqual(['EndOverConfirm']);
    } else {
      expect(d.opened().route).toBe('/matches/[matchId]/select-bowler');
    }
  });

  it('wicket ball fails → Retry → incoming-batter prompt opens', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen(mode, server);
    server.failNext('recordDelivery', TIMEOUT);

    await expect(d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }))).rejects.toThrow(
      'Could not record wicket.',
    );
    expect(d.view()).toMatchObject({
      score: '0/0',
      saveStatus: { kind: 'failed', label: 'W', message: 'Save timed out. Tap Retry.' },
    });

    await d.retrySave();

    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '0.1',
      saveStatus: { kind: 'idle' },
      keypadDisabled: true,
      prompt: 'Select incoming batter',
    });
    // Crease still needs the next batter (same as a first-time wicket save).
    expect(d.view().striker === null || d.view().nonStriker === null).toBe(true);
  });

  it('after Retry, crease prompt opens wicket Next batter (not Select Batsman); pick re-enables keypad', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen(mode, server);
    server.failNext('recordDelivery', TIMEOUT);

    await expect(d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }))).rejects.toThrow(
      'Could not record wicket.',
    );
    await d.retrySave();
    expect(d.view().keypadDisabled).toBe(true);
    // Retry advances the still-open sheet to Next batter (same as a first-try save).
    expect(sheetLog).toContain('presentIncoming:WicketDismissalSheet');

    router.push.mockClear();
    await d.openIncomingBatterPrompt();

    expect(d.opened().cockpitDialogs).not.toContain('SelectBatsman');
    expect(d.opened().route).toBeNull();
    expect(router.push).not.toHaveBeenCalled();

    await d.incoming('h3');

    // Bowled removes the striker; incoming fills striker, survivor stays non-striker.
    expect(d.view()).toMatchObject({
      striker: 'h3',
      nonStriker: 'h2',
      keypadDisabled: false,
      saveStatus: { kind: 'idle' },
    });
  });

  it('failed wicket → Retry succeeds → Confirm Wicket does not record a second wicket', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen(mode, server);
    const dismissal = wicket(WicketFlowType.Bowled, { dismissedId: 'h1' });
    server.failNext('recordDelivery', TIMEOUT);

    await expect(d.wicket(dismissal)).rejects.toThrow('Could not record wicket.');
    await d.retrySave();

    expect(d.view()).toMatchObject({ score: '0/1', overs: '0.1', keypadDisabled: true });
    expect(probes.WicketDismissalSheet.props().wicketAlreadySaved).toBe(true);
    const callsAfterRetry = api.recordDelivery.mock.calls.length;

    // Details Confirm is disabled; invoking onConfirmWicket (stale Details tap) must not write again.
    let outcome: string | null = null;
    await act(async () => {
      outcome = await probes.WicketDismissalSheet.props().onConfirmWicket(dismissal);
    });

    expect(outcome).toBe('need-incoming');
    expect(api.recordDelivery).toHaveBeenCalledTimes(callsAfterRetry);
    expect(d.view()).toMatchObject({ score: '0/1', overs: '0.1' });
    expect(server.getScorecard().innings.at(-1)?.wickets).toBe(1);
  });

  it('innings-ending ball fails → Retry → innings-end confirm opens', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    const d = await renderScoreScreen(mode, server);
    const striker = d.view().striker!;
    server.failNext('recordDelivery', TIMEOUT);

    await expect(d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: striker }))).rejects.toThrow(
      'Could not record wicket.',
    );

    await d.retrySave();

    expect(d.view()).toMatchObject({ score: '0/10', closed: true, saveStatus: { kind: 'idle' } });
    expect(d.opened().sheets).toContain('EndInningsConfirmDialog');
  });
});

describe('cockpit over-end save conflict', () => {
  it('leaves the failed 6th ball for Retry or Discard (nothing silently dropped)', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen('cockpit', server);
    for (let i = 0; i < 5; i += 1) await d.runs(0);
    server.failNext('recordDelivery', conflict());

    await d.runs(4);

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(d.view()).toMatchObject({
      score: '0/0',
      overs: '0.5',
      bowler: 'a1',
      saveStatus: { kind: 'failed', label: '4', message: CONFLICT_MESSAGE },
    });

    await d.discardSave();
    expect(d.view()).toMatchObject({ overs: '0.5', saveStatus: { kind: 'idle' } });
    expect(api.recordDelivery).toHaveBeenCalledTimes(6);

    server.failNext('recordDelivery', conflict());
    await d.runs(4);
    await d.retrySave();

    expect(api.recordDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({
        type: DeliveryType.Legal,
        runsBat: 4,
        isBoundary: true,
        expectedVersion: 6,
      }),
    );
    expect(d.view()).toMatchObject({
      score: '4/0',
      overs: '1.0',
      saveStatus: { kind: 'idle' },
    });
    expect(d.opened().cockpitDialogs).toEqual(['EndOverConfirm']);
  });
});
