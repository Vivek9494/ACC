import type { RegistrationStatus } from '@acc/types';

/** `from` route param: Add Player opened from Registered Players. */
export const REGISTERED_PLAYERS_ORIGIN = 'registered-players';

export interface RegisteredPlayerAdded {
  tournamentId: string;
  playerName: string;
  status: RegistrationStatus;
}

let pending: RegisteredPlayerAdded | null = null;

/** Add Player form → Registered Players hand-off, consumed once on return. */
export function setRegisteredPlayerAdded(result: RegisteredPlayerAdded): void {
  pending = result;
}

export function takeRegisteredPlayerAdded(tournamentId: string): RegisteredPlayerAdded | null {
  if (pending?.tournamentId !== tournamentId) {
    return null;
  }
  const result = pending;
  pending = null;
  return result;
}
