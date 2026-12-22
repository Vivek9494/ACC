import { BallType, Permission, UserRole, type AuthUser } from '@acc/types';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuditService } from '../audit/audit.service';
import type { PermissionService } from '../authz/permission.service';
import type { PlayerMomStatsService } from '../player-stats/player-mom-stats.service';
import type { PlayerStatsService } from '../player-stats/player-stats.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RedisService } from '../redis/redis.service';
import type { SmsProvider } from '../sms/sms-provider';
import type { MediaUrlResolver } from '../storage/media-url.resolver';
import type { S3StorageService } from '../storage/s3-storage.service';
import { ProfileService } from './profile.service';

describe('ProfileService.getRegisteredPlayerStats', () => {
  const actor = { id: 'captain-1', role: UserRole.Player } as AuthUser;
  let prisma: {
    registration: { findUnique: jest.Mock; findFirst: jest.Mock };
    user: { findUniqueOrThrow: jest.Mock };
    roleAssignment: { findMany: jest.Mock };
  };
  let permissions: { check: jest.Mock };
  let service: ProfileService;

  beforeEach(() => {
    prisma = {
      registration: {
        findUnique: jest.fn().mockResolvedValue({ id: 'reg-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          firstName: 'Bhargav',
          lastName: 'Ahir',
          profilePhotoUrl: null,
          center: { name: 'Etobicoke' },
        }),
      },
      roleAssignment: { findMany: jest.fn().mockResolvedValue([]) },
    };
    permissions = { check: jest.fn().mockResolvedValue(true) };
    const career = { matches: 0, stumpings: 0 };
    const playerStats = {
      buildCareerStats: jest.fn().mockResolvedValue({ career, byYear: [], byTournament: [] }),
      hasLeatherParticipation: jest.fn().mockResolvedValue(false),
    };
    const playerMomStats = { buildSummary: jest.fn().mockResolvedValue({ count: 0 }) };
    const mediaUrls = { resolveReadUrl: jest.fn(async (value: string | null) => value) };

    service = new ProfileService(
      prisma as unknown as PrismaService,
      {} as RedisService,
      {} as S3StorageService,
      mediaUrls as unknown as MediaUrlResolver,
      {} as AuditService,
      {} as SmsProvider,
      playerStats as unknown as PlayerStatsService,
      playerMomStats as unknown as PlayerMomStatsService,
      permissions as unknown as PermissionService,
    );
  });

  it('returns the registrant career stats when the actor may view registered players', async () => {
    const view = await service.getRegisteredPlayerStats(actor, 'tour-1', 'player-1', BallType.Tennis);

    expect(prisma.registration.findUnique).toHaveBeenCalledWith({
      where: { tournamentId_userId: { tournamentId: 'tour-1', userId: 'player-1' } },
      select: { id: true },
    });
    expect(permissions.check).toHaveBeenCalledWith(
      Permission.VIEW_VERIFIED_REGISTERED_PLAYERS,
      actor,
      { registrationId: 'reg-1' },
    );
    expect(view.firstName).toBe('Bhargav');
    expect(view.ballType).toBe(BallType.Tennis);
  });

  it('404s when the player is not registered in the tournament', async () => {
    prisma.registration.findUnique.mockResolvedValue(null);

    await expect(
      service.getRegisteredPlayerStats(actor, 'tour-1', 'player-1', BallType.Tennis),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(permissions.check).not.toHaveBeenCalled();
  });

  it('403s when the actor lacks the registered-players permission', async () => {
    permissions.check.mockResolvedValue(false);

    await expect(
      service.getRegisteredPlayerStats(actor, 'tour-1', 'player-1', BallType.Tennis),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});
