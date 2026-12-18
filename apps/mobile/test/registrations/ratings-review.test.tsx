/**
 * Ratings review empty / list / non-manager cases for the Step 1b empty-state fix.
 */
import { BallType, RegistrationStatus, type RegistrationSummary, type TournamentDetail } from '@acc/types';
import { act, render, screen, waitFor } from '@testing-library/react-native';

import { setSearchParams } from '../mocks/expo-router';

jest.mock('@acc/api-client', () => {
  const actual = jest.requireActual('@acc/api-client');
  return {
    ...actual,
    getTournament: jest.fn(),
    listRegistrations: jest.fn(),
    updateRegistrationRatings: jest.fn(),
  };
});

jest.mock('../../src/lib/auth-context', () => require('../mocks/auth-context'));

jest.mock('../../src/components/ui/ScreenHeader', () => ({
  ScreenHeader: (): null => null,
}));

jest.mock('../../src/components/ui/Select', () => {
  const { Text } = require('react-native');
  return {
    Select: ({ label }: { label: string }): React.ReactElement => <Text>{label}</Text>,
  };
});

jest.mock('../../src/components/ui/RadioGroup', () => {
  const { Text } = require('react-native');
  return {
    RadioGroup: ({ label }: { label: string }): React.ReactElement => <Text>{label}</Text>,
  };
});

jest.mock('../../src/components/ui/Button', () => {
  const { Text } = require('react-native');
  return {
    Button: ({ label }: { label: string }): React.ReactElement => <Text>{label}</Text>,
  };
});

import { getTournament, listRegistrations } from '@acc/api-client';
import RegistrationRatingsReviewScreen from '../../app/registrations/[tournamentId]/_impl/ratings-review';

const getTournamentMock = getTournament as jest.MockedFunction<typeof getTournament>;
const listRegistrationsMock = listRegistrations as jest.MockedFunction<typeof listRegistrations>;

const MANAGE_COPY = 'Ratings can be adjusted from registration open until the verification deadline.';
const EMPTY_COPY = 'No registrations yet for this tournament.';

function tournament(overrides: Partial<TournamentDetail> = {}): TournamentDetail {
  const now = Date.now();
  return {
    id: 't1',
    name: 'Test Cup',
    year: 2026,
    ballType: BallType.Tennis,
    state: 'UPCOMING',
    type: 'CENTER',
    centerIds: [],
    centerNames: [],
    provinceId: null,
    provinceName: null,
    citySelection: null,
    posterUrl: null,
    locationAddress: null,
    latitude: null,
    longitude: null,
    venueTimezone: 'America/Toronto',
    createdAt: new Date(now - 7 * 86400000).toISOString(),
    dates: [],
    oversPerInnings: null,
    maxOversPerBowler: 4,
    numberOfTeams: 4,
    playersPerTeam: 11,
    substitutesAllowed: 2,
    format: 'LIMITED_OVERS',
    impactPlayerEnabled: false,
    videoRequired: false,
    videoUploadStartAt: null,
    videoUploadEndDate: null,
    youtubeUrl: null,
    // Open yesterday, auction next week → canManageRegistrationVerification = true.
    registrationOpenAt: new Date(now - 86400000).toISOString(),
    registrationCloseAt: new Date(now + 86400000).toISOString(),
    auctionAt: new Date(now + 7 * 86400000).toISOString(),
    feeFullTime: null,
    feePartTime: null,
    hasRegistrationWindow: true,
    registrationIsOpen: true,
    matchSchedulingFormat: null,
    groupCount: 0,
    activeMatchCount: 0,
    knockoutTeamCount: null,
    hasKnockoutBracket: false,
    canGenerateKnockout: false,
    groups: [],
    teams: [],
    myTeamId: null,
    registrationVerificationComplete: false,
    canViewRegisteredPlayersList: false,
    canViewFavouritePlayers: false,
    canRegisterForLeatherTournament: false,
    canRegisterForTennisTournament: false,
    ...overrides,
  } as TournamentDetail;
}

function registration(overrides: Partial<RegistrationSummary> = {}): RegistrationSummary {
  return {
    id: 'reg-1',
    tournamentId: 't1',
    userId: 'u1',
    centerId: 'c1',
    centerName: 'Toronto',
    status: RegistrationStatus.InWaitlist,
    firstName: 'Asha',
    lastName: 'Patel',
    mobileNumber: '+15555550100',
    profilePhotoUrl: null,
    battingStyle: null,
    battingRating: null,
    battingPosition: null,
    playerRole: null,
    bowlingStyle: null,
    bowlingType: null,
    bowlingRating: null,
    fieldingRating: null,
    fieldingPosition: null,
    playerType: null,
    isAvailable: null,
    availabilityNote: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

async function renderScreen(): Promise<void> {
  setSearchParams({ tournamentId: 't1' });
  render(<RegistrationRatingsReviewScreen />);
  await waitFor(() => expect(getTournamentMock).toHaveBeenCalled());
  await act(async () => {
    await Promise.resolve();
  });
}

describe('RegistrationRatingsReviewScreen', () => {
  beforeEach(() => {
    getTournamentMock.mockReset();
    listRegistrationsMock.mockReset();
  });

  it('manager + no rows → compact empty state', async () => {
    getTournamentMock.mockResolvedValue(tournament());
    listRegistrationsMock.mockResolvedValue([]);

    await renderScreen();

    expect(await screen.findByText(EMPTY_COPY)).toBeTruthy();
    expect(screen.queryByText(MANAGE_COPY)).toBeNull();
    expect(screen.queryByText('Asha Patel')).toBeNull();
  });

  it('manager + rows → list, no empty state', async () => {
    getTournamentMock.mockResolvedValue(tournament());
    listRegistrationsMock.mockResolvedValue([registration()]);

    await renderScreen();

    expect(await screen.findByText('Asha Patel')).toBeTruthy();
    expect(screen.queryByText(EMPTY_COPY)).toBeNull();
    expect(screen.queryByText(MANAGE_COPY)).toBeNull();
  });

  it('non-manager → manage-window copy only, no empty state and no rows UI', async () => {
    // Deadline already passed → canManageRegistrationVerification = false.
    getTournamentMock.mockResolvedValue(
      tournament({
        auctionAt: new Date(Date.now() - 86400000).toISOString(),
      }),
    );
    listRegistrationsMock.mockResolvedValue([registration()]);

    await renderScreen();

    expect(await screen.findByText(MANAGE_COPY)).toBeTruthy();
    expect(screen.queryByText(EMPTY_COPY)).toBeNull();
    expect(screen.queryByText('Asha Patel')).toBeNull();
    expect(screen.queryByText('Save ratings')).toBeNull();
  });
});
