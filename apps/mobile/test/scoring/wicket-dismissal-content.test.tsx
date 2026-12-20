/**
 * WicketDismissalContent + useWicketDismissal, rendered without a sheet or modal:
 * the wicket flow (types, free hit, fielders, next batter, double-save guard)
 * is the same for both presentations.
 */
import { getBatsmanPicker, getFielderPicker } from '@acc/api-client';
import {
  useWicketDismissal,
  WicketDismissalContent,
  WicketFlowType,
  type WicketDismissalHandle,
  type WicketDismissalProps,
  type WicketDismissalSurface,
  type WicketPlayerRowProps,
} from '@acc/scoring-ui';
import {
  BatsmanPickerRole,
  BatsmanPickerStatus,
  DeliveryType,
  DismissalType,
  MatchSquadRole,
  type BatsmanPickerPlayerRow,
  type SquadPlayerView,
} from '@acc/types';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { FlatList, Pressable, Text } from 'react-native';

jest.mock('@acc/api-client', () => ({
  ...jest.requireActual('@acc/api-client'),
  getFielderPicker: jest.fn(),
  getBatsmanPicker: jest.fn(),
}));

const NAMES: Record<string, string> = {
  h1: 'Hari One',
  h2: 'Hari Two',
  h3: 'Hari Three',
  h4: 'Hari Four',
  a1: 'Ajay Bowler',
  a2: 'Amit Keeper',
  a3: 'Anil Fielder',
};
const first = (id: string): string => NAMES[id]!.split(' ')[0]!;
const last = (id: string): string => NAMES[id]!.split(' ')[1]!;

function squad(id: string, isWicketKeeper = false): SquadPlayerView {
  return {
    userId: id,
    firstName: first(id),
    lastName: last(id),
    role: MatchSquadRole.PlayingXi,
    isActiveImpact: false,
    battingOrder: null,
    playerRole: null,
    isCaptain: false,
    isWicketKeeper,
  };
}

function fielder(id: string, isCurrentBowler = false) {
  return {
    userId: id,
    firstName: first(id),
    lastName: last(id),
    profilePhotoUrl: null,
    isExternal: false,
    isCurrentBowler,
  };
}

function batter(
  id: string,
  status: BatsmanPickerStatus,
  selectable: boolean,
): BatsmanPickerPlayerRow {
  return {
    userId: id,
    firstName: first(id),
    lastName: last(id),
    profilePhotoUrl: null,
    battingStyle: 'RHB',
    isExternal: false,
    status,
    runs: status === BatsmanPickerStatus.AtCrease ? 12 : null,
    balls: status === BatsmanPickerStatus.AtCrease ? 9 : null,
    dismissalText: status === BatsmanPickerStatus.Out ? 'b Bowler' : null,
    selectable,
    selected: false,
  };
}

/** Stub row: forwards every press so the content's own selectable guard is exercised. */
function StubRow({
  userId,
  firstName,
  lastName,
  subtitle,
  selected,
  onPress,
}: WicketPlayerRowProps): ReactElement {
  return (
    <Pressable
      accessibilityLabel={`${firstName} ${lastName}`}
      accessibilityState={{ selected }}
      onPress={() => onPress(userId)}
    >
      <Text>{`${firstName} ${lastName} · ${subtitle}`}</Text>
    </Pressable>
  );
}

function PlainList<T>(props: React.ComponentProps<typeof FlatList<T>>): ReactElement {
  return <FlatList {...props} />;
}

const surface: jest.Mocked<WicketDismissalSurface> = {
  present: jest.fn(),
  dismiss: jest.fn(),
  snapTo: jest.fn(),
};

let handle: WicketDismissalHandle | null = null;

function Harness(props: WicketDismissalProps): ReactElement {
  const wicket = useWicketDismissal(props, surface);
  handle = wicket.handle;
  return (
    <WicketDismissalContent
      wicket={wicket}
      PlayerRow={StubRow}
      PickerList={PlainList}
      typeGridColumns={2}
      fitContent
    />
  );
}

