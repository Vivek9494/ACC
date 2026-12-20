import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Pressable, Text, TextInput } from 'react-native';

import {
  HostedModal,
  ModalShell,
  ScoringModalHost,
} from '../../../../packages/scoring-ui/src/dialog/modal';
import {
  ConfirmModal,
  type ConfirmSheetRequest,
} from '../../../../packages/scoring-ui/src/confirm/ConfirmDialog';

/** jsdom never fires animationend; react-native-web's Modal handles Esc only after its fade-in ends. */
function finishModalFade(): void {
  act(() => {
    document.body.querySelectorAll('div').forEach((el) => fireEvent.animationEnd(el));
  });
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): React.ReactElement {
  return (
    <Pressable accessibilityRole="button" aria-selected={selected} onPress={onPress}>
      <Text>{label}</Text>
    </Pressable>
  );
}

/** A picker: Enter confirms only once something is selected. */
function Picker({
  onConfirm,
  onClose,
}: {
  onConfirm: (id: string) => void;
  onClose: () => void;
}): React.ReactElement {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <ModalShell
      visible
      onRequestClose={onClose}
      onSubmit={selected ? () => onConfirm(selected) : undefined}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}>
        <Text>✕</Text>
      </Pressable>
      {['Asha', 'Bala'].map((id) => (
        <Option key={id} label={id} selected={selected === id} onPress={() => setSelected(id)} />
      ))}
    </ModalShell>
  );
}

