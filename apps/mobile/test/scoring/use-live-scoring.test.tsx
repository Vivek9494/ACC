/**
 * useLiveScoring on its own (renderHook) against FakeScoringServer: save → prompt
 * order, wickets, over end, conflict recovery, targeted undo, innings end and merging
 * a newer live card. Adapters are logging fakes wired like score.tsx; the screen
 * suites (score-*.test.tsx) cover the real UI.
 */
import { freshestScorecard } from '@acc/api-client';
import {
  useLiveScoring,
  type LiveScoring,
  type LiveScoringAdapters,
  type WicketDismissalResult,
} from '@acc/scoring';
import {
  DeliveryType,
  DismissalType,
  PREVIOUS_OVER_BOWLER_MESSAGE,
  WicketFlowType,
} from '@acc/types';
import { act, renderHook } from '@testing-library/react-native';

import {
  useScoringSheets,
  type WicketSheetHandle,
} from '../../src/components/scoring/useScoringSheets';
import { consumeScoringPickResult, setScoringPickResult } from '../../src/lib/scoring-pick-session';
import * as api from '@acc/scoring/testing/api-client-mock';
import { resetRouterMock, useFocusEffect } from '../mocks/expo-router';
import { FakeScoringServer, MATCH_ID } from '@acc/scoring/testing/fake-scoring-server';

jest.mock('@acc/api-client', () => jest.requireActual('@acc/scoring/testing/api-client-mock'));

const CONFLICT_MESSAGE = 'The scorecard changed on another device. Showing the latest score.';

/** API writes and adapter calls, in the order they happened. */
const calls: string[] = [];

function installServer(server: FakeScoringServer): void {
  api.resetApiMock();
  api.enterScoringSession.mockImplementation(async () => ({ ok: true }));
  api.getMatch.mockImplementation(async () => server.getMatch());
  api.getScorecard.mockImplementation(async () => server.getScorecard());
  api.recordDelivery.mockImplementation(async (_m, inningsId, body) => {
    calls.push('api:recordDelivery');
    return server.recordDelivery(inningsId, body);
  });
  api.undoLastDelivery.mockImplementation(async (_m, inningsId, body) => {
    calls.push('api:undoLastDelivery');
    return server.undoLastDelivery(inningsId, body);
  });
  api.setInningsParticipants.mockImplementation(async (_m, inningsId, body) => {
    calls.push('api:setInningsParticipants');
    return server.setInningsParticipants(inningsId, body);
  });
  api.endInnings.mockImplementation(async (_m, inningsId, body) => {
    calls.push('api:endInnings');
    return server.endInnings(inningsId, body);
  });
}

async function settle(ms = 0): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }
}

async function run(action: () => unknown, waitMs = 0): Promise<void> {
  await act(async () => {
    await action();
  });
  await settle(waitMs);
}

/** Mobile: route pickers. Cockpit: also holds the over end for its End Over flow. */
function fakeAdapters(mode: 'mobile' | 'cockpit', getScoring: () => LiveScoring | null) {
  let wicketSheetOpen = false;
  const adapters: LiveScoringAdapters = {
    requestBatterPick: ({ role }) => {
      calls.push(`batterPick:${role}`);
      getScoring()?.beginRoutePicker('batsman');
    },
    requestBowlerPick: () => {
      calls.push('bowlerPick');
      getScoring()?.beginRoutePicker('bowler');
    },
    presentIncomingBatter: () => {
      wicketSheetOpen = true;
      calls.push('presentIncomingBatter');
    },
    isWicketSheetOpen: () => wicketSheetOpen,
    dismissBatterPick: () => calls.push('dismissBatterPick'),
    onMatchCompleted: () => calls.push('matchCompleted'),
    onSaved: () => calls.push('saved'),
    ...(mode === 'cockpit'
      ? {
          requestNextOverBowler: () => calls.push('nextOverBowler'),
          onOverBoundaryAfterSave: (finishedBowlerId: string | null) =>
            calls.push(`endOver:${finishedBowlerId}`),
        }
      : {}),
  };
  return adapters;
}

