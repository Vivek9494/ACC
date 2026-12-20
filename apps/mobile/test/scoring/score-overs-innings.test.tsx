/**
 * Characterization: end of over, last-ball wicket, all out and target reached.
 * Cockpit end-of-over matches mobile: save the 6th ball first, then pick the bowler
 * (cockpit keeps its End Over / Next Bowler dialogs; see MAP.md Step 1c).
 */
import { DeliveryType, DismissalType, PREVIOUS_OVER_BOWLER_MESSAGE } from '@acc/types';
import { act } from '@testing-library/react-native';

import { WicketFlowType } from '../../src/components/scoring/WicketDismissalSheet';
import { ApiRequestError } from '@acc/api-client';
import { router } from '../mocks/expo-router';
import { FakeScoringServer, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';
import { probes } from './probes';
import {
  MODES,
  api,
  lastDeliveryBody,
  renderScoreScreen,
  wicket,
  type ScoreDriver,
} from './score-harness';

/** One prompt at a time — mid-innings over-end is only "Select next bowler". */
const MOBILE_BOWLER_PROMPT = 'Select next bowler';

async function fiveDots(d: ScoreDriver): Promise<void> {
  for (let i = 0; i < 5; i += 1) await d.runs(0);
}

describe('end of over — mobile', () => {
  let d: ScoreDriver;
  beforeEach(async () => {
    d = await renderScoreScreen('mobile', new FakeScoringServer());
    await fiveDots(d);
  });

  it('saves the 6th ball at once, then sends the scorer to the bowler picker', async () => {
    await d.runs(1);

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(api.recordDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      type: DeliveryType.Legal,
      runsBat: 1,
      isBoundary: false,
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
      expectedVersion: 6,
    });
    // 1 run rotates strike, the over change rotates it back.
    expect(d.view()).toMatchObject({
      score: '1/0',
      overs: '1.0',
      striker: 'h1',
      nonStriker: 'h2',
      bowler: null,
      prompt: MOBILE_BOWLER_PROMPT,
      keypadDisabled: true,
    });
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: '/matches/[matchId]/select-bowler',
      params: { matchId: MATCH_ID, inningsId: 'inn-1', selectedBowlerId: 'a1' },
    });

    await d.chooseNextBowler('a3');

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 7,
      bowlerId: 'a3',
    });
    expect(d.view()).toMatchObject({ bowler: 'a3', prompt: null, keypadDisabled: false });
  });

  it('rejects the previous over’s bowler and leaves the over without a bowler', async () => {
    await d.runs(0);
    await d.chooseNextBowler('a1');

    expect(d.view()).toMatchObject({
      bowler: null,
      error: PREVIOUS_OVER_BOWLER_MESSAGE,
      prompt: MOBILE_BOWLER_PROMPT,
    });
  });

  it('undo of the 6th ball brings the bowler back', async () => {
    await d.runs(0);
    await d.undo();
    expect(d.view()).toMatchObject({
      overs: '0.5',
      bowler: 'a1',
      prompt: null,
      keypadDisabled: false,
    });
  });

  it('undo after the new bowler’s first ball keeps the new bowler', async () => {
    await d.runs(0);
    await d.chooseNextBowler('a3');
    await d.runs(1);
    await d.undo();
    expect(d.view()).toMatchObject({ overs: '1.0', bowler: 'a3', keypadDisabled: false });
  });
});

