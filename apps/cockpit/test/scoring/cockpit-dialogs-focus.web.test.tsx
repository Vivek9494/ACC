/**
 * Real DOM focus (react-native-web in jsdom) for the cockpit dialogs on the shared modal host:
 * initial focus, Enter with / without a selection, Esc from a text field, no stacking.
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BatsmanPickerRole, BatsmanPickerStatus, PREVIOUS_OVER_BOWLER_HINT } from '@acc/types';
import { createRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  ChangeOversModal,
  ChangeTargetBlockedModal,
  EndInningsConfirmModal,
  ScoringModalHost,
  ShortRunModal,
  WicketDismissalModal,
  type ScoringSheetHandle,
  type ShortRunDialogHandle,
  type WicketDismissalHandle,
} from '@acc/scoring-ui';
import { getBatsmanPicker, getBowlerPicker } from '@acc/api-client';
import { CockpitSettingsModal } from '../../src/components/scoring/cockpit/CockpitSettingsModal';
import {
  ConfirmNextBowlerDialog,
  EndOverConfirmDialog,
} from '../../src/components/scoring/cockpit/EndOverFlowDialogs';
import { ScoringInputPanel } from '../../src/components/scoring/cockpit/ScoringInputPanel';
import { SelectBatsmanDialog } from '../../src/components/scoring/cockpit/SelectBatsmanDialog';

jest.mock('@acc/api-client', () => ({
  ...jest.requireActual('@acc/api-client'),
  getBowlerPicker: jest.fn(),
  getBatsmanPicker: jest.fn(),
  updateMatchYoutubeUrl: jest.fn(),
}));

const bowlerPicker = jest.mocked(getBowlerPicker);
const batsmanPicker = jest.mocked(getBatsmanPicker);

function bowlerRow(userId: string, firstName: string, selectable = true) {
  return {
    userId,
    firstName,
    lastName: 'Bowler',
    selectable,
    selected: false,
    ineligibilityHint: null,
    bowlingTypeLabel: null,
    figuresOmRw: null,
  };
}

function focusedText(): string | null | undefined {
  return document.activeElement?.textContent;
}

beforeEach(() => {
  bowlerPicker.mockResolvedValue({
    players: [bowlerRow('a1', 'Aditya'), bowlerRow('a2', 'Kiran'), bowlerRow('a3', 'Ravi')],
  } as unknown as Awaited<ReturnType<typeof getBowlerPicker>>);
  batsmanPicker.mockResolvedValue({
    battingTeamName: 'ACC 3',
    battingSideIsExternal: false,
    players: [
      {
        userId: 'h3',
        firstName: 'Yash',
        lastName: 'Modi',
        selectable: true,
        status: BatsmanPickerStatus.YetToBat,
        dismissalText: null,
        runs: null,
        balls: null,
      },
    ],
  } as unknown as Awaited<ReturnType<typeof getBatsmanPicker>>);
});

describe('End Over → Next Bowler', () => {
  it('End Over confirm focuses Yes; Enter ends the over', async () => {
    const user = userEvent.setup();
    const onYes = jest.fn();
    const onNo = jest.fn();
    render(<EndOverConfirmDialog visible onYes={onYes} onNo={onNo} />);
    await waitFor(() => expect(focusedText()).toBe('Yes'));
    await user.keyboard('{Enter}');
    expect(onYes).toHaveBeenCalledTimes(1);
    expect(onNo).not.toHaveBeenCalled();
  });

  function NextBowler(props: { onConfirm: jest.Mock; onCancel: jest.Mock }) {
    return (
      <ConfirmNextBowlerDialog
        visible
        matchId="m1"
        inningsId="i1"
        upcomingOver={2}
        previousOverBowlerId="a1"
        {...props}
      />
    );
  }

  it('focuses the first bowler that can bowl (previous bowler disabled, sorted last)', async () => {
    render(<NextBowler onConfirm={jest.fn()} onCancel={jest.fn()} />);
    await waitFor(() => expect(focusedText()).toContain('Kiran Bowler'));
    const previous = screen.getByText('Aditya Bowler').closest('[aria-disabled]');
    expect(previous?.getAttribute('aria-disabled')).toBe('true');
  });

  it('mid-over: the previous over bowler (server rule) and the current bowler are both disabled', async () => {
    bowlerPicker.mockResolvedValue({
      players: [
        { ...bowlerRow('a1', 'Aditya', false), ineligibilityHint: PREVIOUS_OVER_BOWLER_HINT },
        bowlerRow('a2', 'Kiran'),
        bowlerRow('a3', 'Ravi'),
      ],
    } as unknown as Awaited<ReturnType<typeof getBowlerPicker>>);
    render(
      <ConfirmNextBowlerDialog
        visible
        matchId="m1"
        inningsId="i1"
        upcomingOver={3}
        previousOverBowlerId="a2"
        disabledReason="Current bowler"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    await waitFor(() => expect(focusedText()).toContain('Ravi Bowler'));
    for (const [name, reason] of [
      ['Aditya Bowler', PREVIOUS_OVER_BOWLER_HINT],
      ['Kiran Bowler', 'Current bowler'],
    ]) {
      const row = screen.getByText(name).closest('[aria-disabled]');
      expect(row?.getAttribute('aria-disabled')).toBe('true');
      expect(row?.textContent).toContain(reason);
    }
  });

  it('Enter while the list is still loading does nothing (never closes or discards)', async () => {
    bowlerPicker.mockReturnValue(new Promise(() => undefined));
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(<NextBowler onConfirm={onConfirm} onCancel={onCancel} />);
    await user.keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Enter with no selection only selects; Enter again confirms that bowler', async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(<NextBowler onConfirm={onConfirm} onCancel={onCancel} />);
    await waitFor(() => expect(focusedText()).toContain('Kiran Bowler'));

    await user.keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledWith('a2');
    expect(onCancel).not.toHaveBeenCalled();
  });
});

it('Select Batsman focuses the first batter', async () => {
  render(
    <SelectBatsmanDialog
      visible
      matchId="m1"
      inningsId="i1"
      role={BatsmanPickerRole.Striker}
      onCancel={jest.fn()}
      onConfirm={jest.fn()}
    />,
  );
  await waitFor(() => expect(focusedText()).toContain('Yash Modi'));
});

it('Settings focuses the YouTube field; Esc from the field closes on the first press', async () => {
  const user = userEvent.setup();
  const onClose = jest.fn();
  render(
    <CockpitSettingsModal
      visible
      matchId="m1"
      youtubeUrl={null}
      onClose={onClose}
      onYoutubeUrlSaved={jest.fn()}
    />,
  );
  await waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'));
  await user.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('Wicket modal focuses the first How-out option; Esc closes once', async () => {
  const user = userEvent.setup();
  const ref = createRef<WicketDismissalHandle>();
  const onCancel = jest.fn();
  const metrics = {
    frame: { x: 0, y: 0, width: 1440, height: 900 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  };
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ScoringModalHost>
        <WicketDismissalModal
          ref={ref}
          slots={{
            PlayerRow: () => null,
            AddFielderDialog: () => null,
            AddBatterDialog: () => null,
          }}
          matchId="m1"
          inningsId="i1"
          freeHitActive={false}
          strikerId="h1"
          nonStrikerId="h2"
          bowlerId="a1"
          battingSquad={[]}
          bowlingSquad={[]}
          nameOf={(id) => id ?? ''}
          onCancel={onCancel}
          onConfirmWicket={jest.fn()}
          onConfirmIncoming={jest.fn()}
        />
      </ScoringModalHost>
    </SafeAreaProvider>,
  );
  act(() => ref.current?.present());
  await waitFor(() => expect(focusedText()).toBe('Bowled'));
  await user.keyboard('{Escape}');
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it('the no-ball Bat/Byes/LB toggle goes back to Bat after every saved ball or undo', async () => {
  const user = userEvent.setup();
  const onNoBall = jest.fn();
  const props = {
    disabled: false,
    onRuns: jest.fn(),
    onWide: jest.fn(),
    onNoBall,
    onBye: jest.fn(),
    onLegBye: jest.fn(),
    onWicket: jest.fn(),
    onOpenCatchDrop: jest.fn(),
    onOpenBonus: jest.fn(),
    onOpenMore: jest.fn(),
    onPenalty: jest.fn(),
  };
  const selected = (label: string) =>
    screen.getByLabelText(`No-ball source ${label}`).getAttribute('aria-pressed');
  const { rerender } = render(<ScoringInputPanel {...props} resetKey={7} />);

  await user.click(screen.getByLabelText('No-ball source Byes'));
  expect(selected('Byes')).toBe('true');
  await user.click(screen.getByText('2B nb'));
  expect(onNoBall).toHaveBeenLastCalledWith({ branch: 'BYE', byeRuns: 2 });

  rerender(<ScoringInputPanel {...props} resetKey={8} />);
  expect(selected('Bat')).toBe('true');
  await user.click(screen.getByText('nb+1'));
  expect(onNoBall).toHaveBeenLastCalledWith({ branch: 'OFF_BAT', runsBat: 1 });

  await user.click(screen.getByLabelText('No-ball source LB'));
  rerender(<ScoringInputPanel {...props} resetKey={7} />);
  expect(selected('Bat')).toBe('true');
});

describe('More follow-ups on the host', () => {
  it('Change Overs focuses its input; Esc from the input closes on the first press', async () => {
    const user = userEvent.setup();
    const ref = createRef<ScoringSheetHandle>();
    const onCancel = jest.fn();
    render(
      <ScoringModalHost>
        <ChangeOversModal
          ref={ref}
          currentOvers={25}
          legalBalls={12}
          onCancel={onCancel}
          onConfirm={jest.fn()}
        />
      </ScoringModalHost>,
    );
    act(() => ref.current?.present());
    await waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'));
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Change Overs')).toBeNull();
  });

  it('opening End Innings while Change Overs is open replaces it (never stacked)', async () => {
    const overs = createRef<ScoringSheetHandle>();
    const endInnings = createRef<ScoringSheetHandle>();
    const oversCancel = jest.fn();
    render(
      <ScoringModalHost>
        <ChangeOversModal
          ref={overs}
          currentOvers={25}
          legalBalls={12}
          onCancel={oversCancel}
          onConfirm={jest.fn()}
        />
        <EndInningsConfirmModal
          ref={endInnings}
          summary={null}
          onCancel={jest.fn()}
          onConfirm={jest.fn()}
        />
      </ScoringModalHost>,
    );
    act(() => overs.current?.present());
    await waitFor(() => expect(screen.getByText('Change Overs')).toBeTruthy());
    act(() => endInnings.current?.present());
    await waitFor(() => expect(oversCancel).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Change Overs')).toBeNull();
    expect(screen.getAllByText('End Inning').length).toBeGreaterThan(0);
  });

  it('Change Target notice focuses OK, never the card', async () => {
    const ref = createRef<ScoringSheetHandle>();
    render(
      <ScoringModalHost>
        <ChangeTargetBlockedModal ref={ref} onClose={jest.fn()} />
      </ScoringModalHost>,
    );
    act(() => ref.current?.present());
    await waitFor(() => expect(focusedText()).toBe('OK'));
  });

  it('Short Run step 2 puts focus on its first option, not the page', async () => {
    const user = userEvent.setup();
    const ref = createRef<ShortRunDialogHandle>();
    render(
      <ScoringModalHost>
        <ShortRunModal ref={ref} onCancel={jest.fn()} onConfirm={jest.fn()} />
      </ScoringModalHost>,
    );
    act(() => ref.current?.present());
    await waitFor(() =>
      expect(document.activeElement?.getAttribute('aria-selected')).not.toBeNull(),
    );
    const step1 = document.activeElement;
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(document.activeElement).not.toBe(step1);
      expect(document.activeElement?.getAttribute('aria-selected')).not.toBeNull();
    });
  });
});
