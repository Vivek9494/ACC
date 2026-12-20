import 'reflect-metadata';

import {
  type AuthUser,
  DeliveryType,
  DismissalType,
  Permission,
  PREVIOUS_OVER_BOWLER_MESSAGE,
  STALE_SCORECARD_ERROR,
} from '@acc/types';
import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';

import { REQUIRE_PERMISSION_KEY } from '../authz/require-permission.decorator';
import { ScorecardDisplayBuilder } from './scorecard-display.builder';
import { ScorecardReader } from './scorecard-reader';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';

/** Wires a ScoringService over the in-memory prisma mock with no-op deps. */
function makeService(
  prisma: unknown,
  audit: { record: (...args: unknown[]) => Promise<void> } = { record: async () => undefined },
): ScoringService {
  const displayBuilder = new ScorecardDisplayBuilder(prisma as never);
  const reader = new ScorecardReader(prisma as never, displayBuilder);
  const live = { publish: async () => undefined } as never;
  const confirmation = { evaluateAutoConfirm: async () => undefined } as never;
  const tennisScoringAuth = { assertCanEnterScoringSession: async () => undefined } as never;
  const statsInvalidation = { invalidateMatchAggregates: async () => undefined } as never;
  return new ScoringService(
    prisma as never,
    live,
    reader,
    audit as never,
    confirmation,
    { generateForCompletedMatch: jest.fn() } as never,
    tennisScoringAuth,
    statsInvalidation,
  );
}

const scorer: AuthUser = {
  id: 'scorer-1',
  firstName: 'Score',
  lastName: 'Keeper',
  mobileNumber: '+15555550000',
  email: 's@acc.local',
  centerId: 'c1',
  provinceId: null,
  provinceName: null,
  jerseyNumber: 1,
  profilePhotoUrl: null,
  role: 'PLAYER' as AuthUser['role'],
  isActive: true,
};

interface Row {
  [key: string]: unknown;
}

function makeDb() {
  const matches = new Map<string, Row>();
  const innings = new Map<string, Row>();
  const deliveries = new Map<string, Row>();
  let counter = 0;
  const newId = (p: string): string => `${p}-${++counter}`;

  const loadMatch = async ({
    where,
    include,
    select,
  }: {
    where: { id: string };
    include?: { homeTeam?: unknown; awayTeam?: unknown };
    select?: unknown;
  }) => {
    const m = matches.get(where.id);
    if (!m) return null;
    if (select) {
      return {
        id: m.id,
        homeTeamId: m.homeTeamId ?? 'home',
        awayTeamId: m.awayTeamId ?? 'away',
        externalOpponentName: m.externalOpponentName ?? null,
        homeTeam: { id: m.homeTeamId ?? 'home', name: 'Home', logoUrl: null },
        awayTeam: { id: m.awayTeamId ?? 'away', name: 'Away', logoUrl: null },
        squads: [],
        externalPlayers: [],
        tournament: { ballType: m.ballType ?? 'TENNIS' },
      };
    }
    if (include?.homeTeam || include?.awayTeam) {
      return {
        ...m,
        homeTeam: { id: m.homeTeamId ?? 'home', name: 'Home' },
        awayTeam: { id: m.awayTeamId ?? 'away', name: 'Away' },
      };
    }
    return { ...m };
  };

  const prisma = {
    match: {
      findUnique: loadMatch,
      findFirst: async ({
        where,
        include,
        select,
      }: {
        where: { id?: string; isDeleted?: boolean };
        include?: { homeTeam?: unknown; awayTeam?: unknown };
        select?: unknown;
      }) => {
        if (!where.id) {
          return null;
        }
        const row = await loadMatch({ where: { id: where.id }, include, select });
        if (!row) {
          return null;
        }
        if (where.isDeleted === false && (row as Row).isDeleted === true) {
          return null;
        }
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Row }) => {
        const m = matches.get(where.id) as Row;
        const inc = data.scorecardVersion as { increment?: number } | undefined;
        if (inc?.increment) m.scorecardVersion = (m.scorecardVersion as number) + inc.increment;
        if (data.dlsTarget !== undefined) m.dlsTarget = data.dlsTarget;
        if (data.originalTarget !== undefined) m.originalTarget = data.originalTarget;
        if (data.state !== undefined) m.state = data.state;
        if (data.completedAt !== undefined) m.completedAt = data.completedAt;
        if (data.winningTeamId !== undefined) m.winningTeamId = data.winningTeamId;
        if (data.resultNote !== undefined) m.resultNote = data.resultNote;
        for (const key of [
          'tossWinner',
          'tossDecision',
          'openingStrikerUserId',
          'openingNonStrikerUserId',
          'openingBowlerUserId',
        ]) {
          if (data[key] !== undefined) m[key] = data[key];
        }
        return { ...m };
      },
    },
    innings: {
      findMany: async ({
        where,
        orderBy,
        take,
        include,
      }: {
        where: { matchId: string; inningsType?: string };
        orderBy?: { sequence: 'asc' | 'desc' };
        take?: number;
        include?: { deliveries: unknown };
      }) => {
        let rows = [...innings.values()].filter((i) => i.matchId === where.matchId);
        if (where.inningsType) {
          rows = rows.filter((i) => i.inningsType === where.inningsType);
        }
        rows.sort((a, b) =>
          orderBy?.sequence === 'desc'
            ? (b.sequence as number) - (a.sequence as number)
            : (a.sequence as number) - (b.sequence as number),
        );
        if (take) rows = rows.slice(0, take);
        if (include?.deliveries) {
          rows = rows.map((r) => ({
            ...r,
            deliveries: [...deliveries.values()]
              .filter((d) => d.inningsId === r.id && !d.isVoided)
              .sort((a, b) => (a.sequence as number) - (b.sequence as number)),
          }));
        }
        return rows;
      },
      findFirst: async ({
        where,
        orderBy,
        select,
      }: {
        where: { matchId: string };
        orderBy?: { sequence: 'asc' | 'desc' };
        select?: { id?: boolean };
      }) => {
        const rows = [...innings.values()]
          .filter((i) => i.matchId === where.matchId)
          .sort((a, b) =>
            orderBy?.sequence === 'desc'
              ? (b.sequence as number) - (a.sequence as number)
              : (a.sequence as number) - (b.sequence as number),
          );
        const row = rows[0] ?? null;
        if (!row) return null;
        if (select?.id) {
          return { id: row.id };
        }
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) => innings.get(where.id) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row: Row = { id: newId('inn'), revisedTarget: null, ...data };
        innings.set(row.id as string, row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Row }) => {
        const r = innings.get(where.id) as Row;
        Object.assign(r, data);
        return r;
      },
      count: async ({ where }: { where: { matchId: string } }) =>
        [...innings.values()].filter((i) => i.matchId === where.matchId).length,
      deleteMany: async ({ where }: { where: { matchId: string } }) => {
        const ids = [...innings.values()].filter((i) => i.matchId === where.matchId).map((i) => i.id as string);
        ids.forEach((id) => innings.delete(id));
        return { count: ids.length };
      },
    },
    delivery: {
      findMany: async ({ where }: { where: { inningsId: string; isVoided?: boolean } }) =>
        [...deliveries.values()]
          .filter(
            (d) =>
              d.inningsId === where.inningsId &&
              (where.isVoided === undefined || d.isVoided === where.isVoided),
          )
          .sort((a, b) => (a.sequence as number) - (b.sequence as number)),
      findFirst: async ({ where }: { where: { inningsId: string } }) =>
        [...deliveries.values()]
          .filter((d) => d.inningsId === where.inningsId)
          .sort((a, b) => (b.sequence as number) - (a.sequence as number))[0] ?? null,
      findUnique: async ({ where }: { where: { id: string } }) => deliveries.get(where.id) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: newId('del'),
          isVoided: false,
          supersededByDeliveryId: null,
          revision: 1,
          ...data,
        };
        deliveries.set(row.id as string, row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Row }) => {
        const r = deliveries.get(where.id) as Row;
        Object.assign(r, data);
        return r;
      },
      count: async ({ where }: { where: { innings: { matchId: string } } }) =>
        [...deliveries.values()].filter(
          (d) => innings.get(d.inningsId as string)?.matchId === where.innings.matchId,
        ).length,
      deleteMany: async ({ where }: { where: { innings: { matchId: string } } }) => {
        const ids = [...deliveries.values()]
          .filter((d) => innings.get(d.inningsId as string)?.matchId === where.innings.matchId)
          .map((d) => d.id as string);
        ids.forEach((id) => deliveries.delete(id));
        return { count: ids.length };
      },
    },
    externalPlayer: { findMany: async () => [] as Row[] },
    user: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => ({ id, firstName: id, lastName: '' })),
    },
    $transaction: async (cb: (tx: unknown) => unknown) => cb(prisma),
  };

  return { prisma, matches, innings, deliveries };
}