function setup(overrides: Partial<WicketDismissalProps> = {}) {
  const props: WicketDismissalProps = {
    matchId: 'm1',
    inningsId: 'i1',
    freeHitActive: false,
    strikerId: 'h1',
    nonStrikerId: 'h2',
    bowlerId: 'a1',
    battingSquad: [squad('h1'), squad('h2'), squad('h3'), squad('h4')],
    bowlingSquad: [squad('a1'), squad('a2', true), squad('a3')],
    nameOf: (id) => (id ? (NAMES[id] ?? id) : ''),
    onCancel: jest.fn(),
    onOpen: jest.fn(),
    onConfirmWicket: jest.fn(async () => 'done' as const),
    onConfirmIncoming: jest.fn(async () => undefined),
    ...overrides,
  };
  render(<Harness {...props} />);
  return props;
}

async function open(): Promise<void> {
  await act(async () => handle!.present());
}

async function pick(label: string): Promise<void> {
  fireEvent.press(screen.getByLabelText(label));
  // Select hold + crossfade swap.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
}

async function confirmWicket(): Promise<void> {
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Confirm Wicket'));
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  handle = null;
  jest.mocked(getFielderPicker).mockResolvedValue({
    matchId: 'm1',
    inningsId: 'i1',
    bowlingTeamId: 't2',
    bowlingTeamName: 'Away',
    bowlingSideIsExternal: false,
    externalPlayingXiConfirmed: false,
    currentBowlerId: 'a1',
    players: [fielder('a1', true), fielder('a2'), fielder('a3')],
  });
  jest.mocked(getBatsmanPicker).mockResolvedValue({
    matchId: 'm1',
    inningsId: 'i1',
    battingTeamId: 't1',
    battingTeamName: 'Home',
    battingSideIsExternal: false,
    role: BatsmanPickerRole.Incoming,
    players: [
      batter('h2', BatsmanPickerStatus.AtCrease, false),
      batter('h3', BatsmanPickerStatus.YetToBat, true),
      batter('h4', BatsmanPickerStatus.Out, false),
    ],
    availableSubstitutes: [],
  });
});

