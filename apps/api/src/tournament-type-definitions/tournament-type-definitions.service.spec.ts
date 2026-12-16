import { type AuthUser, BallType, UserRole } from '@acc/types';

import { TournamentTypeDefinitionsService } from './tournament-type-definitions.service';

const admin: AuthUser = {
  id: 'admin-1',
  firstName: 'Platform',
  lastName: 'Admin',
  mobileNumber: '+15555550001',
  email: 'admin@acc.local',
  centerId: 'center-1',
  provinceId: null,
  provinceName: null,
  jerseyNumber: 0,
  profilePhotoUrl: null,
  role: UserRole.Admin,
  isActive: true,
};

describe('TournamentTypeDefinitionsService', () => {
  let prisma: {
    tournamentTypeDefinition: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    tournamentTypeDefinitionCenter: {
      deleteMany: jest.Mock;
      createMany: jest.Mock;
    };
    tournament: { findMany: jest.Mock; count: jest.Mock };
    tournamentCenter: {
      deleteMany: jest.Mock;
      createMany: jest.Mock;
    };
    province: { findUnique: jest.Mock };
    center: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: TournamentTypeDefinitionsService;
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      tournamentTypeDefinition: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      tournamentTypeDefinitionCenter: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      tournament: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      tournamentCenter: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      province: { findUnique: jest.fn() },
      center: { findMany: jest.fn() },
      $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new TournamentTypeDefinitionsService(prisma as never, audit as never);
  });

  it('creates an APL type and resyncs existing APL tournament centers', async () => {
    prisma.province.findUnique.mockResolvedValue({ id: 'prov-1', isActive: true });
    prisma.tournamentTypeDefinition.findFirst.mockResolvedValue(null);
    prisma.center.findMany.mockResolvedValue([{ id: 'c1' }, { id: 'c2' }]);
    prisma.tournament.findMany.mockResolvedValue([{ id: 'apl-tour-1' }]);
    prisma.tournamentTypeDefinition.create.mockResolvedValue({
      id: 'def-1',
      code: 'APL',
      name: 'APL',
      provinceId: 'prov-1',
      ballType: BallType.Tennis,
      formatConfig: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      province: { name: 'Ontario' },
      centerLinks: [
        { centerId: 'c1', center: { id: 'c1', name: 'North York' } },
        { centerId: 'c2', center: { id: 'c2', name: 'Etobicoke' } },
      ],
      _count: { centerLinks: 2 },
    });

    const result = await service.create(admin, {
      name: 'APL',
      provinceId: 'prov-1',
      ballType: BallType.Tennis,
      centerIds: ['c1', 'c2'],
    });

    expect(result.code).toBe('APL');
    expect(result.centerIds).toEqual(['c1', 'c2']);
    expect(prisma.tournamentCenter.deleteMany).toHaveBeenCalledWith({
      where: { tournamentId: 'apl-tour-1' },
    });
    expect(prisma.tournamentCenter.createMany).toHaveBeenCalledWith({
      data: [
        { tournamentId: 'apl-tour-1', centerId: 'c1' },
        { tournamentId: 'apl-tour-1', centerId: 'c2' },
      ],
      skipDuplicates: true,
    });
  });

  it('lists catalog entries for a province with center ids', async () => {
    prisma.province.findUnique.mockResolvedValue({ id: 'prov-1', isActive: true });
    prisma.tournamentTypeDefinition.findMany.mockResolvedValue([
      {
        id: 'def-apll',
        code: 'APLL',
        name: 'APLL',
        provinceId: 'prov-bc',
        ballType: BallType.Tennis,
        centerLinks: [{ centerId: 'c1' }, { centerId: 'c2' }],
      },
    ]);

    await expect(
      service.listCatalogForProvince('prov-bc', BallType.Tennis),
    ).resolves.toEqual([
      {
        id: 'def-apll',
        code: 'APLL',
        name: 'APLL',
        provinceId: 'prov-bc',
        ballType: BallType.Tennis,
        centerIds: ['c1', 'c2'],
      },
    ]);
  });

  it('findActiveAplForProvince returns null when undefined', async () => {
    prisma.tournamentTypeDefinition.findFirst.mockResolvedValue(null);
    await expect(service.findActiveAplForProvince('prov-1')).resolves.toBeNull();
  });

  it('findActiveAplForProvince returns center ids', async () => {
    prisma.tournamentTypeDefinition.findFirst.mockResolvedValue({
      centerLinks: [{ centerId: 'c1' }, { centerId: 'c2' }],
    });
    await expect(service.findActiveAplForProvince('prov-1')).resolves.toEqual({
      centerIds: ['c1', 'c2'],
    });
  });

  it('softDelete blocks when APL tournaments use the type', async () => {
    prisma.tournamentTypeDefinition.findFirst.mockResolvedValue({
      id: 'def-apl',
      code: 'APL',
      name: 'APL',
      provinceId: 'prov-1',
      ballType: BallType.Tennis,
      centerLinks: [{ centerId: 'c1', center: { id: 'c1', name: 'North' } }],
      _count: { centerLinks: 1 },
      province: { name: 'Ontario' },
      createdAt: new Date(),
      updatedAt: new Date(),
      formatConfig: null,
    });
    prisma.tournament.count.mockResolvedValue(2);

    await expect(service.softDelete(admin, 'def-apl')).rejects.toMatchObject({
      response: {
        message: "Can't delete — 2 tournaments use this type.",
      },
    });
    expect(prisma.tournamentTypeDefinition.update).not.toHaveBeenCalled();
  });

  it('softDelete soft-deletes unused non-APL types', async () => {
    prisma.tournamentTypeDefinition.findFirst.mockResolvedValue({
      id: 'def-apll',
      code: 'APLL',
      name: 'APLL',
      provinceId: 'prov-1',
      ballType: BallType.Tennis,
      centerLinks: [
        { centerId: 'c1', center: { id: 'c1', name: 'North' } },
        { centerId: 'c2', center: { id: 'c2', name: 'South' } },
      ],
      _count: { centerLinks: 2 },
      province: { name: 'Ontario' },
      createdAt: new Date(),
      updatedAt: new Date(),
      formatConfig: null,
    });
    prisma.tournament.findMany.mockResolvedValue([
      { centerLinks: [{ centerId: 'c9' }] },
    ]);
    prisma.tournamentTypeDefinition.update.mockResolvedValue({});

    await service.softDelete(admin, 'def-apll');

    expect(prisma.tournamentTypeDefinition.update).toHaveBeenCalledWith({
      where: { id: 'def-apll' },
      data: { isDeleted: true, deletedAt: expect.any(Date) },
    });
    expect(audit.record).toHaveBeenCalled();
  });
});