function seedMatch(matches: Map<string, Row>): void {
  matches.set('match-1', {
    id: 'match-1',
    state: 'LIVE',
    scorecardVersion: 0,
    originalTarget: null,
    dlsTarget: null,
    isNoResult: false,
    homeTeamId: 'home',
    awayTeamId: 'away',
    externalOpponentName: null,
    oversPerInnings: 20,
    resultNote: null,
    winningTeamId: null,
  });
}

/** Alternate bowlers each over so consecutive-over validation passes in multi-over tests. */
function bowlerForLegalBall(index: number): string {
  return Math.floor(index / 6) % 2 === 0 ? 'X' : 'Y';
}

describe('ScoringService — append-only persistence & derivation', () => {
  it('appends deliveries and derives the score by folding', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);

    await service.startInnings(scorer, 'match-1', {
      battingTeamId: 'home',
      bowlingTeamId: 'away',
      oversAllotted: 20,
      expectedVersion: 0,
    });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;

    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    const participantsCard = await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    const live = participantsCard.innings[0];
    expect(live?.currentStrikerId).toBe('A');
    expect(live?.currentNonStrikerId).toBe('B');
    expect(live?.currentBowlerId).toBe('X');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 4,
      isBoundary: true,
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Wide,
      extraRuns: 1,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 1,
      expectedVersion: version(),
    });

    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(6);
    expect(card.innings[0]!.extras.wides).toBe(1);
    expect(card.innings[0]!.legalBalls).toBe(2);
    expect(card.version).toBe(version());
  });

  it('writes scoring audit entries through the transaction client', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const txClients: unknown[] = [];
    const wrapped = {
      ...prisma,
      $transaction: async (cb: (tx: unknown) => unknown) => {
        const tx = { ...prisma };
        txClients.push(tx);
        return cb(tx);
      },
    };
    const audit = { record: jest.fn(async (..._args: unknown[]) => undefined) };
    const service = makeService(wrapped, audit);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.PenaltyRuns,
      extraRuns: 5,
      expectedVersion: version(),
    });

    const penaltyCall = audit.record.mock.calls.find(
      ([entry]) => (entry as { action: string }).action === 'PENALTY_RUNS_AWARDED',
    );
    expect(penaltyCall?.[1]).toBe(txClients.at(-1));
    const inningsCall = audit.record.mock.calls.find(
      ([entry]) => (entry as { action: string }).action === 'INNINGS_STARTED',
    );
    expect(inningsCall?.[1]).toBe(txClients[0]);
  });

  it('records a wide with completed runs (Wd + 4) as extras charged to the bowler', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Wide,
      extraRuns: 5,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(5);
    expect(card.innings[0]!.extras.wides).toBe(5);
    expect(card.innings[0]!.legalBalls).toBe(0);
    expect(card.innings[0]!.currentStrikerId).toBe('A');
    expect(card.innings[0]!.currentNonStrikerId).toBe('B');
    expect(card.innings[0]!.bowlers[0]).toMatchObject({ runsConceded: 5, legalBalls: 0, wides: 1 });
    expect(card.innings[0]!.batters.find((b) => b.playerId === 'A')).toMatchObject({ runs: 0, balls: 0 });
  });

  it('records Nb+4 off the bat and arms a free hit on the next delivery', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.NoBall,
      extraRuns: 1,
      runsBat: 4,
      isBoundary: true,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(5);
    expect(card.innings[0]!.extras.noBalls).toBe(1);
    expect(card.innings[0]!.legalBalls).toBe(0);
    expect(card.innings[0]!.freeHitNext).toBe(true);
    expect(card.innings[0]!.batters.find((b) => b.playerId === 'A')).toMatchObject({ runs: 4, balls: 1 });
    expect(card.innings[0]!.bowlers[0]).toMatchObject({ runsConceded: 5, legalBalls: 0, noBalls: 1 });
  });

  it('records 4L NB as no-ball penalty plus leg-byes', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.NoBall,
      extraRuns: 1,
      noBallLegByeRuns: 4,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(5);
    expect(card.innings[0]!.extras.noBalls).toBe(1);
    expect(card.innings[0]!.extras.legByes).toBe(4);
    expect(card.innings[0]!.freeHitNext).toBe(true);
    expect(card.innings[0]!.batters.find((b) => b.playerId === 'A')).toMatchObject({ runs: 0, balls: 1 });
    expect(card.innings[0]!.bowlers[0]).toMatchObject({ runsConceded: 1, legalBalls: 0, noBalls: 1 });
  });

  it('clears the selected bowler only when a legal ball completes the over', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    for (let i = 0; i < 6; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        expectedVersion: version(),
      });
    }

    let card = await service.getScorecard('match-1');
    expect(card.innings[0]!.legalBalls).toBe(6);
    expect(card.innings[0]!.currentBowlerId).toBeNull();

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    card = await service.getScorecard('match-1');
    expect(card.innings[0]!.currentBowlerId).toBe('Y');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.PenaltyRuns,
      extraRuns: 3,
      expectedVersion: version(),
    });
    card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(3);
    expect(card.innings[0]!.legalBalls).toBe(6);
    expect(card.innings[0]!.currentBowlerId).toBe('Y');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Wide,
      extraRuns: 1,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    card = await service.getScorecard('match-1');
    expect(card.innings[0]!.legalBalls).toBe(6);
    expect(card.innings[0]!.currentBowlerId).toBe('Y');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'Y',
      runsBat: 0,
      expectedVersion: version(),
    });
    card = await service.getScorecard('match-1');
    expect(card.innings[0]!.legalBalls).toBe(7);
    expect(card.innings[0]!.currentBowlerId).toBe('Y');
  });

  it('undoes the last delivery by voiding it and re-deriving totals', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 4,
      isBoundary: true,
      expectedVersion: version(),
    });
    await service.undoLastDelivery(scorer, 'match-1', inningsId, { expectedVersion: version() });

    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.runs).toBe(0);
    expect(card.innings[0]!.legalBalls).toBe(0);
  });

  it('undoes wicket and incoming batsman selection together in one undo', async () => {
    const { prisma, matches, innings } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 0,
      dismissal: { type: DismissalType.Bowled, dismissedId: 'A' },
      expectedVersion: version(),
    });

    const afterWicket = await service.getScorecard('match-1');
    expect(afterWicket.innings[0]!.wickets).toBe(1);
    expect(afterWicket.innings[0]!.currentStrikerId).toBeNull();
    expect(afterWicket.innings[0]!.currentNonStrikerId).toBe('B');

    const afterSelect = await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'C',
      expectedVersion: version(),
    });
    expect(afterSelect.innings[0]!.currentStrikerId).toBe('C');
    expect(afterSelect.innings[0]!.currentNonStrikerId).toBe('B');

    const afterUndo = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndo.innings[0]!.wickets).toBe(0);
    expect(afterUndo.innings[0]!.currentStrikerId).toBe('A');
    expect(afterUndo.innings[0]!.currentNonStrikerId).toBe('B');
    expect(afterUndo.innings[0]!.batters.find((b) => b.playerId === 'A')?.isOut ?? false).toBe(false);
    const innRow = innings.get(inningsId)!;
    expect(innRow.selectedStrikerUserId).toBe('A');
    expect(innRow.selectedNonStrikerUserId).toBe('B');
  });

  it('undoes a pre-ball batter selection without voiding a delivery', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    const afterUndo = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndo.innings[0]!.legalBalls).toBe(0);
    expect(afterUndo.innings[0]!.wickets).toBe(0);
    expect(afterUndo.innings[0]!.currentStrikerId).toBeNull();
    expect(afterUndo.innings[0]!.currentNonStrikerId).toBeNull();
  });

  it('keeps the incoming batter when undoing a delivery after a wicket', async () => {
    const { prisma, matches, deliveries } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 0,
      dismissal: { type: DismissalType.Bowled, dismissedId: 'A' },
      expectedVersion: version(),
    });
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'C',
      expectedVersion: version(),
    });

    const wicketRow = [...deliveries.values()].find(
      (d) => d.inningsId === inningsId && d.dismissalType === DismissalType.Bowled,
    );
    expect(wicketRow?.incomingBatterUserId).toBe('C');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Wide,
      strikerId: 'C',
      nonStrikerId: 'B',
      bowlerId: 'X',
      extraRuns: 1,
      expectedVersion: version(),
    });

    const afterWide = await service.getScorecard('match-1');
    expect(afterWide.innings[0]!.runs).toBe(1);
    expect(afterWide.innings[0]!.wickets).toBe(1);
    expect(afterWide.innings[0]!.currentStrikerId).toBe('C');
    expect(afterWide.innings[0]!.currentNonStrikerId).toBe('B');

    const afterUndoWide = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndoWide.innings[0]!.runs).toBe(0);
    expect(afterUndoWide.innings[0]!.wickets).toBe(1);
    expect(afterUndoWide.innings[0]!.legalBalls).toBe(1);
    expect(afterUndoWide.innings[0]!.currentStrikerId).toBe('C');
    expect(afterUndoWide.innings[0]!.currentNonStrikerId).toBe('B');
    expect(afterUndoWide.innings[0]!.batters.find((b) => b.playerId === 'A')?.isOut).toBe(true);

    const afterUndoWicket = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndoWicket.innings[0]!.wickets).toBe(0);
    expect(afterUndoWicket.innings[0]!.currentStrikerId).toBe('A');
    expect(afterUndoWicket.innings[0]!.currentNonStrikerId).toBe('B');
    expect(afterUndoWicket.innings[0]!.batters.find((b) => b.playerId === 'A')?.isOut ?? false).toBe(
      false,
    );
  });

  it('keeps the new bowler when undoing the first ball of a new over', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    for (let i = 0; i < 6; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        expectedVersion: version(),
      });
    }

    const atBoundary = await service.getScorecard('match-1');
    expect(atBoundary.innings[0]!.legalBalls).toBe(6);
    expect(atBoundary.innings[0]!.currentBowlerId).toBeNull();

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'Y',
      runsBat: 0,
      expectedVersion: version(),
    });

    const afterUndo = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndo.innings[0]!.legalBalls).toBe(6);
    expect(afterUndo.innings[0]!.currentBowlerId).toBe('Y');
  });

  it('keeps incoming batter and new bowler when undoing first ball after last-ball wicket', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    for (let i = 0; i < 5; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        expectedVersion: version(),
      });
    }
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 0,
      dismissal: { type: DismissalType.Bowled, dismissedId: 'A' },
      expectedVersion: version(),
    });
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'C',
      expectedVersion: version(),
    });
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    // End-of-over wicket rotates strike: survivor B faces, C at non-strike.
    const afterSetup = await service.getScorecard('match-1');
    expect(afterSetup.innings[0]!.legalBalls).toBe(6);
    expect(afterSetup.innings[0]!.currentStrikerId).toBe('B');
    expect(afterSetup.innings[0]!.currentNonStrikerId).toBe('C');
    expect(afterSetup.innings[0]!.currentBowlerId).toBe('Y');

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'B',
      nonStrikerId: 'C',
      bowlerId: 'Y',
      runsBat: 1,
      expectedVersion: version(),
    });

    const afterUndo = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(afterUndo.innings[0]!.legalBalls).toBe(6);
    expect(afterUndo.innings[0]!.wickets).toBe(1);
    expect(afterUndo.innings[0]!.currentStrikerId).toBe('B');
    expect(afterUndo.innings[0]!.currentNonStrikerId).toBe('C');
    expect(afterUndo.innings[0]!.currentBowlerId).toBe('Y');
  });

  it('rejects a non-run-out dismissal on a free hit', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.NoBall,
      extraRuns: 1,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });

    await expect(
      service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        dismissal: { type: DismissalType.Bowled, dismissedId: 'A' },
        expectedVersion: version(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects the same bowler starting consecutive overs', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    for (let i = 0; i < 6; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        expectedVersion: version(),
      });
    }

    await expect(
      service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 0,
        expectedVersion: version(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('applies Law 17.8 to mid-over replacements and to the over after a split over', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    const ball = (bowlerId: string) =>
      service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId,
        runsBat: 0,
        expectedVersion: version(),
      });
    const rule = { response: { error: 'CONSECUTIVE_OVER', message: PREVIOUS_OVER_BOWLER_MESSAGE } };

    for (let i = 0; i < 6; i += 1) await ball('X');
    for (let i = 0; i < 2; i += 1) await ball('Y');

    // Y is replaced mid-over 2: X bowled over 1, so X may not take over.
    await expect(
      service.setInningsParticipants(scorer, 'match-1', inningsId, {
        bowlerId: 'X',
        expectedVersion: version(),
      }),
    ).rejects.toMatchObject(rule);
    await expect(ball('X')).rejects.toMatchObject(rule);

    for (let i = 0; i < 4; i += 1) await ball('Z');

    // Over 2 was split between Y and Z: neither may bowl over 3.
    await expect(ball('Y')).rejects.toMatchObject(rule);
    await expect(ball('Z')).rejects.toMatchObject(rule);
    await expect(ball('X')).resolves.toBeDefined();
  });
});

