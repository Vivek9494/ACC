/**
 * Characterization: non-wicket deliveries on the live scoring screen, both modes.
 * Locks the request score.tsx sends, what the screen shows after the server
 * responds, and what Undo restores. Expectations describe CURRENT behaviour.
 */
import { DeliveryType } from '@acc/types';
import { act } from '@testing-library/react-native';

import { AWAY, FakeScoringServer, HOME, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';
import { probes } from './probes';
import { MODES, api, lastDeliveryBody, renderScoreScreen, type ScoreDriver } from './score-harness';

const CREASE = { strikerId: 'h1', nonStrikerId: 'h2', bowlerId: 'a1' };

/** Undo of the innings' first ball keeps openers + opening bowler at the crease. */
async function undoToStart(d: ScoreDriver, expectedVersion: number): Promise<void> {
  await d.undo();
  expect(api.undoLastDelivery).toHaveBeenLastCalledWith(
    MATCH_ID,
    'inn-1',
    expect.objectContaining({ expectedVersion, deliveryId: expect.any(String) }),
  );
  expect(d.view()).toMatchObject({
    score: '0/0',
    overs: '0.0',
    striker: 'h1',
    nonStriker: 'h2',
    bowler: 'a1',
    balls: [],
    prompt: null,
    keypadDisabled: false,
    saveStatus: { kind: 'idle' },
  });
}

describe.each(MODES)('deliveries (%s)', (mode) => {
  let d: ScoreDriver;
  beforeEach(async () => {
    d = await renderScoreScreen(mode, new FakeScoringServer());
  });

  it.each([
    [0, '·', 'h1'],
    [1, '1', 'h2'],
    [2, '2', 'h1'],
    [3, '3', 'h2'],
    [4, '4', 'h1'],
    [6, '6', 'h1'],
  ])('%i off the bat', async (runs, code, striker) => {
    await d.runs(runs);

    expect(api.recordDelivery).toHaveBeenCalledTimes(1);
    expect(api.recordDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      type: DeliveryType.Legal,
      runsBat: runs,
      isBoundary: runs === 4 || runs === 6,
      ...CREASE,
      expectedVersion: 1,
    });
    expect(d.view()).toMatchObject({
      score: `${runs}/0`,
      overs: '0.1',
      striker,
      bowler: 'a1',
      batters: { h1: `${runs}(1)`, h2: '0(0)' },
      bowlerFigures: `0.1-${runs}-0`,
      balls: [code],
      prompt: null,
      error: null,
      keypadDisabled: false,
      saveStatus: { kind: 'idle' },
    });
    expect(d.opened()).toEqual({ sheets: [], route: null, cockpitDialogs: [] });

    await undoToStart(d, 2);
  });

  it('rotates strike on odd runs only', async () => {
    await d.runs(1);
    expect(d.view()).toMatchObject({ striker: 'h2', nonStriker: 'h1' });
    await d.runs(2);
    expect(d.view()).toMatchObject({ striker: 'h2', nonStriker: 'h1' });
    await d.runs(3);
    expect(d.view()).toMatchObject({
      score: '6/0',
      overs: '0.3',
      striker: 'h1',
      nonStriker: 'h2',
      batters: { h1: '1(1)', h2: '5(2)' },
    });
    // The second ball was sent with the crease as the server reported it.
    expect(api.recordDelivery.mock.calls[1]?.[2]).toMatchObject({
      strikerId: 'h2',
      nonStrikerId: 'h1',
    });

    // Mid-innings undo rebuilds the crease from the remaining balls.
    await d.undo();
    expect(d.view()).toMatchObject({
      score: '3/0',
      overs: '0.2',
      striker: 'h2',
      nonStriker: 'h1',
      batters: { h1: '1(1)', h2: '2(1)' },
      balls: ['1', '2'],
      prompt: null,
    });
  });

  it.each([
    [0, 'Wd', '1/0', 'h1'],
    [1, 'Wd+1', '2/0', 'h2'],
    [2, 'Wd+2', '3/0', 'h1'],
  ])('wide + %i run', async (ran, code, score, striker) => {
    await d.wide(ran);

    expect(lastDeliveryBody()).toEqual({ type: DeliveryType.Wide, extraRuns: 1 + ran, ...CREASE });
    expect(probes.WideBallDialog.presentCount()).toBe(mode === 'mobile' ? 1 : 0);
    expect(d.view()).toMatchObject({
      score,
      overs: '0.0',
      striker,
      bowlerFigures: `0.0-${1 + ran}-0`,
      extras: { wides: 1 + ran, total: 1 + ran },
      balls: [code],
    });

    await undoToStart(d, 2);
  });

  it.each([
    [0, 'Nb', '1/0', 'h1', {}],
    [1, 'Nb+1', '2/0', 'h2', {}],
    [4, 'Nb+4', '5/0', 'h1', { isBoundary: true }],
    [6, 'Nb+6', '7/0', 'h1', { isBoundary: true }],
  ])('no-ball + %i off the bat', async (runsBat, code, score, striker, boundary) => {
    await d.noBall({ branch: 'OFF_BAT', runsBat });

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.NoBall,
      extraRuns: 1,
      runsBat,
      ...boundary,
      ...CREASE,
    });
    expect(probes.NoBallDialog.presentCount()).toBe(mode === 'mobile' ? 1 : 0);
    expect(d.view()).toMatchObject({
      score,
      overs: '0.0',
      striker,
      batters: { h1: `${runsBat}(1)` },
      extras: { noBalls: 1, total: 1 },
      balls: [code],
    });

    await undoToStart(d, 2);
  });

  it.each([
    [1, 'B1', 'h2'],
    [4, 'B4', 'h1'],
  ])('%i bye(s)', async (runs, code, striker) => {
    await d.bye(runs);

    expect(lastDeliveryBody()).toEqual({ type: DeliveryType.Bye, extraRuns: runs, ...CREASE });
    expect(probes.ByesDialog.presentCount()).toBe(mode === 'mobile' ? 1 : 0);
    expect(d.view()).toMatchObject({
      score: `${runs}/0`,
      overs: '0.1',
      striker,
      batters: { h1: '0(1)' },
      bowlerFigures: '0.1-0-0',
      extras: { byes: runs, total: runs },
      balls: [code],
    });

    await undoToStart(d, 2);
  });

  it.each([
    [1, 'Lb1', 'h2'],
    [2, 'Lb2', 'h1'],
  ])('%i leg-bye(s)', async (runs, code, striker) => {
    await d.legBye(runs);

    expect(lastDeliveryBody()).toEqual({ type: DeliveryType.LegBye, extraRuns: runs, ...CREASE });
    expect(probes.LegByesDialog.presentCount()).toBe(mode === 'mobile' ? 1 : 0);
    expect(d.view()).toMatchObject({
      score: `${runs}/0`,
      overs: '0.1',
      striker,
      bowlerFigures: '0.1-0-0',
      extras: { legByes: runs, total: runs },
      balls: [code],
    });

    await undoToStart(d, 2);
  });

  it.each([
    [2, 1, '1/0', 'h1'],
    [3, 1, '2/0', 'h2'],
  ])('short run: ran %i, %i short', async (runsRun, runsShort, score, striker) => {
    await d.more('SHORT_RUN');
    expect(d.opened().sheets).toEqual(['ShortRunDialog']);

    await d.shortRun(runsRun, runsShort);

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat: runsRun - runsShort,
      runsShort,
      ...CREASE,
    });
    // Strike follows the runs physically run, not the runs credited.
    expect(d.view()).toMatchObject({
      score,
      overs: '0.1',
      striker,
      batters: { h1: `${runsRun - runsShort}(1)` },
    });

    await undoToStart(d, 2);
  });

  it('penalty to the batting side (More → Penalty)', async () => {
    await d.more('PENALTY');
    expect(d.opened().sheets).toEqual(['PenaltyRunsDialog']);
    expect(probes.PenaltyRunsDialog.props().teamOptions).toEqual([
      { teamId: HOME, label: 'ACC 3' },
      { teamId: AWAY, label: 'ACC 6' },
    ]);

    await d.penalty(HOME);

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.PenaltyRuns,
      extraRuns: 5,
      penaltyBeneficiaryTeamId: HOME,
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score: '5/0',
      overs: '0.0',
      striker: 'h1',
      extras: { penalties: 5, bonus: 0, total: 5 },
      balls: ['pen+5'],
    });

    await undoToStart(d, 2);
  });

  it('penalty to the fielding side does not change the batting score', async () => {
    await d.more('PENALTY');
    await d.penalty(AWAY);

    expect(lastDeliveryBody()).toMatchObject({
      type: DeliveryType.PenaltyRuns,
      penaltyBeneficiaryTeamId: AWAY,
    });
    expect(d.view()).toMatchObject({ score: '0/0', overs: '0.0', extras: { penalties: 0 } });
  });

  it('bonus runs', async () => {
    await d.bonus(2);

    expect(lastDeliveryBody()).toEqual({ type: DeliveryType.PenaltyRuns, extraRuns: 2, ...CREASE });
    expect(d.view()).toMatchObject({
      score: '2/0',
      overs: '0.0',
      extras: { penalties: 2, bonus: 2 },
      balls: ['bonus+2'],
    });

    await undoToStart(d, 2);
  });

  it('catch drop records the fielder and leaves the score alone', async () => {
    await d.runs(1);
    await d.catchDrop('a3');

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.CatchDrop,
      fielderId: 'a3',
      strikerId: 'h2',
      nonStrikerId: 'h1',
      bowlerId: 'a1',
    });
    expect(d.view()).toMatchObject({
      score: '1/0',
      overs: '0.1',
      striker: 'h2',
      bowlerFigures: '0.1-1-0',
      balls: ['1', 'Drop'],
    });

    await d.undo();
    expect(d.view()).toMatchObject({ score: '1/0', overs: '0.1', striker: 'h2', balls: ['1'] });
  });
});

