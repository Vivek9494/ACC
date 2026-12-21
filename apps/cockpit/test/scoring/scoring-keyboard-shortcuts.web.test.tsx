import { fireEvent, renderHook } from '@testing-library/react';

import {
  useScoringKeyboardShortcuts,
  type ScoringKeyboardShortcutHandlers,
} from '../../src/hooks/useScoringKeyboardShortcuts';

function setup(enabled = true): Omit<ScoringKeyboardShortcutHandlers, 'enabled'> {
  const handlers = {
    onRuns: jest.fn(),
    onWicket: jest.fn(),
    onWide: jest.fn(),
    onNoBall: jest.fn(),
    onLegBye: jest.fn(),
    onBye: jest.fn(),
    onUndo: jest.fn(),
    onEndBall: jest.fn(),
  };
  renderHook(() => useScoringKeyboardShortcuts({ enabled, ...handlers }));
  return handlers;
}

const press = (key: string, init: KeyboardEventInit = {}): void => {
  fireEvent.keyDown(window, { key, ...init });
};

describe('scoring keyboard shortcuts', () => {
  it.each([
    ['0', 0, false],
    ['1', 1, false],
    ['2', 2, false],
    ['3', 3, false],
    ['4', 4, true],
    ['6', 6, true],
  ])('digit %s records %i run(s), boundary %s', (key, runs, boundary) => {
    const h = setup();
    press(key);
    expect(h.onRuns).toHaveBeenCalledTimes(1);
    expect(h.onRuns).toHaveBeenCalledWith(runs, boundary);
  });

  it('5 is not bound', () => {
    const h = setup();
    press('5');
    expect(h.onRuns).not.toHaveBeenCalled();
  });

  it.each([
    ['w', 'onWide'],
    ['W', 'onWide'],
    ['n', 'onNoBall'],
    ['N', 'onNoBall'],
    ['b', 'onBye'],
    ['B', 'onBye'],
    ['l', 'onLegBye'],
    ['L', 'onLegBye'],
    ['p', 'onWicket'],
    ['P', 'onWicket'],
    ['Backspace', 'onUndo'],
    ['Enter', 'onEndBall'],
  ] as const)('%s calls %s only', (key, handler) => {
    const h = setup();
    press(key);
    expect(h[handler]).toHaveBeenCalledTimes(1);
    for (const [name, fn] of Object.entries(h)) {
      if (name !== handler) expect(fn).not.toHaveBeenCalled();
    }
  });

  it('does nothing while disabled', () => {
    const h = setup(false);
    press('2');
    press('3');
    press('w');
    expect(h.onRuns).not.toHaveBeenCalled();
    expect(h.onWide).not.toHaveBeenCalled();
  });

  it('ignores keys with Ctrl / Cmd / Alt', () => {
    const h = setup();
    press('2', { ctrlKey: true });
    press('3', { metaKey: true });
    press('4', { altKey: true });
    expect(h.onRuns).not.toHaveBeenCalled();
  });

  it('ignores typing in a text field', () => {
    const h = setup();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: '2' });
    fireEvent.keyDown(input, { key: '3' });
    expect(h.onRuns).not.toHaveBeenCalled();
    input.remove();
  });
});