describe('ScoringService — targeted undo (deliveryId)', () => {
  async function startWithOneBall() {
    const { prisma, matches, deliveries, innings } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 1,
      expectedVersion: version(),
    });
    const lastId = [...deliveries.values()].find((d) => !d.isVoided)!.id as string;
    return { prisma, matches, deliveries, innings, service, inningsId, version, lastId };
  }

  it('undoes when deliveryId is the current last ball and bumps version', async () => {
    const { service, inningsId, version, lastId, deliveries, matches } = await startWithOneBall();
    const before = version();

    const card = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: before,
      deliveryId: lastId,
    });

    expect(card.version).toBe(before + 1);
    expect(matches.get('match-1')!.scorecardVersion).toBe(before + 1);
    expect(deliveries.get(lastId)!.isVoided).toBe(true);
    expect(card.innings[0]!.legalBalls).toBe(0);
    expect(card.innings[0]!.runs).toBe(0);
  });

  it('returns 409 and voids nothing when deliveryId is no longer last', async () => {
    const { service, inningsId, version, lastId, deliveries } = await startWithOneBall();
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'B',
      nonStrikerId: 'A',
      bowlerId: 'X',
      runsBat: 0,
      expectedVersion: version(),
    });
    const secondId = [...deliveries.values()].find((d) => !d.isVoided && d.id !== lastId)!
      .id as string;

    await expect(
      service.undoLastDelivery(scorer, 'match-1', inningsId, {
        expectedVersion: version(),
        deliveryId: lastId,
      }),
    ).rejects.toThrow(ConflictException);

    expect(deliveries.get(lastId)!.isVoided).toBe(false);
    expect(deliveries.get(secondId)!.isVoided).toBe(false);
    expect((await service.getScorecard('match-1')).innings[0]!.legalBalls).toBe(2);
  });

  it('returns 404 and voids nothing for an unknown deliveryId', async () => {
    const { service, inningsId, version, lastId, deliveries } = await startWithOneBall();

    await expect(
      service.undoLastDelivery(scorer, 'match-1', inningsId, {
        expectedVersion: version(),
        deliveryId: 'missing-delivery',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(deliveries.get(lastId)!.isVoided).toBe(false);
  });

  it('returns 404 and voids nothing for a delivery from another innings', async () => {
    const { service, inningsId, version, lastId, deliveries } = await startWithOneBall();
    deliveries.set('foreign-del', {
      id: 'foreign-del',
      inningsId: 'other-innings',
      isVoided: false,
      sequence: 99,
      type: DeliveryType.Legal,
    });

    await expect(
      service.undoLastDelivery(scorer, 'match-1', inningsId, {
        expectedVersion: version(),
        deliveryId: 'foreign-del',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(deliveries.get(lastId)!.isVoided).toBe(false);
    expect(deliveries.get('foreign-del')!.isVoided).toBe(false);
  });

  it('returns 409 on a stale match version and voids nothing', async () => {
    const { service, inningsId, lastId, deliveries, matches } = await startWithOneBall();
    const stale = (matches.get('match-1')!.scorecardVersion as number) - 1;

    await expect(
      service.undoLastDelivery(scorer, 'match-1', inningsId, {
        expectedVersion: stale,
        deliveryId: lastId,
      }),
    ).rejects.toThrow(ConflictException);

    expect(deliveries.get(lastId)!.isVoided).toBe(false);
  });

  it('first-ball undo restores openers and the opening bowler at the crease', async () => {
    const { service, inningsId, version, lastId } = await startWithOneBall();

    const card = await service.undoLastDelivery(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
      deliveryId: lastId,
    });

    expect(card.innings[0]).toMatchObject({
      legalBalls: 0,
      runs: 0,
      currentStrikerId: 'A',
      currentNonStrikerId: 'B',
      currentBowlerId: 'X',
    });
  });

  it('legacy undo without deliveryId still voids the last ball (version required) and warns', async () => {
    const { service, inningsId, version, lastId, deliveries } = await startWithOneBall();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const card = await service.undoLastDelivery(
      scorer,
      'match-1',
      inningsId,
      { expectedVersion: version() },
      { clientAppVersion: '1.0.0', clientAppPlatform: 'ios' },
    );

    expect(deliveries.get(lastId)!.isVoided).toBe(true);
    expect(card.innings[0]!.legalBalls).toBe(0);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'Legacy undo without deliveryId (clientAppVersion=1.0.0 platform=ios)',
      ),
    );
    warn.mockRestore();
  });

  it('legacy undo without deliveryId still 409s on a stale version', async () => {
    const { service, inningsId, lastId, deliveries, matches } = await startWithOneBall();
    const stale = (matches.get('match-1')!.scorecardVersion as number) - 1;

    await expect(
      service.undoLastDelivery(scorer, 'match-1', inningsId, { expectedVersion: stale }),
    ).rejects.toThrow(ConflictException);

    expect(deliveries.get(lastId)!.isVoided).toBe(false);
  });

  it('undo route still requires SCORE_BALL (permissions unchanged)', () => {
    expect(
      Reflect.getMetadata(REQUIRE_PERMISSION_KEY, ScoringController.prototype.undoLastDelivery),
    ).toBe(Permission.SCORE_BALL);
  });
});

describe('ScoringService — concurrent editing (§12.3)', () => {
  it('rejects a stale save with the exact message "Scorecard got updated."', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);

    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 }); // version → 1
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;

    await expect(
      service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 1,
        expectedVersion: 0, // stale: real version is 1
      }),
    ).rejects.toThrow(ConflictException);

    await expect(
      service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        expectedVersion: 0,
      }),
    ).rejects.toMatchObject({ response: { message: STALE_SCORECARD_ERROR } });
  });
});