describe('end of over — cockpit', () => {
  let d: ScoreDriver;
  beforeEach(async () => {
    d = await renderScoreScreen('cockpit', new FakeScoringServer());
    await fiveDots(d);
  });

  it('saves the 6th ball first, then the bowler (End Over → Next Bowler)', async () => {
    await d.runs(1);

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(api.recordDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      type: DeliveryType.Legal,
      runsBat: 1,
      isBoundary: false,
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
      expectedVersion: 6,
    });
    expect(api.setInningsParticipants).not.toHaveBeenCalled();
    expect(d.opened().cockpitDialogs).toEqual(['EndOverConfirm']);
    expect(d.view()).toMatchObject({
      score: '1/0',
      overs: '1.0',
      bowler: null,
      keypadDisabled: true,
      balls: ['·', '·', '·', '·', '·', '1'],
    });

    await d.endOverYes();

    expect(d.opened().cockpitDialogs).toEqual(['ConfirmNextBowler']);
    expect(probes.ConfirmNextBowlerDialog.props()).toMatchObject({
      upcomingOver: 2,
      previousOverBowlerId: 'a1',
    });
    expect(api.recordDelivery).toHaveBeenCalledTimes(6);

    await d.chooseNextBowler('a3');

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 7,
      bowlerId: 'a3',
    });
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(d.view()).toMatchObject({
      score: '1/0',
      overs: '1.0',
      striker: 'h1',
      nonStriker: 'h2',
      bowler: 'a3',
      prompt: null,
      keypadDisabled: false,
    });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('a bowler-save failure leaves the ball saved and the prompt open', async () => {
    await d.runs(0);
    await d.endOverYes();
    api.setInningsParticipants.mockRejectedValueOnce(
      new ApiRequestError(500, { code: 'INTERNAL', message: 'bowler write failed' }),
    );

    await d.chooseNextBowler('a3');

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(d.opened().cockpitDialogs).toEqual(['ConfirmNextBowler']);
    expect(d.view()).toMatchObject({
      overs: '1.0',
      bowler: null,
      error: 'bowler write failed',
    });
  });

  it('“No” on End Over keeps the saved ball and closes the dialog', async () => {
    await d.runs(4);
    await d.endOverNo();

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(d.view()).toMatchObject({
      score: '4/0',
      overs: '1.0',
      bowler: null,
      keypadDisabled: true,
    });
  });

  it('cancelling the bowler step keeps the saved ball', async () => {
    await d.runs(2);
    await d.endOverYes();
    await d.cancelNextBowler();

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(api.setInningsParticipants).not.toHaveBeenCalled();
    expect(d.view()).toMatchObject({ overs: '1.0', bowler: null, keypadDisabled: true });
    expect(d.opened().cockpitDialogs).toEqual([]);
  });

  it('a wide at 0.5 is saved immediately (not a legal ball)', async () => {
    await d.wide(0);
    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(d.view()).toMatchObject({ overs: '0.5', score: '1/0' });
  });

  it('a bye on the 6th ball saves immediately, then opens End Over', async () => {
    await d.bye(1);
    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(d.opened().cockpitDialogs).toEqual(['EndOverConfirm']);
    expect(d.view()).toMatchObject({ overs: '1.0', score: '1/0' });
  });

  it('undo after the new bowler’s first ball keeps the new bowler', async () => {
    await d.runs(0);
    await d.endOverYes();
    await d.chooseNextBowler('a3');
    await d.runs(1);
    await d.undo();
    expect(d.view()).toMatchObject({ overs: '1.0', bowler: 'a3', keypadDisabled: false });
  });

  it('R4: after “No”, the bowler field reopens End Over → Next Bowler, never the mobile route', async () => {
    await d.runs(0);
    await d.endOverNo();

    await d.pickBowler();
    expect(d.opened()).toMatchObject({ cockpitDialogs: ['EndOverConfirm'], route: null });

    await d.endOverYes();
    expect(d.opened().cockpitDialogs).toEqual(['ConfirmNextBowler']);
    expect(probes.ConfirmNextBowlerDialog.props()).toMatchObject({ previousOverBowlerId: 'a1' });
    await d.chooseNextBowler('a3');
    expect(d.view()).toMatchObject({ bowler: 'a3', keypadDisabled: false });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('R4: off an over boundary the bowler field opens Next Bowler (current bowler disabled) and swaps mid-over', async () => {
    await d.pickBowler();

    expect(d.opened()).toMatchObject({ cockpitDialogs: ['ConfirmNextBowler'], route: null });
    expect(probes.ConfirmNextBowlerDialog.props()).toMatchObject({
      upcomingOver: 1,
      previousOverBowlerId: 'a1',
      disabledReason: 'Current bowler',
    });

    await d.chooseNextBowler('a3');

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 6,
      bowlerId: 'a3',
    });
    expect(d.view()).toMatchObject({ overs: '0.5', bowler: 'a3', keypadDisabled: false });
    expect(d.opened().cockpitDialogs).toEqual([]);
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('opening bowler — cockpit', () => {
  it('R4: over 1 with no bowler opens Next Bowler, never the mobile route', async () => {
    const server = new FakeScoringServer();
    const d = await renderScoreScreen('cockpit', server);
    await d.pickBowler();
    expect(d.opened()).toMatchObject({ cockpitDialogs: ['ConfirmNextBowler'], route: null });
    expect(probes.ConfirmNextBowlerDialog.props()).toMatchObject({ upcomingOver: 1 });
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('last-ball wicket → next batter → new bowler', () => {
  it('mobile: wicket saved, batter asked first, then the bowler picker', async () => {
    const d = await renderScoreScreen('mobile', new FakeScoringServer());
    await fiveDots(d);

    const outcome = await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }));

    expect(outcome).toBe('need-incoming');
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '1.0',
      striker: 'h2',
      nonStriker: null,
      bowler: null,
      prompt: 'Select incoming batter',
    });
    // The bowler prompt waits while a batter is missing.
    expect(d.opened().route).toBeNull();

    await d.incoming('h3');

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 7,
      nonStrikerId: 'h3',
    });
    expect(d.view()).toMatchObject({
      striker: 'h2',
      nonStriker: 'h3',
      prompt: MOBILE_BOWLER_PROMPT,
    });
    expect(d.opened().route).toBe('/matches/[matchId]/select-bowler');

    await d.chooseNextBowler('a3');
    expect(d.view()).toMatchObject({ bowler: 'a3', prompt: null, keypadDisabled: false });
  });

  it('cockpit: wicket on the 6th ball saves once, then batter, then Next Bowler', async () => {
    const d = await renderScoreScreen('cockpit', new FakeScoringServer());
    await fiveDots(d);

    const outcome = await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }));

    expect(outcome).toBe('need-incoming');
    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat: 0,
      dismissal: { type: DismissalType.Bowled, dismissedId: 'h1', fielderId: null },
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
    });
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '1.0',
      striker: 'h2',
      nonStriker: null,
      bowler: null,
      prompt: 'Select incoming batter',
      keypadDisabled: true,
    });
    // End Over waits until the crease is filled (same as mobile bowler-prompt deferral).
    expect(d.opened().cockpitDialogs).toEqual([]);

    await d.incoming('h3');

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 7,
      nonStrikerId: 'h3',
    });
    // Same flow as every over end: End Over confirm → Next Bowler.
    expect(d.opened().cockpitDialogs).toEqual(['EndOverConfirm']);
    await d.endOverYes();
    expect(d.opened().cockpitDialogs).toEqual(['ConfirmNextBowler']);

    await d.chooseNextBowler('a3');

    expect(api.recordDelivery).toHaveBeenCalledTimes(6);
    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 8,
      bowlerId: 'a3',
    });
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '1.0',
      striker: 'h2',
      nonStriker: 'h3',
      bowler: 'a3',
      prompt: null,
      keypadDisabled: false,
    });
    expect(d.opened().cockpitDialogs).toEqual([]);
  });
});

