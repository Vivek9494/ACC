/**
 * The shared scoring dialogs (More + follow-ups, admin, catch drop, confirm), driven
 * through their modal presentation (renders without gorhom): the content and
 * controller are the same ones the mobile sheets render.
 */
import { getFielderPicker } from '@acc/api-client';
import {
  BonusRunsModal,
  CatchDropFielderModal,
  ChangeOversModal,
  ChangeTargetBlockedModal,
  ChangeTargetModal,
  ConfirmModal,
  EndInningsConfirmModal,
  enterSubmits,
  ModalShell,
  MoreOptionsModal,
  PenaltyRunsModal,
  ScorerRevokedModal,
  ScoringModalHost,
  ScoringNotAllowedModal,
  ShortRunModal,
  validateOvers,
  type DialogHandle,
  type EnterKeyEvent,
  type WicketPlayerRowProps,
} from '@acc/scoring-ui';
import {
  MatchSquadRole,
  ScorerRevokedReason,
  SCORER_REVOKED_MATCH_CANCELLED_MESSAGE,
} from '@acc/types';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef, type ReactElement } from 'react';
import { Pressable, Text } from 'react-native';

jest.mock('@acc/api-client', () => ({
  ...jest.requireActual('@acc/api-client'),
  getFielderPicker: jest.fn(),
}));

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

function present(ref: React.RefObject<DialogHandle | null>): void {
  act(() => ref.current?.present());
}

function pressAndHold(label: string): void {
  fireEvent.press(screen.getByLabelText(label));
  act(() => {
    jest.advanceTimersByTime(150);
  });
}