describe('ScoringService — scorer edit window (§12.2)', () => {
  async function setupThreeOvers() {
    const { prisma, matches, deliveries } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!.id as string;

    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    // 18 legal dot balls => three completed overs, now in over 3 boundary.
    for (let i = 0; i < 18; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: bowlerForLegalBall(i),
        runsBat: 0,
        expectedVersion: version(),
      });
    }
    return { service, prisma, matches, deliveries, inningsId, version };
  }

  it('rejects an edit to an over older than the previous one', async () => {
    const { service, deliveries, version } = await setupThreeOvers();
    const over1 = [...deliveries.values()].find((d) => d.overNumber === 1)!;

    await expect(
      service.editDelivery(scorer, 'match-1', {
        deliveryId: over1.id as string,
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 4,
        isBoundary: true,
        expectedVersion: version(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows an edit to the immediately previous over and supersedes the old ball', async () => {
    const { service, deliveries, version } = await setupThreeOvers();
    // After 18 legal balls the current over is 4 (empty); over 3 is the previous.
    const over3 = [...deliveries.values()].find((d) => d.overNumber === 3 && !d.isVoided)!;

    const card = await service.editDelivery(scorer, 'match-1', {
      deliveryId: over3.id as string,
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 6,
      isBoundary: true,
      expectedVersion: version(),
    });

    expect(card.innings[0]!.runs).toBe(6); // the single edited ball now scores 6
    const replaced = deliveries.get(over3.id as string)!;
    expect(replaced.isVoided).toBe(true);
    expect(replaced.supersededByDeliveryId).toBeTruthy();
  });
});

describe('ScoringService — DLS target (§12.1)', () => {
  async function setupChase() {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', {
      battingTeamId: 'home',
      bowlingTeamId: 'away',
      oversAllotted: 20,
      expectedVersion: 0,
    });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 50,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    return { service, version };
  }

  it('rejects a target change while the first innings is still in progress', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', {
      battingTeamId: 'home',
      bowlingTeamId: 'away',
      oversAllotted: 20,
      expectedVersion: 0,
    });
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;

    await expect(
      service.setDlsTarget(scorer, 'match-1', {
        originalTarget: 180,
        dlsTarget: 165,
        expectedVersion: version(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('stores both targets and surfaces the DLS target as effective', async () => {
    const { service, version } = await setupChase();

    const card = await service.setDlsTarget(scorer, 'match-1', {
      originalTarget: 51,
      dlsTarget: 165,
      expectedVersion: version(),
    });
    expect(card.originalTarget).toBe(51);
    expect(card.dlsTarget).toBe(165);
    expect(card.effectiveTarget).toBe(165);
  });
});

describe('ScoringService — end innings transition (§12.2)', () => {
  async function setupFirstInnings(oversAllotted = 20, legalBallCount = 6, lastBallRuns = 4) {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', {
      battingTeamId: 'home',
      bowlingTeamId: 'away',
      oversAllotted,
      expectedVersion: 0,
    });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    for (let i = 0; i < legalBallCount; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: bowlerForLegalBall(i),
        runsBat: i === legalBallCount - 1 ? lastBallRuns : 0,
        expectedVersion: version(),
      });
    }
    return { service, prisma, matches, inningsId, version };
  }

  it('starts the chase after the first innings closes on overs complete', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(1, 6, 50);
    const card = await service.endInnings(scorer, 'match-1', inningsId, {
      expectedVersion: version(),
    });
    expect(card.innings).toHaveLength(2);
    expect(card.originalTarget).toBe(51);
    expect(matches.get('match-1')!.state).toBe('LIVE');
  });

  it('completes the match with a result note after the chase ends short', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(20, 6, 50);
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const chaseId = (await service.getScorecard('match-1')).innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 20,
      expectedVersion: version(),
    });

    const card = await service.endInnings(scorer, 'match-1', chaseId, {
      expectedVersion: version(),
    });
    expect(matches.get('match-1')!.state).toBe('COMPLETED');
    expect(card.result.decided).toBe(true);
    expect(card.result.winningTeamId).toBe('home');
    expect(matches.get('match-1')!.resultNote).toContain('won by');
  });

  it('starts a super over when the chase ends tied', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(20, 6, 50);
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const chaseId = (await service.getScorecard('match-1')).innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 50,
      expectedVersion: version(),
    });

    const card = await service.endInnings(scorer, 'match-1', chaseId, {
      expectedVersion: version(),
    });

    expect(matches.get('match-1')!.state).toBe('LIVE');
    expect(card.result.superOverRequired).toBe(true);
    expect(card.innings).toHaveLength(3);
    const superOver = card.innings[2]!;
    expect(superOver.inningsType).toBe('SUPER_OVER');
    expect(superOver.battingTeamId).toBe('away');
    expect(superOver.bowlingTeamId).toBe('home');
  });

  it('completes a tied LEATHER match as a tie with no super over', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(20, 6, 50);
    matches.get('match-1')!.ballType = 'LEATHER';
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const chaseId = (await service.getScorecard('match-1')).innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 50,
      expectedVersion: version(),
    });

    const card = await service.endInnings(scorer, 'match-1', chaseId, {
      expectedVersion: version(),
    });

    expect(matches.get('match-1')!.state).toBe('COMPLETED');
    expect(card.innings).toHaveLength(2);
    expect(card.result).toMatchObject({
      decided: true,
      isTie: true,
      winningTeamId: null,
      superOverRequired: false,
    });
    expect(matches.get('match-1')!.winningTeamId).toBeNull();
    expect(matches.get('match-1')!.resultNote).toBe('Match tied');
  });

  it('completes the match after a super over decides the winner', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(20, 6, 50);
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const chaseId = (await service.getScorecard('match-1')).innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 50,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', chaseId, { expectedVersion: version() });

    const so1Id = (await service.getScorecard('match-1')).innings[2]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', so1Id, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', so1Id, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 10,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', so1Id, { expectedVersion: version() });

    const so2Id = (await service.getScorecard('match-1')).innings[3]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', so2Id, {
      strikerId: 'C',
      nonStrikerId: 'D',
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', so2Id, {
      type: DeliveryType.Legal,
      strikerId: 'C',
      nonStrikerId: 'D',
      bowlerId: 'Y',
      runsBat: 11,
      expectedVersion: version(),
    });

    const final = await service.endInnings(scorer, 'match-1', so2Id, {
      expectedVersion: version(),
    });

    expect(matches.get('match-1')!.state).toBe('COMPLETED');
    expect(final.result.decided).toBe(true);
    expect(final.result.isTie).toBe(false);
    expect(final.result.winningTeamId).toBe('home');
    expect(matches.get('match-1')!.resultNote).toContain('Super Over');
  });

  it('starts another super over with alternated batting order when a super over ties', async () => {
    const { service, matches, inningsId, version } = await setupFirstInnings(20, 6, 50);
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const chaseId = (await service.getScorecard('match-1')).innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 50,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', chaseId, { expectedVersion: version() });

    const so1Id = (await service.getScorecard('match-1')).innings[2]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', so1Id, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', so1Id, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 10,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', so1Id, { expectedVersion: version() });

    const so2Id = (await service.getScorecard('match-1')).innings[3]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', so2Id, {
      strikerId: 'C',
      nonStrikerId: 'D',
      bowlerId: 'Y',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', so2Id, {
      type: DeliveryType.Legal,
      strikerId: 'C',
      nonStrikerId: 'D',
      bowlerId: 'Y',
      runsBat: 10,
      expectedVersion: version(),
    });

    const card = await service.endInnings(scorer, 'match-1', so2Id, {
      expectedVersion: version(),
    });

    expect(matches.get('match-1')!.state).toBe('LIVE');
    expect(card.result.superOverRequired).toBe(true);
    expect(card.innings).toHaveLength(5);
    const so3 = card.innings[4]!;
    expect(so3.inningsType).toBe('SUPER_OVER');
    expect(so3.battingTeamId).toBe('home');
    expect(so3.bowlingTeamId).toBe('away');
  });
});