describe('How-out step', () => {
  it('offers every dismissal type', async () => {
    setup();
    await open();
    expect(screen.getByText('How was the batter out?')).toBeTruthy();
    for (const label of [
      'Bowled',
      'Caught',
      'LBW',
      'Run Out',
      'Stumped',
      'Hit Wicket',
      'Retired',
      'Mankad',
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect(screen.queryByText(/Free hit/)).toBeNull();
  });

  it('free hit: only Run Out and Mankad', async () => {
    setup({ freeHitActive: true });
    await open();
    expect(screen.getByText('Free hit — only run out and mankad are allowed.')).toBeTruthy();
    expect(screen.getByLabelText('Run Out')).toBeTruthy();
    expect(screen.getByLabelText('Mankad')).toBeTruthy();
    for (const label of ['Bowled', 'Caught', 'LBW', 'Stumped', 'Hit Wicket', 'Retired']) {
      expect(screen.queryByLabelText(label)).toBeNull();
    }
  });

  it('back from details keeps the grid usable', async () => {
    setup();
    await open();
    await pick('Bowled');
    await pick('Back');
    expect(screen.getByText('How was the batter out?')).toBeTruthy();
  });
});

describe('dismissal types', () => {
  it.each([
    ['Bowled', WicketFlowType.Bowled, DismissalType.Bowled, 'Hari One b Ajay Bowler'],
    ['LBW', WicketFlowType.Lbw, DismissalType.Lbw, 'Hari One lbw b Ajay Bowler'],
    [
      'Hit Wicket',
      WicketFlowType.HitWicket,
      DismissalType.HitWicket,
      'Hari One hit wicket b Ajay Bowler',
    ],
  ])('%s: striker out, no fielder', async (label, flowType, dismissalType, summary) => {
    const props = setup();
    await open();
    await pick(label);
    expect(screen.getByText(summary)).toBeTruthy();
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType,
        dismissalType,
        dismissedId: 'h1',
        fielderId: null,
        runsBat: 0,
      }),
    );
    expect(surface.dismiss).toHaveBeenCalled();
    expect(props.onCancel).toHaveBeenCalled();
  });

  it('Caught: lists the fielding side and needs a fielder', async () => {
    const props = setup();
    await open();
    await pick('Caught');
    expect(surface.snapTo).toHaveBeenLastCalledWith('list');
    expect(screen.getByText('Ajay Bowler · Bowler')).toBeTruthy();
    expect(screen.getByText('Amit Keeper · Wicketkeeper')).toBeTruthy();
    expect(screen.getByText('Anil Fielder · Fielder')).toBeTruthy();
    expect(screen.getByLabelText('Confirm Wicket')).toBeDisabled();

    fireEvent.press(screen.getByLabelText('Anil Fielder'));
    expect(screen.getByText('c Anil Fielder b Ajay Bowler')).toBeTruthy();
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType: WicketFlowType.Caught,
        dismissalType: DismissalType.Caught,
        dismissedId: 'h1',
        fielderId: 'a3',
      }),
    );
  });

  it('Caught & Bowled quick pick credits the bowler', async () => {
    const props = setup();
    await open();
    await pick('Caught');
    fireEvent.press(screen.getByLabelText('Caught & Bowled'));
    expect(screen.getByText('c & b Ajay Bowler')).toBeTruthy();
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({ fielderId: 'a1' }),
    );
  });

  it('Stumped: defaults to the match wicketkeeper, wide toggle', async () => {
    const props = setup();
    await open();
    await pick('Stumped');
    expect(surface.snapTo).toHaveBeenLastCalledWith('compact');
    expect(screen.getByText('st Amit Keeper b Ajay Bowler')).toBeTruthy();
    fireEvent.press(screen.getByText('Yes'));
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType: WicketFlowType.Stumped,
        dismissalType: DismissalType.Stumped,
        fielderId: 'a2',
        stumpedOffWide: true,
      }),
    );
  });

  it('Run Out: who is out, runs, extra, fielder and assist', async () => {
    const props = setup();
    await open();
    await pick('Run Out');
    expect(screen.getByLabelText('Confirm Wicket')).toBeDisabled();
    expect(screen.getByText('Hari One out')).toBeTruthy();
    fireEvent.press(screen.getByText('Non-striker Hari Two'));
    // The header follows the batter picked as out.
    expect(screen.getByText('Hari Two out')).toBeTruthy();
    fireEvent.press(screen.getByText('2'));
    fireEvent.press(screen.getByText('Wide'));
    // Fielder list first, then the "Assisted by" rows (fielder excluded).
    fireEvent.press(screen.getAllByLabelText('Anil Fielder')[0]!);
    fireEvent.press(screen.getAllByLabelText('Amit Keeper')[1]!);
    expect(screen.getByText('Hari Two run out (Anil Fielder)')).toBeTruthy();
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType: WicketFlowType.RunOut,
        dismissalType: DismissalType.RunOut,
        dismissedId: 'h2',
        fielderId: 'a3',
        fielder2Id: 'a2',
        runsBat: 2,
        runOutExtraType: DeliveryType.Wide,
      }),
    );
  });

  it('Run Out: every fielder of a full XI is mounted, the 11th included', async () => {
    const xi = Array.from({ length: 11 }, (_, i) => ({
      ...fielder('a3'),
      userId: `x${i + 1}`,
      firstName: 'Fielder',
      lastName: `No${i + 1}`,
    }));
    jest.mocked(getFielderPicker).mockResolvedValue({
      matchId: 'm1',
      inningsId: 'i1',
      bowlingTeamId: 't2',
      bowlingTeamName: 'Away',
      bowlingSideIsExternal: false,
      externalPlayingXiConfirmed: false,
      currentBowlerId: null,
      players: xi,
    });
    setup();
    await open();
    await pick('Run Out');
    for (const row of xi) {
      expect(screen.getAllByLabelText(`Fielder ${row.lastName}`).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Fielder No11 · Fielder')).toBeTruthy();
  });

  it('Retired: needs hurt / out choice', async () => {
    const props = setup();
    await open();
    await pick('Retired');
    expect(screen.getByLabelText('Confirm Wicket')).toBeDisabled();
    fireEvent.press(screen.getByText('Retired Out'));
    expect(screen.getByLabelText('Confirm Wicket')).not.toBeDisabled();
    // Retired Hurt is not a dismissal: a plain "Confirm Retirement", not the wicket button.
    fireEvent.press(screen.getByText('Retired Hurt'));
    expect(screen.getByText('Hari One retired hurt')).toBeTruthy();
    expect(screen.queryByLabelText('Confirm Wicket')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Confirm Retirement'));
    });
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType: WicketFlowType.Retired,
        dismissalType: DismissalType.RetiredOut,
        dismissedId: 'h1',
        isRetiredHurt: true,
      }),
    );
  });

  it('Mankad: non-striker out, run out by the bowler', async () => {
    const props = setup();
    await open();
    await pick('Mankad');
    expect(screen.getByText('Hari Two out')).toBeTruthy();
    await confirmWicket();
    expect(props.onConfirmWicket).toHaveBeenCalledWith(
      expect.objectContaining({
        flowType: WicketFlowType.Mankad,
        dismissalType: DismissalType.RunOut,
        dismissedId: 'h2',
        fielderId: 'a1',
      }),
    );
  });
});