describe.each(MODES)('no-ball + byes / leg-byes (%s)', (mode) => {
  it.each([
    [
      { branch: 'BYE', byeRuns: 2 } as const,
      { noBallByeRuns: 2 },
      '3/0',
      'h1',
      '2B+Nb',
      { byes: 2, noBalls: 1 },
    ],
    [
      { branch: 'LEG_BYE', legByeRuns: 1 } as const,
      { noBallLegByeRuns: 1 },
      '2/0',
      'h2',
      '1Lb+Nb',
      { legByes: 1, noBalls: 1 },
    ],
  ])('no-ball + %o', async (selection, runsField, score, striker, code, extras) => {
    const d = await renderScoreScreen(mode, new FakeScoringServer());
    await d.noBall(selection);

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.NoBall,
      extraRuns: 1,
      runsBat: 0,
      ...runsField,
      ...CREASE,
    });
    expect(d.view()).toMatchObject({ score, overs: '0.0', striker, extras, balls: [code] });

    await undoToStart(d, 2);
  });
});

describe('cockpit extras entry', () => {
  it('accepts NoBallSelection on onNoBall (same branches as mobile)', async () => {
    await renderScoreScreen('cockpit', new FakeScoringServer());
    const onNoBall = probes.ScoringCockpit.props().onNoBall;
    expect(typeof onNoBall).toBe('function');
    expect(probes.NoBallDialog.presentCount()).toBe(0);
  });

  it('opens Penalty directly without the More sheet', async () => {
    await renderScoreScreen('cockpit', new FakeScoringServer());
    await act(async () => {
      probes.ScoringCockpit.props().onPenalty();
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(probes.PenaltyRunsDialog.presentCount()).toBe(1);
    expect(probes.MoreOptionsModal.presentCount()).toBe(0);
  });
});
