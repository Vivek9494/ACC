/** Hamburger menu in real DOM (react-native-web in jsdom): order, submenus, ARIA, Escape, close-on-action. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CockpitLayoutControls } from '../../src/components/scoring/cockpit/cockpit-layout';
import {
  CockpitLayoutMenu,
  type CockpitMenuActions,
} from '../../src/components/scoring/cockpit/CockpitLayoutMenu';

function controls(): CockpitLayoutControls {
  return {
    layout: { hidden: ['wagon'], rects: null },
    isAvailable: (id) => id !== 'obs',
    isVisible: (id) => id !== 'obs' && id !== 'wagon',
    hide: jest.fn(),
    show: jest.fn(),
    reset: jest.fn(),
    saveRects: jest.fn(),
  };
}

function actions(): CockpitMenuActions {
  return {
    matches: [
      { key: 'start-over', label: 'Start Over', onPress: jest.fn(), destructive: true },
      { key: 'new-match', label: 'New Match', onPress: jest.fn() },
    ],
    overlay: [{ key: 'classic', label: 'Classic', onPress: jest.fn(), checked: true }],
    onOpenObsSettings: jest.fn(),
    onOpenSettings: jest.fn(),
  };
}

async function openMenu(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  const trigger = screen.getByRole('button', { name: 'Cockpit menu' });
  await user.click(trigger);
  return trigger;
}

const menuGone = () => waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

it('lists header actions in order, with Logout last', async () => {
  const user = userEvent.setup();
  render(<CockpitLayoutMenu layout={controls()} actions={actions()} onLogout={jest.fn()} />);

  const trigger = await openMenu(user);
  expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual([
    'Matches',
    'Overlay',
    'OBS Settings',
    'Settings',
    'View',
    'Logout',
  ]);
  expect(screen.getByRole('menuitem', { name: 'Matches' }).getAttribute('aria-haspopup')).toBe('menu');
});

it('submenu items and actions run the shared handlers and close the menu', async () => {
  const user = userEvent.setup();
  const a = actions();
  const onLogout = jest.fn();
  render(<CockpitLayoutMenu layout={controls()} actions={a} onLogout={onLogout} />);

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'Matches' }));
  await user.click(screen.getByRole('menuitem', { name: 'New Match' }));
  expect(a.matches?.[1]?.onPress).toHaveBeenCalledTimes(1);
  await menuGone();

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'Settings' }));
  expect(a.onOpenSettings).toHaveBeenCalledTimes(1);
  await menuGone();

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'OBS Settings' }));
  expect(a.onOpenObsSettings).toHaveBeenCalledTimes(1);
  await menuGone();

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'Logout' }));
  expect(onLogout).toHaveBeenCalledTimes(1);
  await menuGone();
});

it('View lists every card, toggles visibility, and Reset layout closes the menu', async () => {
  const user = userEvent.setup();
  const layout = controls();
  render(<CockpitLayoutMenu layout={layout} actions={actions()} onLogout={jest.fn()} />);

  await openMenu(user);
  await user.click(screen.getByRole('menuitem', { name: 'View' }));
  expect(screen.getAllByRole('checkbox').map((el) => el.getAttribute('aria-label'))).toEqual([
    'Score Summary & Play Control',
    'Scoring',
    'Ball by Ball',
    'Broadcast / OBS',
    'Main Scoreboard',
    'Overlay Control',
    'Wagon Wheel',
    'Scorecard',
  ]);
  // No OBS bridge outside Electron: listed but disabled.
  expect(screen.getByRole('checkbox', { name: 'Broadcast / OBS' }).getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByRole('checkbox', { name: 'Wagon Wheel' }).getAttribute('aria-checked')).toBe('false');
  await user.click(screen.getByRole('checkbox', { name: 'Wagon Wheel' }));
  expect(layout.show).toHaveBeenCalledWith('wagon');
  await user.click(screen.getByRole('checkbox', { name: 'Ball by Ball' }));
  expect(layout.hide).toHaveBeenCalledWith('balls');
  await user.click(screen.getByRole('menuitem', { name: /Reset layout/ }));
  expect(layout.reset).toHaveBeenCalled();
  await menuGone();
});

it('closes on Escape', async () => {
  const user = userEvent.setup();
  render(<CockpitLayoutMenu layout={controls()} actions={actions()} onLogout={jest.fn()} />);
  await openMenu(user);
  // RN-web Modal listens for Escape once its fade-in ends; jsdom never fires animationend.
  let node: HTMLElement | null = screen.getByRole('menu');
  for (; node; node = node.parentElement) fireEvent.animationEnd(node);
  await user.keyboard('{Escape}');
  await menuGone();
});
