import { useRouter } from 'expo-router';

import { useAuth } from '../../../lib/auth-context';
import { confirmActionAlert } from '../../../lib/confirm-action-alert';

/** Cockpit logout (hamburger menu): confirm, sign out, and return to the /login gate. */
export function useCockpitLogout(): () => void {
  const router = useRouter();
  const { signOut } = useAuth();

  return () =>
    confirmActionAlert({
      title: 'Log out?',
      message: 'The next scorer will need to sign in.',
      confirmLabel: 'Log Out',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        await signOut();
        router.replace('/login');
      },
    });
}