const session = {
  userId: 'scorer-1',
  authenticated: true,
  useFocusEffect,
  consumeRoutePick: consumeScoringPickResult,
  restoreRoutePick: setScoringPickResult,
};

async function renderLiveScoring(server: FakeScoringServer, mode: 'mobile' | 'cockpit' = 'mobile') {
  resetRouterMock();
  installServer(server);
  consumeScoringPickResult();
  let latest: LiveScoring | null = null;
  const adapters = fakeAdapters(mode, () => latest);
  const { result } = renderHook(() => {
    latest = useLiveScoring(MATCH_ID, session, adapters);
    return latest;
  });
  await settle();
  calls.length = 0;
  return () => result.current;
}

async function dots(scoring: () => LiveScoring, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) await run(() => scoring().recordRuns(0, false));
}

function bowled(dismissedId: string): WicketDismissalResult {
  return {
    flowType: WicketFlowType.Bowled,
    dismissalType: DismissalType.Bowled,
    dismissedId,
    fielderId: null,
    fielder2Id: null,
    runsBat: 0,
    batsmenCrossed: false,
    isRetiredHurt: false,
  };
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

beforeEach(() => {
  calls.length = 0;
});

describe('record → save → prompt order', () => {
  it('mid-over ball: write, then saved — no prompt', async () => {
    const scoring = await renderLiveScoring(new FakeScoringServer());
    await run(() => scoring().recordRuns(1, false));

    expect(calls).toEqual(['api:recordDelivery', 'saved']);
    expect(scoring()).toMatchObject({
      strikerId: 'h2',
      nonStrikerId: 'h1',
      saveStatus: { kind: 'idle' },
    });
  });

  it('mobile 6th ball: the bowler prompt fires inside the save, before saved', async () => {
    const scoring = await renderLiveScoring(new FakeScoringServer());
    await dots(scoring, 5);
    calls.length = 0;

    await run(() => scoring().recordRuns(4, true));

    expect(calls).toEqual(['api:recordDelivery', 'bowlerPick', 'saved']);
    expect(scoring().inn?.oversText).toBe('1.0');
    expect(scoring().scoringPrompt).toBe('Select next bowler');
  });

  it('cockpit 6th ball: bowler prompt held until saved, then End Over', async () => {
    const scoring = await renderLiveScoring(new FakeScoringServer(), 'cockpit');
    await dots(scoring, 5);
    calls.length = 0;

    await run(() => scoring().recordRuns(4, true));

    // The prompt effect still asks after the render; the cockpit ignores it while End Over is up.
    expect(calls).toEqual(['api:recordDelivery', 'saved', 'endOver:a1', 'nextOverBowler']);
  });
});

describe('wicket → incoming → bowler', () => {
  it('wicket on the 6th ball waits for the incoming batter, then prompts the bowler', async () => {
    const scoring = await renderLiveScoring(new FakeScoringServer());
    await dots(scoring, 5);
    calls.length = 0;

    let outcome: string | null = null;
    await run(async () => {
      outcome = await scoring().recordWicket(bowled('h1'));
    });

    expect(outcome).toBe('need-incoming');
    expect(calls).toEqual(['api:recordDelivery', 'saved']);
    expect(scoring()).toMatchObject({
      needsIncomingBatter: true,
      scoringPrompt: 'Select incoming batter',
    });

    // Crease tap goes to the wicket sheet's Next batter step, never a batter picker.
    calls.length = 0;
    await run(() => scoring().openBatsmanPickerFromBatIcon());
    expect(calls).toEqual(['dismissBatterPick', 'presentIncomingBatter']);

    calls.length = 0;
    const epoch = scoring().wicketPickerEpoch;
    await run(() => scoring().confirmIncomingFromWicketSheet('h3'));

    expect(calls).toEqual(['api:setInningsParticipants', 'bowlerPick']);
    expect([scoring().strikerId, scoring().nonStrikerId].sort()).toEqual(['h2', 'h3']);
    expect(scoring().wicketPickerEpoch).toBe(epoch + 1);
  });
});

describe('over end (next-over bowler)', () => {
  it('saves the bowler through the dialog UI and bumps the wicket epoch', async () => {
    const server = new FakeScoringServer();
    const scoring = await renderLiveScoring(server, 'cockpit');
    await dots(scoring, 6);
    calls.length = 0;
    const epoch = scoring().wicketPickerEpoch;
    const ui = { setConfirming: jest.fn(), close: jest.fn() };

    await run(() => scoring().setNextOverBowler('a3', ui));

    expect(api.setInningsParticipants).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      expectedVersion: 7,
      bowlerId: 'a3',
    });
    expect(ui.setConfirming.mock.calls).toEqual([[true], [false]]);
    expect(ui.close).toHaveBeenCalledTimes(1);
    expect(scoring()).toMatchObject({ bowlerId: 'a3', error: null });
    expect(scoring().wicketPickerEpoch).toBe(epoch + 1);
  });

  it('a rejected bowler keeps the dialog open with the error', async () => {
    const scoring = await renderLiveScoring(new FakeScoringServer(), 'cockpit');
    await dots(scoring, 6);
    const ui = { setConfirming: jest.fn(), close: jest.fn() };

    await run(() => scoring().setNextOverBowler('a1', ui));

    expect(ui.close).not.toHaveBeenCalled();
    expect(ui.setConfirming.mock.calls).toEqual([[true], [false]]);
    expect(scoring().error).toBe(PREVIOUS_OVER_BOWLER_MESSAGE);
  });
});

