import { render, screen } from '@testing-library/react-native';

import NotFoundScreen from '../../app/+not-found';

const mockRoute = { pathname: '/tournaments', status: 'unauthenticated' };

jest.mock('expo-router', () => ({
  ...jest.requireActual('../mocks/expo-router'),
  usePathname: () => mockRoute.pathname,
}));
jest.mock('../../src/lib/auth-context', () => ({
  useAuth: () => ({ status: mockRoute.status }),
}));

describe('+not-found', () => {
  it.each(['loading', 'unauthenticated', 'authenticated'])(
    'an old mobile path never renders "Page not found" (%s)',
    (status) => {
      mockRoute.pathname = '/tournaments';
      mockRoute.status = status;
      render(<NotFoundScreen />);
      expect(screen.queryByText('Page not found')).toBeNull();
    },
  );

  it('an unknown path shows "Page not found"', () => {
    mockRoute.pathname = '/zzz-nope';
    mockRoute.status = 'unauthenticated';
    render(<NotFoundScreen />);
    expect(screen.getByText('Page not found')).toBeTruthy();
  });
});
