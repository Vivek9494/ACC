/**
 * Characterization: wickets on the live scoring screen, both modes. The wicket
 * sheet is a probe; results are built the same way WicketDismissalSheet builds
 * them (see `wicket()` in the harness). Expectations describe CURRENT behaviour.
 */
import { DeliveryType, DismissalType } from '@acc/types';

import { WicketFlowType } from '../../src/components/scoring/WicketDismissalSheet';
import {
  FakeScoringServer,
  MATCH_ID,
  WICKET_KEEPER,
} from '@acc/scoring/testing/fake-scoring-server';
import {
  MODES,
  api,
  lastDeliveryBody,
  renderScoreScreen,
  wicket,
  type Mode,
  type ScoreDriver,
} from './score-harness';

const CREASE = { strikerId: 'h1', nonStrikerId: 'h2', bowlerId: 'a1' };

/** After a mid-innings wicket both modes show only the incoming-batter prompt. */
function promptAfterWicket(_mode: Mode): string {
  return 'Select incoming batter';
}

describe.each(MODES)('wickets (%s)', (mode) => {
  let d: ScoreDriver;
  beforeEach(async () => {
    d = await renderScoreScreen(mode, new FakeScoringServer());
  });

  it.each([
    [WicketFlowType.Bowled, DismissalType.Bowled],
    [WicketFlowType.Lbw, DismissalType.Lbw],
    [WicketFlowType.HitWicket, DismissalType.HitWicket],
  ])('%s → next batter → undo', async (flow, dismissalType) => {
    const outcome = await d.wicket(wicket(flow, { dismissedId: 'h1' }));

    expect(outcome).toBe('need-incoming');
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat: 0,
      dismissal: { type: dismissalType, dismissedId: 'h1', fielderId: null },
      ...CREASE,
    });
    expect(api.setInningsParticipants).not.toHaveBeenCalled();
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '0.1',
      striker: null,
      nonStriker: 'h2',
      bowlerFigures: '0.1-0-1',
      balls: ['W'],
      prompt: promptAfterWicket(mode),
      keypadDisabled: true,
    });
    expect(d.opened()).toEqual({ sheets: [], route: null, cockpitDialogs: [] });

    await d.incoming('h3');

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 2,
      strikerId: 'h3',
    });
    expect(d.view()).toMatchObject({
      striker: 'h3',
      nonStriker: 'h2',
      prompt: null,
      keypadDisabled: false,
    });

    // One undo removes the incoming batter AND the wicket.
    await d.undo();
    expect(api.undoLastDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({ expectedVersion: 3, deliveryId: expect.any(String) }),
    );
    expect(d.view()).toMatchObject({
      score: '0/0',
      overs: '0.0',
      striker: 'h1',
      nonStriker: 'h2',
      balls: [],
      prompt: null,
    });
  });

  it('undo straight after a wicket restores the dismissed batter', async () => {
    await d.runs(1);
    await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h2' }));
    expect(d.view()).toMatchObject({ score: '1/1', striker: null, nonStriker: 'h1' });

    await d.undo();
    expect(d.view()).toMatchObject({
      score: '1/0',
      overs: '0.1',
      striker: 'h2',
      nonStriker: 'h1',
      prompt: null,
    });
  });

  it.each([
    ['by a fielder', 'a5'],
    ['and bowled', 'a1'],
    ['by the wicket-keeper', WICKET_KEEPER],
  ])('caught %s', async (_label, fielderId) => {
    const outcome = await d.wicket(wicket(WicketFlowType.Caught, { dismissedId: 'h1', fielderId }));

    expect(outcome).toBe('need-incoming');
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat: 0,
      dismissal: { type: DismissalType.Caught, dismissedId: 'h1', fielderId },
      ...CREASE,
    });
    expect(api.setInningsParticipants).not.toHaveBeenCalled();
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '0.1',
      striker: null,
      nonStriker: 'h2',
      bowlerFigures: '0.1-0-1',
    });

    await d.incoming('h3');
    // Laws since Oct 2022: new batter takes strike after a catch (no crossed branch).
    expect(d.view()).toMatchObject({ striker: 'h3', nonStriker: 'h2' });
  });

  it('mid-over catch: new batter is on strike', async () => {
    await d.runs(1); // h2 on strike
    await d.wicket(wicket(WicketFlowType.Caught, { dismissedId: 'h2', fielderId: 'a5' }));
    await d.incoming('h3');
    expect(d.view()).toMatchObject({ overs: '0.2', striker: 'h3', nonStriker: 'h1' });
  });

  it('last-ball catch: over-end strike rotation applies after the new batter walks in', async () => {
    for (let i = 0; i < 5; i += 1) await d.runs(0);
    await d.wicket(wicket(WicketFlowType.Caught, { dismissedId: 'h1', fielderId: 'a5' }));
    await d.incoming('h3');
    // 6th legal ball ends the over → ends swap; new batter (striker end) becomes non-striker.
    expect(d.view()).toMatchObject({ overs: '1.0', striker: 'h2', nonStriker: 'h3' });
  });

  it('stumped', async () => {
    await d.wicket(
      wicket(WicketFlowType.Stumped, {
        dismissedId: 'h1',
        fielderId: WICKET_KEEPER,
        stumpedOffWide: false,
      }),
    );

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat: 0,
      dismissal: { type: DismissalType.Stumped, dismissedId: 'h1', fielderId: WICKET_KEEPER },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '0.1',
      striker: null,
      nonStriker: 'h2',
      bowlerFigures: '0.1-0-1',
    });
  });

  it('stumped off a wide', async () => {
    await d.wicket(
      wicket(WicketFlowType.Stumped, {
        dismissedId: 'h1',
        fielderId: WICKET_KEEPER,
        stumpedOffWide: true,
      }),
    );

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Wide,
      runsBat: 0,
      extraRuns: 1,
      dismissal: { type: DismissalType.Stumped, dismissedId: 'h1', fielderId: WICKET_KEEPER },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score: '1/1',
      overs: '0.0',
      striker: null,
      nonStriker: 'h2',
      extras: { wides: 1 },
      bowlerFigures: '0.0-1-1',
    });

    await d.incoming('h3');
    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 2,
      strikerId: 'h3',
    });
  });

  it.each([
    [
      'striker, 0 run, out at the striker end',
      'h1',
      0,
      '0/1',
      { striker: null, nonStriker: 'h2' },
      'strikerId',
    ],
    [
      'striker, 1 run completed',
      'h1',
      1,
      '1/1',
      { striker: 'h2', nonStriker: null },
      'nonStrikerId',
    ],
    ['non-striker, 0 run', 'h2', 0, '0/1', { striker: 'h1', nonStriker: null }, 'nonStrikerId'],
    [
      'non-striker, 2 runs completed',
      'h2',
      2,
      '2/1',
      { striker: 'h1', nonStriker: null },
      'nonStrikerId',
    ],
    [
      'non-striker, 1 run completed',
      'h2',
      1,
      '1/1',
      { striker: null, nonStriker: 'h1' },
      'strikerId',
    ],
  ] as const)('run out: %s', async (_label, dismissedId, runsBat, score, crease, incomingField) => {
    await d.wicket(
      wicket(WicketFlowType.RunOut, {
        dismissedId,
        fielderId: 'a4',
        runsBat,
        runOutExtraType: 'NONE',
      }),
    );

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Legal,
      runsBat,
      dismissal: {
        type: DismissalType.RunOut,
        dismissedId,
        fielderId: 'a4',
        fielder2Id: null,
        batsmenCrossed: false,
      },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score,
      overs: '0.1',
      ...crease,
      bowlerFigures: `0.1-${runsBat}-0`,
    });

    await d.incoming('h3');
    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 2,
      [incomingField]: 'h3',
    });
    expect(d.view().prompt).toBeNull();
  });

  it('run out with a relay throw keeps both fielders', async () => {
    await d.wicket(
      wicket(WicketFlowType.RunOut, {
        dismissedId: 'h2',
        fielderId: 'a4',
        fielder2Id: WICKET_KEEPER,
        runsBat: 0,
      }),
    );
    expect(lastDeliveryBody().dismissal).toEqual({
      type: DismissalType.RunOut,
      dismissedId: 'h2',
      fielderId: 'a4',
      fielder2Id: WICKET_KEEPER,
      batsmenCrossed: false,
    });
  });

  it('run out off a wide with 1 run completed', async () => {
    await d.wicket(
      wicket(WicketFlowType.RunOut, {
        dismissedId: 'h2',
        fielderId: 'a4',
        runsBat: 1,
        runOutExtraType: DeliveryType.Wide,
      }),
    );

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Wide,
      runsBat: 0,
      extraRuns: 2,
      dismissal: {
        type: DismissalType.RunOut,
        dismissedId: 'h2',
        fielderId: 'a4',
        fielder2Id: null,
        batsmenCrossed: false,
      },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score: '2/1',
      overs: '0.0',
      striker: null,
      nonStriker: 'h1',
      extras: { wides: 2 },
    });
  });

  it('run out off a no-ball with 1 run completed', async () => {
    await d.wicket(
      wicket(WicketFlowType.RunOut, {
        dismissedId: 'h1',
        fielderId: 'a4',
        runsBat: 1,
        runOutExtraType: DeliveryType.NoBall,
      }),
    );

    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.NoBall,
      runsBat: 1,
      extraRuns: 1,
      dismissal: {
        type: DismissalType.RunOut,
        dismissedId: 'h1',
        fielderId: 'a4',
        fielder2Id: null,
        batsmenCrossed: false,
      },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({
      score: '2/1',
      overs: '0.0',
      striker: 'h2',
      nonStriker: null,
      batters: { h1: '1(1)' },
    });
  });

  it('retired hurt (after a ball) is not a wicket and asks for the next batter', async () => {
    await d.runs(0);
    const outcome = await d.wicket(
      wicket(WicketFlowType.Retired, { dismissedId: 'h1', isRetiredHurt: true }),
    );

    expect(outcome).toBe('need-incoming');
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.RetiredHurt,
      dismissal: { type: DismissalType.RetiredOut, dismissedId: 'h1' },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({ score: '0/0', overs: '0.1', striker: null, nonStriker: 'h2' });

    await d.incoming('h3');
    expect(d.view()).toMatchObject({ striker: 'h3', nonStriker: 'h2', prompt: null });
  });

  it('retired hurt before the first ball opens the incoming-batter step', async () => {
    const outcome = await d.wicket(
      wicket(WicketFlowType.Retired, { dismissedId: 'h1', isRetiredHurt: true }),
    );

    expect(outcome).toBe('need-incoming');
    expect(d.view()).toMatchObject({
      score: '0/0',
      striker: null,
      nonStriker: 'h2',
      prompt: 'Select incoming batter',
      keypadDisabled: true,
    });

    await d.incoming('h3');
    expect(d.view()).toMatchObject({
      striker: 'h3',
      nonStriker: 'h2',
      prompt: null,
      keypadDisabled: false,
    });
  });

  it('retired out counts as a wicket', async () => {
    const outcome = await d.wicket(
      wicket(WicketFlowType.Retired, { dismissedId: 'h1', isRetiredHurt: false }),
    );

    expect(outcome).toBe('need-incoming');
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.RetiredOut,
      dismissal: { type: DismissalType.RetiredOut, dismissedId: 'h1' },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({ score: '0/1', overs: '0.0', striker: null, nonStriker: 'h2' });
  });

  it('mankad runs out the non-striker, credited to the current bowler', async () => {
    const outcome = await d.wicket(
      wicket(WicketFlowType.Mankad, { dismissedId: 'h2', fielderId: 'a9' }),
    );

    expect(outcome).toBe('need-incoming');
    // fielderId comes from the screen's bowler, not from the sheet result.
    expect(lastDeliveryBody()).toEqual({
      type: DeliveryType.Mankad,
      dismissal: { type: DismissalType.RunOut, dismissedId: 'h2', fielderId: 'a1' },
      ...CREASE,
    });
    expect(d.view()).toMatchObject({ score: '0/1', overs: '0.0', striker: 'h1', nonStriker: null });

    await d.incoming('h3');
    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 2,
      nonStrikerId: 'h3',
    });
  });

  it('undo after a post-wicket ball keeps the new batter', async () => {
    await d.wicket(wicket(WicketFlowType.Bowled, { dismissedId: 'h1' }));
    await d.incoming('h3');
    await d.runs(1);
    expect(d.view()).toMatchObject({
      score: '1/1',
      overs: '0.2',
      striker: 'h2',
      nonStriker: 'h3',
      batters: { h3: '1(1)' },
    });

    await d.undo();

    expect(d.view()).toMatchObject({
      score: '0/1',
      overs: '0.1',
      striker: 'h3',
      nonStriker: 'h2',
      balls: ['W'],
      prompt: null,
      keypadDisabled: false,
    });
  });
});