describe('save conflict → Retry / Discard', () => {
  async function conflicted() {
    const server = new FakeScoringServer();
    const scoring = await renderLiveScoring(server);
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 1,
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
    });
    await run(() => scoring().recordRuns(4, true));
    return scoring;
  }

  it('refetches and holds the failed ball', async () => {
    const scoring = await conflicted();

    expect(scoring()).toMatchObject({
      strikerId: 'h2',
      saveStatus: { kind: 'failed', label: '4', message: CONFLICT_MESSAGE },
      pendingFailed: true,
    });
    expect(scoring().card?.version).toBe(2);
  });

  it('Retry rebuilds from the refreshed crease', async () => {
    const scoring = await conflicted();
    await run(() => scoring().retryFailedWrite());

    expect(api.recordDelivery).toHaveBeenLastCalledWith(
      MATCH_ID,
      'inn-1',
      expect.objectContaining({
        runsBat: 4,
        strikerId: 'h2',
        nonStrikerId: 'h1',
        expectedVersion: 2,
      }),
    );
    expect(scoring().saveStatus).toEqual({ kind: 'idle' });
    expect(scoring().inn?.runs).toBe(5);
  });

  it('Discard drops it', async () => {
    const scoring = await conflicted();
    await run(() => scoring().discardFailedWrite());

    expect(api.recordDelivery).toHaveBeenCalledTimes(1);
    expect(scoring().saveStatus).toEqual({ kind: 'idle' });
    expect(scoring().inn?.runs).toBe(1);
  });
});

describe('targeted undo', () => {
  it('undoes only our last ball; on conflict asks about the new last ball', async () => {
    const server = new FakeScoringServer();
    const scoring = await renderLiveScoring(server);
    await run(() => scoring().recordRuns(1, false));
    await run(() => scoring().recordRuns(2, false));
    const ourLastId = server.liveInnings.events.at(-1)!.deliveryId;
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 0,
      strikerId: 'h2',
      nonStrikerId: 'h1',
      bowlerId: 'a1',
    });
    const theirBallId = server.liveInnings.events.at(-1)!.deliveryId;

    await run(() => scoring().undo());

    expect(api.undoLastDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      deliveryId: ourLastId,
      expectedVersion: 3,
    });
    expect(scoring().saveStatus).toEqual({
      kind: 'failed',
      label: 'Undo',
      message: 'The last ball has changed — undo ·?',
    });

    await run(() => scoring().retryFailedWrite());

    expect(api.undoLastDelivery).toHaveBeenLastCalledWith(MATCH_ID, 'inn-1', {
      deliveryId: theirBallId,
      expectedVersion: 4,
    });
    expect(scoring().saveStatus).toEqual({ kind: 'idle' });
    expect(scoring().inn?.timeline.map((t) => t.code)).toEqual(['1', '2']);
  });
});