describe('next batter', () => {
  it('prompts after a wicket and only accepts selectable batters', async () => {
    const props = setup({ onConfirmWicket: jest.fn(async () => 'need-incoming' as const) });
    await open();
    await pick('Bowled');
    await confirmWicket();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(screen.getByText('Next batter')).toBeTruthy();
    expect(screen.getByText('Hari Three · Yet to bat')).toBeTruthy();
    expect(screen.getByText('Hari Four · b Bowler')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Hari Four'));
    expect(screen.getByLabelText('Confirm')).toBeDisabled();
    fireEvent.press(screen.getByLabelText('Hari Three'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Confirm'));
    });
    expect(props.onConfirmIncoming).toHaveBeenCalledWith('h3');
    expect(surface.dismiss).toHaveBeenCalled();
  });

  it('presentIncoming opens straight on the next-batter list', async () => {
    setup();
    await act(async () => handle!.presentIncoming());
    expect(surface.present).toHaveBeenCalled();
    expect(surface.snapTo).toHaveBeenCalledWith('list');
    expect(screen.getByText('Next batter')).toBeTruthy();
    expect(getBatsmanPicker).toHaveBeenCalledWith('m1', 'i1', {
      role: BatsmanPickerRole.Incoming,
      otherSlotUserId: 'h1',
    });
  });
});

describe('no double save', () => {
  it('Confirm stays disabled once the wicket is already saved', async () => {
    const props = setup({ wicketAlreadySaved: true });
    await open();
    await pick('Bowled');
    expect(screen.getByLabelText('Confirm Wicket')).toBeDisabled();
    await confirmWicket();
    expect(props.onConfirmWicket).not.toHaveBeenCalled();
  });

  it('a second press while saving does not submit again', async () => {
    let finish: (outcome: 'done') => void = () => undefined;
    const onConfirmWicket = jest.fn(
      () =>
        new Promise<'done'>((resolve) => {
          finish = resolve;
        }),
    );
    setup({ onConfirmWicket });
    await open();
    await pick('Bowled');
    await confirmWicket();
    expect(screen.getByLabelText('Saving…')).toBeDisabled();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Saving…'));
    });
    expect(onConfirmWicket).toHaveBeenCalledTimes(1);
    await act(async () => finish('done'));
  });
});
