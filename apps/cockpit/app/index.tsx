import { Redirect } from 'expo-router';

import { useAuth } from '../src/lib/auth-context';
import { cockpitHomeRoute } from '../src/lib/cockpit-environment';

export default function Index(): React.ReactElement {
  const { status } = useAuth();
  return <Redirect href={status === 'authenticated' ? cockpitHomeRoute() : '/login'} />;
}