describe('innings end', () => {
  it('all-out banner, then confirmEndInnings closes the dialog and opens the chase', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    const scoring = await renderLiveScoring(server);
    const striker = scoring().strikerId!;

    await run(() => scoring().recordWicket(bowled(striker)));

    expect(scoring()).toMatchObject({
      inningsTransitionPending: true,
      keypadNotReady: true,
      scoringPrompt: 'All out — 0/10 (1.4 ov)',
    });

    calls.length = 0;
    const closeDialog = jest.fn(() => calls.push('closeDialog'));
    await run(() => scoring().confirmEndInnings(closeDialog));

    expect(calls).toEqual(['closeDialog', 'api:endInnings']);
    expect(scoring()).toMatchObject({
      inningsTransitionPending: false,
      scoringPrompt: 'Select opening batters and bowler for the chase',
      strikerId: null,
      nonStrikerId: null,
    });
    expect(scoring().inn?.sequence).toBe(2);
  });
});

describe('merging a newer live card', () => {
  it('freshestScorecard + syncFromCard adopt the newer card and ignore a stale one', async () => {
    const server = new FakeScoringServer();
    const scoring = await renderLiveScoring(server);
    const stale = server.getScorecard();
    server.externalDelivery({
      type: DeliveryType.Legal,
      runsBat: 1,
      strikerId: 'h1',
      nonStrikerId: 'h2',
      bowlerId: 'a1',
    });
    const frame = server.getScorecard();

    const merged = freshestScorecard(scoring().card, frame);
    expect(merged).toBe(frame);
    await run(() => scoring().syncFromCard(frame));

    expect(scoring().card?.version).toBe(2);
    expect(scoring()).toMatchObject({ strikerId: 'h2', nonStrikerId: 'h1' });
    expect(freshestScorecard(scoring().card, stale)).toBe(scoring().card);
  });

  it('a frame at an over boundary prompts the next bowler once', async () => {
    const server = new FakeScoringServer();
    const scoring = await renderLiveScoring(server);
    for (let i = 0; i < 6; i += 1) {
      server.externalDelivery({
        type: DeliveryType.Legal,
        runsBat: 0,
        strikerId: 'h1',
        nonStrikerId: 'h2',
        bowlerId: 'a1',
      });
    }

    await run(() => scoring().syncFromCard(server.getScorecard()));

    expect(calls).toEqual(['bowlerPick']);
    expect(scoring().scoringPrompt).toBe('Select next bowler');
  });
});

