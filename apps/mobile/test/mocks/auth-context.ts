/**
 * Mock for src/lib/auth-context — an already-authenticated session. Opt in per test file:
 *   jest.mock('<path>/src/lib/auth-context', () => require('<path>/test/mocks/auth-context'));
 */
import { UserRole, type AuthUser } from '@acc/types';
import type { ReactNode } from 'react';

type RealAuth = typeof import('../../src/lib/auth-context');
type AuthValue = ReturnType<RealAuth['useAuth']>;

export const TEST_SCORER: AuthUser = {
  id: 'user-scorer',
  firstName: 'Test',
  lastName: 'Scorer',
  mobileNumber: '4165550100',
  email: 'scorer@example.com',
  centerId: 'center-1',
  provinceId: 'province-1',
  provinceName: 'Ontario',
  jerseyNumber: 7,
  profilePhotoUrl: null,
  role: UserRole.Player,
  isActive: true,
};

const noop = (): Promise<void> => Promise.resolve();

export function authenticatedValue(user: AuthUser = TEST_SCORER): AuthValue {
  return {
    status: 'authenticated',
    user,
    isAuthReady: true,
    isLoading: false,
    userFromServer: true,
    whenAuthReady: noop,
    signIn: noop,
    register: noop,
    signOut: noop,
    endSession: noop,
    clearCredentials: noop,
    markUnauthenticated: () => undefined,
    applyProfileUpdate: () => undefined,
    refreshUser: noop,
    clearMustChangePassword: () => undefined,
  };
}

export const useAuth = jest.fn<AuthValue, []>(() => authenticatedValue());

export function AuthProvider({ children }: { children: ReactNode }): ReactNode {
  return children;
}