describe('ModalShell keyboard (react-native-web, real focus)', () => {
  it('Enter in the text field confirms (the card Pressable must not swallow it)', async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn();
    render(
      <ModalShell visible onRequestClose={jest.fn()} onSubmit={onSubmit}>
        <TextInput accessibilityLabel="Overs" defaultValue="20" />
      </ModalShell>,
    );
    const input = screen.getByLabelText('Overs');
    await waitFor(() => expect(document.activeElement).toBe(input));
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('opens with focus on the first option, never the backdrop or ✕', async () => {
    render(<Picker onConfirm={jest.fn()} onClose={jest.fn()} />);
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Asha'));
  });

  it('Enter with nothing selected selects the focused option and never closes', async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<Picker onConfirm={onConfirm} onClose={onClose} />);
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Asha'));
    await user.keyboard('{Enter}');
    expect(onClose).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Asha').closest('[aria-selected]')?.getAttribute('aria-selected')).toBe(
      'true',
    );
    await user.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledWith('Asha');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Enter on a focused plain button presses it instead of confirming', async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(<Picker onConfirm={onConfirm} onClose={onClose} />);
    await user.click(screen.getByText('Bala'));
    act(() => screen.getByLabelText('Close').focus());
    await user.keyboard('{Enter}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('without onSubmit (destructive) Enter only works on the focused red button', async () => {
    const user = userEvent.setup();
    const onDelete = jest.fn();
    render(
      <ModalShell visible onRequestClose={jest.fn()}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={jest.fn()}>
          <Text>Cancel</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="End Inning" onPress={onDelete}>
          <Text>End Inning</Text>
        </Pressable>
      </ModalShell>,
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Cancel')));
    await user.keyboard('{Enter}');
    expect(onDelete).not.toHaveBeenCalled();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText('End Inning'));
    await user.keyboard('{Enter}');
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('focus that lands on the backdrop (focus trap / another modal closing) moves into the card', async () => {
    render(<Picker onConfirm={jest.fn()} onClose={jest.fn()} />);
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Asha'));
    act(() => screen.getByLabelText('Dismiss').focus());
    expect(document.activeElement?.textContent).toBe('Asha');
  });

  it('Enter on the backdrop with nothing selected never dismisses (Next Bowler)', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    render(<Picker onConfirm={onConfirm} onClose={onClose} />);
    const backdrop = screen.getByLabelText('Dismiss');
    act(() => {
      fireEvent.keyDown(backdrop, { key: 'Enter' });
      fireEvent.keyUp(backdrop, { key: 'Enter' });
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('Esc closes once', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(<Picker onConfirm={jest.fn()} onClose={onClose} />);
    finishModalFade();
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Asha'));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Esc closes on the first press from inside a text field (Change Overs), before the fade ends', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    render(
      <ModalShell visible onRequestClose={onClose} onSubmit={jest.fn()}>
        <TextInput accessibilityLabel="Overs" defaultValue="20" />
      </ModalShell>,
    );
    const input = screen.getByLabelText('Overs');
    await waitFor(() => expect(document.activeElement).toBe(input));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a confirm-only dialog (Change Target notice, Short Run step 2) focuses its confirm button, never the card', async () => {
    const user = userEvent.setup();
    const onOk = jest.fn();
    render(
      <ModalShell visible onRequestClose={jest.fn()} onSubmit={onOk}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={jest.fn()}>
          <Text>✕</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={jest.fn()}>
          <Text>Back</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="OK" onPress={onOk}>
          <Text>OK</Text>
        </Pressable>
      </ModalShell>,
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('OK')));
    await user.keyboard('{Enter}');
    expect(onOk).toHaveBeenCalledTimes(1);
  });
});

function HostedDialog({
  label,
  open,
  onClose,
}: {
  label: string;
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  return (
    <HostedModal
      open={open}
      onRequestClose={onClose}
      content={
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onClose}>
          <Text>{label}</Text>
        </Pressable>
      }
    />
  );
}

/** Change Overs open; End Innings opens without closing it first (e.g. from a follow-up). */
function TwoDialogs(): React.ReactElement {
  const [overs, setOvers] = useState(true);
  const [end, setEnd] = useState(false);
  return (
    <ScoringModalHost>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="open end"
        onPress={() => setEnd(true)}
      >
        <Text>open end</Text>
      </Pressable>
      <HostedDialog label="Change Overs" open={overs} onClose={() => setOvers(false)} />
      <HostedDialog label="End Innings" open={end} onClose={() => setEnd(false)} />
    </ScoringModalHost>
  );
}

describe('ScoringModalHost', () => {
  it('never stacks: opening a dialog closes the one under it', async () => {
    render(<TwoDialogs />);
    expect(screen.getByLabelText('Change Overs')).toBeTruthy();
    act(() => fireEvent.click(screen.getByLabelText('open end')));
    await waitFor(() => expect(screen.getByLabelText('End Innings')).toBeTruthy());
    act(() => fireEvent.click(screen.getByLabelText('End Innings')));
    expect(screen.queryByLabelText('Change Overs')).toBeNull();
    expect(screen.queryByLabelText('End Innings')).toBeNull();
  });

  it('clears the content as soon as the dialog closes (no stale card after OK)', () => {
    render(<TwoDialogs />);
    act(() => fireEvent.click(screen.getByLabelText('Change Overs')));
    expect(screen.queryByText('Change Overs')).toBeNull();
  });

  it('the app-level Confirm (outer host) replaces a scoring dialog (nested host) instead of stacking', async () => {
    const onConfirm = jest.fn();
    function App(): React.ReactElement {
      const [overs, setOvers] = useState(true);
      const [request, setRequest] = useState<ConfirmSheetRequest | null>(null);
      return (
        <ScoringModalHost>
          <ScoringModalHost>
            <HostedDialog label="Change Overs" open={overs} onClose={() => setOvers(false)} />
          </ScoringModalHost>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="ask"
            onPress={() => setRequest({ title: 'Reset match?', onConfirm })}
          >
            <Text>ask</Text>
          </Pressable>
          <ConfirmModal request={request} onDismiss={() => setRequest(null)} />
        </ScoringModalHost>
      );
    }
    render(<App />);
    expect(screen.getByLabelText('Change Overs')).toBeTruthy();
    act(() => fireEvent.click(screen.getByLabelText('ask')));
    await waitFor(() => expect(screen.getByText('Reset match?')).toBeTruthy());
    expect(screen.queryByLabelText('Change Overs')).toBeNull();
    expect(document.querySelectorAll('[aria-modal="true"]').length).toBeLessThanOrEqual(1);
  });
});