describe('More Options', () => {
  it('lists the same five actions and records the pick after the flash', () => {
    const ref = createRef<DialogHandle>();
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    const onOpen = jest.fn();
    render(<MoreOptionsModal ref={ref} onOpen={onOpen} onCancel={onCancel} onSelect={onSelect} />);
    expect(screen.queryByText('More Options')).toBeNull();

    present(ref);
    expect(onOpen).toHaveBeenCalledTimes(1);
    for (const label of ['Short Run', 'Penalty 5', 'Change Target', 'Change Overs', 'End Inning']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }

    pressAndHold('Short Run');
    expect(onSelect).toHaveBeenCalledWith('SHORT_RUN');
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByText('More Options')).toBeNull();
  });

  it('✕ cancels once without selecting', () => {
    const ref = createRef<DialogHandle>();
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    render(<MoreOptionsModal ref={ref} onCancel={onCancel} onSelect={onSelect} />);
    present(ref);
    fireEvent.press(screen.getByLabelText('Close'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('Bonus Runs', () => {
  it('shows +1…+6 / -1…-6 and records the number', () => {
    const ref = createRef<DialogHandle>();
    const onSelect = jest.fn();
    render(<BonusRunsModal ref={ref} onCancel={jest.fn()} onSelect={onSelect} />);
    present(ref);
    for (const label of ['+1', '+6', '-1', '-6']) expect(screen.getByLabelText(label)).toBeTruthy();
    pressAndHold('-3');
    expect(onSelect).toHaveBeenCalledWith(-3);
  });
});

describe('Penalty Runs', () => {
  it('needs a team before Confirm Award', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
      <PenaltyRunsModal
        ref={ref}
        teamOptions={[
          { teamId: 't1', label: 'Hawks' },
          { teamId: 't2', label: 'Eagles' },
        ]}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );
    present(ref);
    expect(screen.getByText('Award 5 Penalty runs to?')).toBeTruthy();

    fireEvent.press(screen.getByText('Confirm Award'));
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText('Eagles'));
    act(() => {
      jest.advanceTimersByTime(150);
    });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Confirm Award'));
    expect(onConfirm).toHaveBeenCalledWith('t2');
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('Short Run', () => {
  it('runs run, then shorts (compact label carries the credit)', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    render(<ShortRunModal ref={ref} onCancel={jest.fn()} onConfirm={onConfirm} />);
    present(ref);
    expect(screen.getByText('Runs completed (including the short one)?')).toBeTruthy();

    pressAndHold('3');
    expect(screen.getByText(/^Runs completed: 3\. .*Runs credited/)).toBeTruthy();
    expect(screen.getByText('1 short · credited 2')).toBeTruthy();
    expect(screen.getByText('3 short · credited 0')).toBeTruthy();

    fireEvent.press(screen.getByText('Back'));
    expect(screen.getByLabelText('6')).toBeTruthy();

    pressAndHold('2');
    pressAndHold('1 short, credited 1');
    expect(onConfirm).toHaveBeenCalledWith({ runsRun: 2, runsShort: 1 });
  });
});

describe('End Innings', () => {
  it('confirm ends without cancel; ✕ cancels', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(<EndInningsConfirmModal ref={ref} onCancel={onCancel} onConfirm={onConfirm} />);
    present(ref);
    expect(screen.getByText('End Inning?')).toBeTruthy();
    fireEvent.press(screen.getByText('End Inning'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();

    present(ref);
    fireEvent.press(screen.getByLabelText('Close'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('Change Target blocked', () => {
  it('OK closes once', () => {
    const ref = createRef<DialogHandle>();
    const onClose = jest.fn();
    render(<ChangeTargetBlockedModal ref={ref} onClose={onClose} />);
    present(ref);
    expect(screen.getByText(/Target can only be changed during the second innings/)).toBeTruthy();
    fireEvent.press(screen.getByText('OK'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Change Target', () => {
  it('prefills the current target and confirms a positive number', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    render(
      <ChangeTargetModal
        ref={ref}
        currentTarget={150}
        onCancel={jest.fn()}
        onConfirm={onConfirm}
      />,
    );
    present(ref);
    const field = screen.getByDisplayValue('150');

    fireEvent.changeText(field, '0');
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.changeText(field, '162');
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalledWith(162);
  });
});

describe('Change Overs', () => {
  it('prefills the allotment and confirms a whole number of overs', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    render(
      <ChangeOversModal
        ref={ref}
        currentOvers={20}
        legalBalls={60}
        onCancel={jest.fn()}
        onConfirm={onConfirm}
      />,
    );
    present(ref);
    const field = screen.getByDisplayValue('20');

    fireEvent.changeText(field, '0');
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.changeText(field, '15');
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalledWith(15);
  });

  it('blocks fewer overs than already bowled and points at End Innings', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    render(
      <ChangeOversModal
        ref={ref}
        currentOvers={20}
        legalBalls={75}
        onCancel={jest.fn()}
        onConfirm={onConfirm}
      />,
    );
    present(ref);
    fireEvent.changeText(screen.getByDisplayValue('20'), '12');
    expect(
      screen.getByText(
        "Can't set fewer than overs already bowled (12.3). To finish the innings now, use End Innings.",
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByDisplayValue('12'), '13');
    fireEvent.press(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalledWith(13);
  });

  it('validateOvers', () => {
    expect(validateOvers('', 0)).toEqual({ overs: null });
    expect(validateOvers('20', 60)).toEqual({ overs: 20 });
    expect(validateOvers('abc', 60)).toEqual({ overs: null });
    // Exactly the completed overs is a rain reduction that ends the innings — allowed.
    expect(validateOvers('10', 60)).toEqual({ overs: 10 });
    expect(validateOvers('9', 60).error).toMatch(/\(10\.0\)/);
  });
});

describe('Scoring unavailable / scorer revoked', () => {
  it('scoring unavailable shows the message and auto-closes after 5s', () => {
    const onClose = jest.fn();
    render(<ScoringNotAllowedModal visible message="Match is complete." onClose={onClose} />);
    expect(screen.getByText('Scoring unavailable')).toBeTruthy();
    expect(screen.getByText('Match is complete.')).toBeTruthy();
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('scorer revoked shows the reason and Go to Dashboard', () => {
    const onDismiss = jest.fn();
    render(
      <ScorerRevokedModal visible reason={ScorerRevokedReason.Cancelled} onDismiss={onDismiss} />,
    );
    expect(screen.getByText(SCORER_REVOKED_MATCH_CANCELLED_MESSAGE)).toBeTruthy();
    fireEvent.press(screen.getByText('Go to Dashboard'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

function StubRow({
  userId,
  firstName,
  lastName,
  subtitle,
  onPress,
}: WicketPlayerRowProps): ReactElement {
  return (
    <Pressable accessibilityLabel={`${firstName} ${lastName}`} onPress={() => onPress(userId)}>
      <Text>{`${firstName} ${lastName} · ${subtitle}`}</Text>
    </Pressable>
  );
}

describe('Catch drop', () => {
  it('lists fielders with roles and records the picked one', async () => {
    jest.mocked(getFielderPicker).mockResolvedValue({
      players: [
        {
          userId: 'a1',
          firstName: 'Ajay',
          lastName: 'Bowler',
          profilePhotoUrl: null,
          isExternal: false,
          isCurrentBowler: true,
        },
        {
          userId: 'a2',
          firstName: 'Amit',
          lastName: 'Keeper',
          profilePhotoUrl: null,
          isExternal: false,
          isCurrentBowler: false,
        },
      ],
      bowlingSideIsExternal: false,
      externalPlayingXiConfirmed: false,
    } as Awaited<ReturnType<typeof getFielderPicker>>);
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
      <CatchDropFielderModal
        ref={ref}
        matchId="m1"
        inningsId="i1"
        bowlingSquad={[
          {
            userId: 'a2',
            firstName: 'Amit',
            lastName: 'Keeper',
            role: MatchSquadRole.PlayingXi,
            isActiveImpact: false,
            battingOrder: null,
            playerRole: null,
            isCaptain: false,
            isWicketKeeper: true,
          },
        ]}
        onCancel={onCancel}
        onConfirm={onConfirm}
        slots={{ PlayerRow: StubRow, AddFielderDialog: () => null }}
      />,
    );
    present(ref);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('Ajay Bowler · Bowler')).toBeTruthy();
    expect(screen.getByText('Amit Keeper · WK')).toBeTruthy();

    fireEvent.press(screen.getByText('Record Dropped Catch'));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Amit Keeper'));
    fireEvent.press(screen.getByText('Record Dropped Catch'));
    expect(onConfirm).toHaveBeenCalledWith('a2');
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('Confirm', () => {
  it('confirms then dismisses; a failure stays open with the error', async () => {
    const onDismiss = jest.fn();
    const onConfirm = jest
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(undefined);
    const request = {
      title: 'Delete match?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      confirmVariant: 'destructive' as const,
      onConfirm,
    };
    render(<ConfirmModal request={request} onDismiss={onDismiss} />);
    expect(screen.getByText('Delete match?')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Delete'));
    });
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByText(/Network down/)).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByText('Delete'));
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('Cancel dismisses without confirming', () => {
    const onDismiss = jest.fn();
    const onConfirm = jest.fn();
    render(<ConfirmModal request={{ title: 'Log out?', onConfirm }} onDismiss={onDismiss} />);
    fireEvent.press(screen.getByText('Cancel'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('ScoringModalHost', () => {
  it('More → Short Run swaps content inside one modal', () => {
    const more = createRef<DialogHandle>();
    const shortRun = createRef<DialogHandle>();
    render(
      <ScoringModalHost>
        <MoreOptionsModal
          ref={more}
          onCancel={jest.fn()}
          onSelect={(action) => {
            if (action === 'SHORT_RUN') shortRun.current?.present();
          }}
        />
        <ShortRunModal ref={shortRun} onCancel={jest.fn()} onConfirm={jest.fn()} />
      </ScoringModalHost>,
    );
    present(more);
    expect(screen.getByText('More Options')).toBeTruthy();

    pressAndHold('Short Run');
    expect(screen.queryByText('More Options')).toBeNull();
    expect(screen.getByText('Short Run')).toBeTruthy();
    // HostedModals render nothing themselves; the host owns the only modal.
    expect(screen.UNSAFE_getAllByType(ModalShell)).toHaveLength(1);
  });
});

describe('enterSubmits', () => {
  const base: EnterKeyEvent = {
    key: 'Enter',
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    targetTag: 'DIV',
    targetRole: null,
    targetSelected: false,
  };

  it('confirms from the card, a text field or the selected option', () => {
    expect(enterSubmits(base)).toBe(true);
    expect(enterSubmits({ ...base, targetTag: 'INPUT' })).toBe(true);
    expect(enterSubmits({ ...base, targetTag: 'BUTTON', targetSelected: true })).toBe(true);
  });

  it('leaves buttons, links, multi-line fields and modified keys alone', () => {
    expect(enterSubmits({ ...base, key: 'a' })).toBe(false);
    expect(enterSubmits({ ...base, targetRole: 'button' })).toBe(false);
    expect(enterSubmits({ ...base, targetTag: 'BUTTON' })).toBe(false);
    expect(enterSubmits({ ...base, targetTag: 'TEXTAREA' })).toBe(false);
    expect(enterSubmits({ ...base, shiftKey: true })).toBe(false);
  });
});