describe('ScoringService — overs revision (§12.2)', () => {
  async function setupActiveInnings(legalBallCount = 18) {
    const { prisma, matches } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', {
      battingTeamId: 'home',
      bowlingTeamId: 'away',
      oversAllotted: 20,
      expectedVersion: 0,
    });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    for (let i = 0; i < legalBallCount; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: bowlerForLegalBall(i),
        runsBat: 0,
        expectedVersion: version(),
      });
    }
    return { service, prisma, matches, inningsId, version };
  }

  it('rejects fewer overs than already bowled, rounding partial overs up', async () => {
    const { service, inningsId, version } = await setupActiveInnings(15);
    await expect(
      service.setOversAllotted(scorer, 'match-1', {
        inningsId,
        oversAllotted: 2,
        expectedVersion: version(),
      }),
    ).rejects.toMatchObject({
      response: {
        error: 'OVERS_BELOW_BOWLED',
        message:
          "Can't set fewer than overs already bowled (2.3). To finish the innings now, use End Innings.",
      },
    });
  });

  it('closes the innings when overs are reduced to exactly the overs bowled', async () => {
    const { service, inningsId, version } = await setupActiveInnings(18);
    const card = await service.setOversAllotted(scorer, 'match-1', {
      inningsId,
      oversAllotted: 3,
      expectedVersion: version(),
    });
    expect(card.innings[0]!.oversAllotted).toBe(3);
    expect(card.innings[0]!.closed).toBe(true);
    expect(card.innings[0]!.closeReason).toBe('OVERS_COMPLETE');
  });

  it('revises overs for the active innings and re-derives the scorecard', async () => {
    const { service, inningsId, version } = await setupActiveInnings(18);
    const card = await service.setOversAllotted(scorer, 'match-1', {
      inningsId,
      oversAllotted: 15,
      expectedVersion: version(),
    });
    expect(card.innings[0]!.oversAllotted).toBe(15);
  });

  it('uses revised first-innings overs when the chase innings begins', async () => {
    const { service, inningsId, version } = await setupActiveInnings(6);
    await service.setOversAllotted(scorer, 'match-1', {
      inningsId,
      oversAllotted: 15,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const card = await service.getScorecard('match-1');
    expect(card.innings[0]!.oversAllotted).toBe(15);
    expect(card.innings[1]!.oversAllotted).toBe(15);
  });

  it('revises chase overs without changing the first innings allotment', async () => {
    const { service, inningsId, version } = await setupActiveInnings(6);
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const cardBefore = await service.getScorecard('match-1');
    const chaseId = cardBefore.innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', chaseId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 4,
      expectedVersion: version(),
    });

    const card = await service.setOversAllotted(scorer, 'match-1', {
      inningsId: chaseId,
      oversAllotted: 12,
      expectedVersion: version(),
    });
    expect(card.innings[0]!.oversAllotted).toBe(20);
    expect(card.innings[1]!.oversAllotted).toBe(12);
  });

  it('closes the chase when overs are reduced to exactly the overs bowled (15.0 -> 15)', async () => {
    const { service, inningsId, version } = await setupActiveInnings(5);
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: bowlerForLegalBall(5),
      runsBat: 50,
      expectedVersion: version(),
    });
    await service.endInnings(scorer, 'match-1', inningsId, { expectedVersion: version() });
    const cardBefore = await service.getScorecard('match-1');
    const chaseId = cardBefore.innings[1]!.inningsId!;
    await service.setInningsParticipants(scorer, 'match-1', chaseId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    for (let i = 0; i < 90; i += 1) {
      await service.recordDelivery(scorer, 'match-1', chaseId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: bowlerForLegalBall(i),
        runsBat: 0,
        expectedVersion: version(),
      });
    }
    const card = await service.setOversAllotted(scorer, 'match-1', {
      inningsId: chaseId,
      oversAllotted: 15,
      expectedVersion: version(),
    });
    const chase = card.innings[1]!;
    expect(chase.oversAllotted).toBe(15);
    expect(chase.legalBalls).toBe(90);
    expect(chase.closed).toBe(true);
    expect(chase.closeReason).toBe('OVERS_COMPLETE');
    expect(card.result.decided).toBe(true);
    expect(card.result.winningTeamId).toBe('home');
    expect(card.result.marginRuns).toBe(50);
  });
});

