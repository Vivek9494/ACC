/**
 * Mock for src/lib/desktop-layout — the viewport width is set by the test, not the DOM.
 *   jest.mock('<path>/src/lib/desktop-layout', () => require('<path>/test/mocks/desktop-layout'));
 */
type RealLayout = typeof import('../../src/lib/desktop-layout');

const actual = jest.requireActual<RealLayout>('../../src/lib/desktop-layout');

export const DESKTOP_BREAKPOINT_PX = actual.DESKTOP_BREAKPOINT_PX;
export const TABLET_BREAKPOINT_PX = actual.TABLET_BREAKPOINT_PX;
export const COCKPIT_MAX_WIDTH_PX = actual.COCKPIT_MAX_WIDTH_PX;

let viewportWidth = 390;

export function setViewportWidth(width: number): void {
  viewportWidth = width;
}

export function useDesktopLayout(): ReturnType<RealLayout['useDesktopLayout']> {
  return {
    width: viewportWidth,
    height: 900,
    isDesktop: viewportWidth >= DESKTOP_BREAKPOINT_PX,
    isTabletOrWider: viewportWidth >= TABLET_BREAKPOINT_PX,
  };
}
