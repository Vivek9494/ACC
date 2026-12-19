/**
 * @jest-environment jsdom
 *
 * Cockpit modal keyboard rules, through the real window keydown handler (web path):
 * Enter confirms safe dialogs from the default focus, never destructive ones —
 * those only confirm from their own (focused) red button.
 */
import {
  ChangeTargetModal,
  ConfirmModal,
  EndInningsConfirmModal,
  type DialogHandle,
} from '@acc/scoring-ui';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createRef } from 'react';
import { Platform } from 'react-native';

const realOS = Platform.OS;

beforeAll(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });
});

afterAll(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => realOS });
});

/** Enter with focus on the card / body (the default for every modal). */
function pressEnter(): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

/** Enter while a button has focus: the dialog leaves it to the button itself. */
function pressEnterOnButton(): void {
  const button = document.createElement('div');
  button.setAttribute('role', 'button');
  document.body.appendChild(button);
  act(() => {
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  button.remove();
}

describe('End Innings (destructive)', () => {
  it('Enter with default focus does nothing; the focused red button confirms', () => {
    const ref = createRef<DialogHandle>();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(<EndInningsConfirmModal ref={ref} onCancel={onCancel} onConfirm={onConfirm} />);
    act(() => ref.current?.present());

    pressEnter();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('End Inning?')).toBeTruthy();

    // Tab onto End Inning, then Enter: the button handles it (react-native-web press).
    pressEnterOnButton();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('End Inning'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('Confirm', () => {
  it('destructive: Enter does nothing', () => {
    const onConfirm = jest.fn();
    const onDismiss = jest.fn();
    render(
      <ConfirmModal
        request={{
          title: 'Delete match?',
          confirmLabel: 'Delete',
          confirmVariant: 'destructive',
          onConfirm,
        }}
        onDismiss={onDismiss}
      />,
    );
    pressEnter();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('non-destructive: Enter confirms', async () => {
    const onConfirm = jest.fn();
    const onDismiss = jest.fn();
    render(<ConfirmModal request={{ title: 'Save?', onConfirm }} onDismiss={onDismiss} />);
    pressEnter();
    await act(async () => {
      await Promise.resolve();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('Change Target (safe)', () => {
  it('Enter confirms from the default focus', () => {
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
    act(() => ref.current?.present());
    pressEnter();
    expect(onConfirm).toHaveBeenCalledWith(150);
  });
});
