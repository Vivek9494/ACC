import { RegistrationStatus } from '@acc/types';

import {
  setRegisteredPlayerAdded,
  takeRegisteredPlayerAdded,
} from '../../src/lib/registered-player-added';

describe('registered player added hand-off', () => {
  it('is consumed once, only by the same tournament', () => {
    setRegisteredPlayerAdded({
      tournamentId: 't1',
      playerName: 'Raj Patel',
      status: RegistrationStatus.InWaitlist,
    });

    expect(takeRegisteredPlayerAdded('t2')).toBeNull();
    expect(takeRegisteredPlayerAdded('t1')).toEqual({
      tournamentId: 't1',
      playerName: 'Raj Patel',
      status: RegistrationStatus.InWaitlist,
    });
    expect(takeRegisteredPlayerAdded('t1')).toBeNull();
  });
});