/** Nine bowled wickets recorded by "another device" so the 10th can be scored on screen. */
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

describe.each(MODES)('innings end (%s)', (mode) => {
  it('all out → End Innings prompt → chase opens', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    const d = await renderScoreScreen(mode, server);
    expect(d.view()).toMatchObject({ score: '0/9', overs: '1.3' });
    const striker = d.view().striker!;

    const outcome = await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: striker }));

    expect(outcome).toBe('done');
    expect(d.view()).toMatchObject({
      score: '0/10',
      closed: true,
      prompt: 'All out — 0/10 (1.4 ov)',
      keypadDisabled: true,
    });
    expect(d.opened().sheets).toContain('EndInningsConfirmDialog');

    await d.confirmEndInnings();

    expect(api.endInnings).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: server.version - 1,
    });
    expect(router.replace).not.toHaveBeenCalled();
    expect(d.view()).toMatchObject({
      inningsSequence: 2,
      score: '0/0',
      overs: '0.0',
      striker: null,
      nonStriker: null,
      bowler: null,
      prompt: 'Select opening batters and bowler for the chase',
      keypadDisabled: true,
    });
  });

  it('a cancelled mid-innings End Innings never silences the all-out card; it shows the chase', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    const d = await renderScoreScreen(mode, server);
    await d.more('END_INNINGS');
    expect(d.opened().sheets).toContain('EndInningsConfirmDialog');
    expect(probes.EndInningsConfirmDialog.props().summary).toBeNull();
    await act(async () => probes.EndInningsConfirmDialog.props().onCancel());

    await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: d.view().striker! }));

    expect(d.opened().sheets).toContain('EndInningsConfirmDialog');
    expect(probes.EndInningsConfirmDialog.props().summary).toEqual({
      title: 'All out — 0/10 (1.4 ov)',
      chaseLine: expect.stringMatching(/ need 1 run from \d+ balls$/),
      actionLabel: 'Start 2nd innings',
    });
  });

  it('after dismissing the all-out card, the batter picker reopens it instead', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    const d = await renderScoreScreen(mode, server);
    await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: d.view().striker! }));
    await act(async () => probes.EndInningsConfirmDialog.props().onCancel());

    await d.openIncomingBatterPrompt();

    expect(d.opened().sheets).toEqual(['EndInningsConfirmDialog']);
    expect(d.opened().cockpitDialogs).toEqual([]);
  });

  it('target reached → End Innings prompt → match completes and leaves for the scorecard', async () => {
    const server = new FakeScoringServer();
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 4,
      isBoundary: true,
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
    });
    server.externalEndInnings();
    server.externalParticipants({ strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'h1' });
    const d = await renderScoreScreen(mode, server);
    expect(d.view()).toMatchObject({
      inningsSequence: 2,
      score: '0/0',
      striker: 'a1',
      bowler: 'h1',
    });

    await d.runs(6);

    expect(d.view()).toMatchObject({ score: '6/0', overs: '0.1', closed: true });
    expect(d.opened().sheets).toContain('EndInningsConfirmDialog');
    const resultLine =
      mode === 'cockpit'
        ? probes.ScoringCockpit.props().resultLine
        : probes.LiveScoringHeader.props().resultLine;
    expect(resultLine).toBe('ACC 6 won by 10 wickets');
    if (mode === 'cockpit') expect(d.view().prompt).toBe('ACC 6 won by 10 wickets');

    await d.confirmEndInnings();

    expect(api.endInnings).toHaveBeenLastCalledWith(MATCH_ID, 'inn-2', { expectedVersion: 5 });
    expect(router.replace).toHaveBeenLastCalledWith(`/matches/${MATCH_ID}/scorecard`);
  });
});