describe('ScoringService — post-confirmation edits (§13.2)', () => {
  async function setupLocked() {
    const { prisma, matches, deliveries } = makeDb();
    seedMatch(matches);
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;
    const version = (): number => matches.get('match-1')!.scorecardVersion as number;
    // 18 legal dot balls => three completed overs.
    for (let i = 0; i < 18; i += 1) {
      await service.recordDelivery(scorer, 'match-1', inningsId, {
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: bowlerForLegalBall(i),
        runsBat: 0,
        expectedVersion: version(),
      });
    }
    // The match is completed and the scorecard locked (§13.1).
    matches.get('match-1')!.state = 'SCORECARD_LOCKED';
    return { service, matches, deliveries, version };
  }

  it('lets an authorised editor correct ANY over once locked (edit-window exempt)', async () => {
    const { service, deliveries, version } = await setupLocked();
    const over1 = [...deliveries.values()].find((d) => d.overNumber === 1 && !d.isVoided)!;

    const card = await service.editDelivery(
      scorer,
      'match-1',
      {
        deliveryId: over1.id as string,
        type: DeliveryType.Legal,
        strikerId: 'A',
        nonStrikerId: 'B',
        bowlerId: 'X',
        runsBat: 4,
        isBoundary: true,
        expectedVersion: version(),
      },
      { postConfirm: true },
    );

    expect(card.innings[0]!.runs).toBe(4);
    expect(deliveries.get(over1.id as string)!.isVoided).toBe(true);
  });

  it('still rejects a NON-post-confirm edit once locked (match not live)', async () => {
    const { service, deliveries, version } = await setupLocked();
    const over1 = [...deliveries.values()].find((d) => d.overNumber === 1 && !d.isVoided)!;

    await expect(
      service.editDelivery(scorer, 'match-1', {
        deliveryId: over1.id as string,
        type: DeliveryType.Legal,
        runsBat: 4,
        isBoundary: true,
        expectedVersion: version(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a post-confirm edit when the scorecard is not locked', async () => {
    const { prisma, matches } = makeDb();
    seedMatch(matches); // state LIVE
    const service = makeService(prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = (await prisma.innings.findMany({ where: { matchId: 'match-1' } }))[0]!
      .id as string;

    await expect(
      service.recordDelivery(
        scorer,
        'match-1',
        inningsId,
        {
          type: DeliveryType.Legal,
          strikerId: 'A',
          nonStrikerId: 'B',
          bowlerId: 'X',
          runsBat: 1,
          expectedVersion: matches.get('match-1')!.scorecardVersion as number,
        },
        { postConfirm: true },
      ),
    ).rejects.toMatchObject({ response: { error: 'SCORECARD_NOT_LOCKED' } });
  });
});

describe('ScoringService — resetMatchScoring (cockpit Start Over)', () => {
  async function seedScoredMatch() {
    const db = makeDb();
    seedMatch(db.matches);
    Object.assign(db.matches.get('match-1')!, {
      scoringMode: 'LIVE',
      tossWinner: 'TEAM_A',
      tossDecision: 'BAT',
      openingStrikerUserId: 'A',
    });
    const service = makeService(db.prisma);
    await service.startInnings(scorer, 'match-1', { expectedVersion: 0 });
    const inningsId = [...db.innings.values()][0]!.id as string;
    const version = (): number => db.matches.get('match-1')!.scorecardVersion as number;
    await service.setInningsParticipants(scorer, 'match-1', inningsId, {
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      expectedVersion: version(),
    });
    await service.recordDelivery(scorer, 'match-1', inningsId, {
      type: DeliveryType.Legal,
      strikerId: 'A',
      nonStrikerId: 'B',
      bowlerId: 'X',
      runsBat: 4,
      isBoundary: true,
      expectedVersion: version(),
    });
    return { ...db, service, version };
  }

  it('deletes all innings + deliveries, clears the toss, and returns to Playing 11 Locked', async () => {
    const { service, matches, innings, deliveries, version } = await seedScoredMatch();
    const before = version();

    const card = await service.resetMatchScoring(scorer, 'match-1', { expectedVersion: before });

    expect(innings.size).toBe(0);
    expect(deliveries.size).toBe(0);
    const m = matches.get('match-1')!;
    expect(m.state).toBe('PLAYING_XI_LOCKED');
    expect(m.tossWinner).toBeNull();
    expect(m.tossDecision).toBeNull();
    expect(m.openingStrikerUserId).toBeNull();
    expect(m.scorecardVersion).toBe(before + 1);
    expect(card.innings).toHaveLength(0);
  });

  it('works while Rain Interrupted', async () => {
    const { service, matches, innings, version } = await seedScoredMatch();
    matches.get('match-1')!.state = 'RAIN_INTERRUPTED';
    await service.resetMatchScoring(scorer, 'match-1', { expectedVersion: version() });
    expect(innings.size).toBe(0);
    expect(matches.get('match-1')!.state).toBe('PLAYING_XI_LOCKED');
  });

  it.each(['COMPLETED', 'NO_RESULT', 'SCORECARD_LOCKED', 'TOSS_COMPLETED'])(
    'refuses when the match is %s and deletes nothing',
    async (state) => {
      const { service, matches, innings, deliveries, version } = await seedScoredMatch();
      matches.get('match-1')!.state = state;
      await expect(
        service.resetMatchScoring(scorer, 'match-1', { expectedVersion: version() }),
      ).rejects.toMatchObject({ response: { error: 'MATCH_NOT_LIVE' } });
      expect(innings.size).toBe(1);
      expect(deliveries.size).toBe(1);
    },
  );

  it('rejects a stale version without deleting anything', async () => {
    const { service, innings, version } = await seedScoredMatch();
    await expect(
      service.resetMatchScoring(scorer, 'match-1', { expectedVersion: version() - 1 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(innings.size).toBe(1);
  });

  it('refuses scorecard-only matches', async () => {
    const { service, matches, version } = await seedScoredMatch();
    matches.get('match-1')!.scoringMode = 'SCORECARD_ONLY';
    await expect(
      service.resetMatchScoring(scorer, 'match-1', { expectedVersion: version() }),
    ).rejects.toMatchObject({ response: { error: 'SCORECARD_ONLY_MATCH' } });
  });
});
