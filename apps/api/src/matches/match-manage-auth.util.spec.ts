import { MatchState, Permission, UserRole, type AuthUser } from '@acc/types';

import {
  assertCanManageUpcomingMatch,
  MATCH_EDIT_OWN_TEAM_FORBIDDEN_MESSAGE,
  MATCH_EDIT_SCHEDULED_ONLY_MESSAGE,
} from './match-manage-auth.util';
import type { PermissionService } from '../authz/permission.service';
import type { PrismaService } from '../prisma/prisma.service';

const adminActor: AuthUser = {
  id: 'admin-1',
  firstName: 'Ada',
  lastName: 'Min',
  mobileNumber: '+15555551001',
  email: 'admin@acc.local',
  centerId: 'center-A',
  provinceId: null,
  provinceName: null,
  jerseyNumber: 1,
  profilePhotoUrl: null,
  role: UserRole.Admin,
  isActive: true,
  teamLeadAssignments: [],
};

const captainActor: AuthUser = {
  ...adminActor,
  id: 'captain-1',
  role: UserRole.Captain,
  teamLeadAssignments: [
    {
      role: UserRole.Captain,
      tournamentId: 'tour-1',
      teamId: 'team-a',
    },
  ],
};

function allowAll(): PermissionService {
  return { check: jest.fn().mockResolvedValue(true) } as unknown as PermissionService;
}

function prismaWithCaptainLead(leads: boolean): PrismaService {
  return {
    roleAssignment: {
      findFirst: jest.fn().mockResolvedValue(leads ? { id: 'ra-1' } : null),
    },
  } as unknown as PrismaService;
}

function matchIn(
  state: MatchState,
  bracketId: string | null = null,
  homeTeamId: string | null = 'team-a',
  awayTeamId: string | null = 'team-b',
) {
  return {
    id: 'match-1',
    tournamentId: 'tour-1',
    state,
    bracketId,
    homeTeamId,
    awayTeamId,
  };
}

describe('assertCanManageUpcomingMatch', () => {
  describe('delete eligibility by state (organizer)', () => {
    it.each([
      MatchState.Scheduled,
      MatchState.Delayed,
      MatchState.PlayingXiLocked,
      MatchState.TossCompleted,
      MatchState.Completed,
      MatchState.NoResult,
      MatchState.Cancelled,
    ])('allows deleting a %s match', async (state) => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(false),
          adminActor,
          matchIn(state),
          Permission.DELETE_MATCH,
        ),
      ).resolves.toBeUndefined();
    });

    it.each([MatchState.Live, MatchState.RainInterrupted, MatchState.ScorecardLocked])(
      'blocks deleting a %s match',
      async (state) => {
        await expect(
          assertCanManageUpcomingMatch(
            allowAll(),
            prismaWithCaptainLead(false),
            adminActor,
            matchIn(state),
            Permission.DELETE_MATCH,
          ),
        ).rejects.toMatchObject({
          response: {
            message: 'Only upcoming, completed, no-result, or cancelled matches can be deleted',
          },
        });
      },
    );
  });

  describe('knockout matches', () => {
    it.each([MatchState.Scheduled, MatchState.Completed, MatchState.NoResult])(
      'blocks deleting a %s match that belongs to a bracket',
      async (state) => {
        await expect(
          assertCanManageUpcomingMatch(
            allowAll(),
            prismaWithCaptainLead(false),
            adminActor,
            matchIn(state, 'bracket-1'),
            Permission.DELETE_MATCH,
          ),
        ).rejects.toMatchObject({
          response: { message: "Knockout matches can't be deleted" },
        });
      },
    );

    it('does not block editing a knockout fixture that is still upcoming', async () => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(false),
          adminActor,
          matchIn(MatchState.Scheduled, 'bracket-1'),
          Permission.EDIT_MATCH,
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe('edit eligibility is unchanged by the widened delete window', () => {
    it.each([MatchState.Completed, MatchState.NoResult, MatchState.ScorecardLocked])(
      'still blocks editing a %s match',
      async (state) => {
        await expect(
          assertCanManageUpcomingMatch(
            allowAll(),
            prismaWithCaptainLead(false),
            adminActor,
            matchIn(state),
            Permission.EDIT_MATCH,
          ),
        ).rejects.toMatchObject({
          response: { message: 'Only upcoming matches can be edited' },
        });
      },
    );
  });

  it('rejects an organizer without the permission even on an eligible match', async () => {
    const permissions = {
      check: jest.fn().mockResolvedValue(false),
    } as unknown as PermissionService;

    await expect(
      assertCanManageUpcomingMatch(
        permissions,
        prismaWithCaptainLead(false),
        adminActor,
        matchIn(MatchState.Completed),
        Permission.DELETE_MATCH,
      ),
    ).rejects.toMatchObject({
      response: { message: 'You do not have permission to perform this action' },
    });
  });

  describe('captain / vice-captain Scheduled-only path', () => {
    it('allows editing a Scheduled match when the actor leads a match team', async () => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(true),
          captainActor,
          matchIn(MatchState.Scheduled),
          Permission.EDIT_MATCH,
        ),
      ).resolves.toBeUndefined();
    });

    it.each([
      MatchState.Delayed,
      MatchState.Live,
      MatchState.RainInterrupted,
      MatchState.Completed,
      MatchState.Cancelled,
    ])('blocks captain editing a %s match', async (state) => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(true),
          captainActor,
          matchIn(state),
          Permission.EDIT_MATCH,
        ),
      ).rejects.toMatchObject({
        response: { message: MATCH_EDIT_SCHEDULED_ONLY_MESSAGE },
      });
    });

    it('blocks captain deleting a Completed match even when organizers may', async () => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(true),
          captainActor,
          matchIn(MatchState.Completed),
          Permission.DELETE_MATCH,
        ),
      ).rejects.toMatchObject({
        response: { message: MATCH_EDIT_SCHEDULED_ONLY_MESSAGE },
      });
    });

    it('rejects when the captain is not on either match team', async () => {
      await expect(
        assertCanManageUpcomingMatch(
          allowAll(),
          prismaWithCaptainLead(false),
          captainActor,
          matchIn(MatchState.Scheduled),
          Permission.EDIT_MATCH,
        ),
      ).rejects.toMatchObject({
        response: { message: MATCH_EDIT_OWN_TEAM_FORBIDDEN_MESSAGE },
      });
    });
  });
});