describe('useScoringSheets (screen-side sheets)', () => {
  async function renderWithSheets() {
    const server = new FakeScoringServer();
    resetRouterMock();
    installServer(server);
    let latest: LiveScoring | null = null;
    const sheetAdapters: { current: ReturnType<typeof useScoringSheets>['adapters'] | null } = {
      current: null,
    };
    const adapters: LiveScoringAdapters = {
      ...fakeAdapters('mobile', () => latest),
      presentIncomingBatter: () => sheetAdapters.current?.presentIncomingBatter(),
      isWicketSheetOpen: () => sheetAdapters.current?.isWicketSheetOpen() ?? false,
    };
    const { result } = renderHook(() => {
      latest = useLiveScoring(MATCH_ID, session, adapters);
      const sheets = useScoringSheets(latest);
      sheetAdapters.current = sheets.adapters;
      return { scoring: latest, sheets };
    });
    await settle();
    return { server, result };
  }

  it('closing More flows leaves the wicket and end-innings sheets alone', async () => {
    const { result } = await renderWithSheets();
    await run(() => {
      for (const sheet of ['more', 'penalty', 'shortRun', 'wicket', 'endInnings'] as const) {
        result.current.sheets.setSheetOpen(sheet, true);
      }
    });
    await run(() => result.current.sheets.closeMoreFlows());

    expect(result.current.sheets.open).toMatchObject({
      more: false,
      penalty: false,
      shortRun: false,
      wicket: true,
      endInnings: true,
    });
    expect(result.current.sheets.anyOpen).toBe(true);
  });

  it('an unchanged flag keeps the same open object', async () => {
    const { result } = await renderWithSheets();
    const before = result.current.sheets.open;
    await run(() => result.current.sheets.setSheetOpen('more', false));
    expect(result.current.sheets.open).toBe(before);
  });

  it('More → Change Target before the chase shows the blocked dialog after the 50 ms hand-off', async () => {
    const { result } = await renderWithSheets();
    const blocked = { present: jest.fn(), dismiss: jest.fn() };
    const target = { present: jest.fn(), dismiss: jest.fn() };
    result.current.sheets.refs.changeTargetBlocked.current = blocked;
    result.current.sheets.refs.changeTarget.current = target;

    jest.useFakeTimers();
    try {
      act(() => result.current.sheets.handleMoreSelect('CHANGE_TARGET'));
      act(() => jest.advanceTimersByTime(49));
      expect(blocked.present).not.toHaveBeenCalled();
      act(() => jest.advanceTimersByTime(1));
    } finally {
      jest.useRealTimers();
    }

    expect(blocked.present).toHaveBeenCalledTimes(1);
    expect(target.present).not.toHaveBeenCalled();
  });

  it('presentIncomingBatter marks the wicket sheet open for the hook and presents Next batter', async () => {
    const { result } = await renderWithSheets();
    const wicket: WicketSheetHandle = {
      present: jest.fn(),
      dismiss: jest.fn(),
      presentIncoming: jest.fn(),
    };
    result.current.sheets.refs.wicket.current = wicket;

    await run(() => result.current.sheets.adapters.presentIncomingBatter());

    expect(wicket.presentIncoming).toHaveBeenCalledTimes(1);
    expect(result.current.sheets.open.wicket).toBe(true);
    expect(result.current.sheets.adapters.isWicketSheetOpen()).toBe(true);

    // Open wicket sheet owns the next-batter step: batter pickers stay shut.
    calls.length = 0;
    await run(() => result.current.scoring.openBatsmanPicker('striker'));
    expect(calls).toEqual([]);
  });

  it('auto-presents End Innings when the innings closes; Cancel keeps it dismissed', async () => {
    const server = new FakeScoringServer();
    seedNineWickets(server);
    resetRouterMock();
    installServer(server);
    let latest: LiveScoring | null = null;
    const endInnings = { present: jest.fn(), dismiss: jest.fn() };
    const { result } = renderHook(() => {
      latest = useLiveScoring(
        MATCH_ID,
        session,
        fakeAdapters('mobile', () => latest),
      );
      const sheets = useScoringSheets(latest);
      sheets.refs.endInnings.current = endInnings;
      return { scoring: latest, sheets };
    });
    await settle();

    await run(() => result.current.scoring.recordWicket(bowled(result.current.scoring.strikerId!)));
    expect(endInnings.present).toHaveBeenCalledTimes(1);

    // Dialog onOpen, then Cancel: the closed flag re-runs the prompt effect.
    await run(() => result.current.sheets.setSheetOpen('endInnings', true));
    await run(() => result.current.sheets.cancelEndInnings());
    expect(result.current.sheets.open.endInnings).toBe(false);
    expect(endInnings.present).toHaveBeenCalledTimes(1);
  });
});
