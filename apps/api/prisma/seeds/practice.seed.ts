/**
 * Local practice data for live scoring (idempotent). Refuses to run unless
 * DATABASE_URL and REDIS_URL point at a local, non-production target.
 *
 *   pnpm seed:practice                # create / top up
 *   pnpm seed:practice --reset-match  # also put PRACTICE-1 back at ball 0
 */
import { liveStateCacheKey, normalizeTeamName } from '@acc/types';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import Redis from 'ioredis';

import { practiceTargetRefusal } from '../../src/practice/practice-guard';

const BCRYPT_SALT_ROUNDS = 12;
/** Local-only default; override with PRACTICE_PASSWORD. Never used outside the practice DB. */
const PASSWORD = process.env.PRACTICE_PASSWORD?.trim() || 'practice1';
const TOURNAMENT_NAME = 'Practice League (local)';
const MATCH_CODE = 'PRACTICE-1';
const OVERS = 25;
const MAX_OVERS_PER_BOWLER = 5;

const ADMIN_MOBILE = '+15555560001';
const TEAMS = [
  {
    name: 'ACC 3',
    mobilePrefix: '+155555601',
    players: [
      'Vikram Captain',
      'Rohan Mehta',
      'Kunal Shah',
      'Amit Patel',
      'Neel Desai',
      'Harsh Joshi',
      'Jay Trivedi',
      'Dev Bhatt',
      'Raj Pandya',
      'Om Vyas',
      'Yash Modi',
      'Parth Soni',
    ],
  },
  {
    name: 'ACC 6',
    mobilePrefix: '+155555602',
    players: [
      'Arjun Rao',
      'Sahil Nair',
      'Kiran Iyer',
      'Manav Shetty',
      'Tejas Kulkarni',
      'Varun Pillai',
      'Nikhil Menon',
      'Aditya Reddy',
      'Pranav Gowda',
      'Ishan Kamath',
      'Rahul Hegde',
      'Sam Scorer',
    ],
  },
] as const;

function refuseUnlessLocal(): void {
  for (const [label, value] of [
    ['DATABASE_URL', process.env.DATABASE_URL],
    ['REDIS_URL', process.env.REDIS_URL],
  ] as const) {
    const refusal = practiceTargetRefusal(label, value, process.env.NODE_ENV);
    if (refusal) {
      console.error(
        `seed:practice refused: ${refusal}. Run it via \`pnpm seed:practice\` (local Docker only).`,
      );
      process.exit(1);
    }
  }
}

refuseUnlessLocal();
const prisma = new PrismaClient();

async function upsertUser(args: {
  mobileNumber: string;
  fullName: string;
  role: 'ADMIN' | 'PLAYER';
  centerId: string;
  jerseyNumber: number;
  passwordHash: string;
}): Promise<string> {
  const [firstName, ...rest] = args.fullName.split(' ');
  const user = await prisma.user.upsert({
    where: { mobileNumber: args.mobileNumber },
    update: { passwordHash: args.passwordHash, role: args.role, isActive: true, deletedAt: null },
    create: {
      firstName: firstName ?? args.fullName,
      lastName: rest.join(' ') || 'Practice',
      mobileNumber: args.mobileNumber,
      email: `${args.mobileNumber.slice(1)}@practice.local`,
      dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
      centerId: args.centerId,
      jerseyNumber: args.jerseyNumber,
      emergencyContactName: 'Practice Contact',
      emergencyContactNumber: '+15555560000',
      passwordHash: args.passwordHash,
      role: args.role,
    },
  });
  return user.id;
}

async function ensureRoleAssignment(
  userId: string,
  tournamentId: string,
  teamId: string,
): Promise<void> {
  const existing = await prisma.roleAssignment.findFirst({
    where: { userId, role: 'CAPTAIN', tournamentId, teamId },
  });
  if (!existing) {
    await prisma.roleAssignment.create({ data: { userId, role: 'CAPTAIN', tournamentId, teamId } });
  }
}

async function ensureSquad(
  matchId: string,
  teamId: string,
  playerIds: string[],
  lockedBy: string,
): Promise<void> {
  const now = new Date();
  const finalized = {
    lockedByUserId: lockedBy,
    lockedAt: now,
    isFinalized: true,
    finalizedByUserId: lockedBy,
    finalizedAt: now,
  };
  const squad = await prisma.matchSquad.upsert({
    where: { matchId_teamId: { matchId, teamId } },
    update: finalized,
    create: { matchId, teamId, ...finalized },
  });
  for (const [index, userId] of playerIds.entries()) {
    const role = index < 11 ? 'PLAYING_XI' : 'SUBSTITUTE';
    await prisma.matchSquadPlayer.upsert({
      where: { squadId_userId: { squadId: squad.id, userId } },
      update: { role },
      create: { squadId: squad.id, userId, role },
    });
  }
}

/** Toss done (home bats), innings 1 open with no balls, scorer grant active — what Start Scoring leaves behind. */
async function resetMatchToBallZero(
  matchId: string,
  homeTeamId: string,
  awayTeamId: string,
  scorerId: string,
  grantedBy: string,
): Promise<void> {
  const startTime = new Date(Date.now() - 10 * 60 * 1000);
  await prisma.$transaction(async (tx) => {
    const innings = await tx.innings.findMany({ where: { matchId }, select: { id: true } });
    const inningsIds = innings.map((row) => row.id);
    await tx.delivery.updateMany({
      where: { inningsId: { in: inningsIds } },
      data: { supersededByDeliveryId: null },
    });
    await tx.delivery.deleteMany({ where: { inningsId: { in: inningsIds } } });
    await tx.innings.deleteMany({ where: { matchId } });
    await tx.scorecardInningsSummary.deleteMany({ where: { matchId } });
    await tx.match.update({
      where: { id: matchId },
      data: {
        state: 'LIVE',
        matchDate: startTime,
        startTime,
        delayMinutes: 0,
        tossWinner: 'TEAM_A',
        tossDecision: 'BAT',
        openingStrikerUserId: null,
        openingNonStrikerUserId: null,
        openingBowlerUserId: null,
        originalTarget: null,
        dlsTarget: null,
        isNoResult: false,
        winningTeamId: null,
        manOfTheMatchUserId: null,
        manOfTheMatchSelectedAt: null,
        manOfTheMatchSelectedByUserId: null,
        resultNote: null,
        completedAt: null,
        confirmedAt: null,
        confirmedByUserId: null,
        autoConfirmed: false,
        homeTeamConfirmed: false,
        homeTeamConfirmedByUserId: null,
        homeTeamConfirmedAt: null,
        awayTeamConfirmed: false,
        awayTeamConfirmedByUserId: null,
        awayTeamConfirmedAt: null,
        adminConfirmed: false,
        adminConfirmedByUserId: null,
        adminConfirmedAt: null,
        statusUpdatedAt: null,
        statusUpdatedByUserId: null,
        statusChangeReason: null,
        // Bump (never rewind) so open clients refetch instead of writing on a stale version.
        scorecardVersion: { increment: 1 },
      },
    });
    await tx.innings.create({
      data: {
        matchId,
        sequence: 1,
        battingTeamId: homeTeamId,
        bowlingTeamId: awayTeamId,
        oversAllotted: OVERS,
      },
    });
    const activeGrant = await tx.matchScorerGrant.findFirst({
      where: { matchId, userId: scorerId, revokedAt: null },
    });
    if (!activeGrant) {
      await tx.matchScorerGrant.create({
        data: { matchId, userId: scorerId, grantedByUserId: grantedBy },
      });
    }
  });

  const redis = new Redis(process.env.REDIS_URL ?? '', {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
  });
  try {
    await redis.connect();
    await redis.del(liveStateCacheKey(matchId));
  } finally {
    redis.disconnect();
  }
}

async function main(): Promise<void> {
  const resetMatch = process.argv.includes('--reset-match');
  const passwordHash = await bcrypt.hash(PASSWORD, BCRYPT_SALT_ROUNDS);

  const province = await prisma.province.upsert({
    where: { name: 'Ontario' },
    update: { isActive: true },
    create: { name: 'Ontario' },
  });
  const center = await prisma.center.upsert({
    where: { provinceId_name: { provinceId: province.id, name: 'Practice Centre' } },
    update: { isActive: true },
    create: { name: 'Practice Centre', provinceId: province.id },
  });

  const adminId = await upsertUser({
    mobileNumber: ADMIN_MOBILE,
    fullName: 'Practice Admin',
    role: 'ADMIN',
    centerId: center.id,
    jerseyNumber: 0,
    passwordHash,
  });

  const now = new Date();
  const tournament =
    (await prisma.tournament.findFirst({ where: { name: TOURNAMENT_NAME, isDeleted: false } })) ??
    (await prisma.tournament.create({
      data: {
        name: TOURNAMENT_NAME,
        year: now.getUTCFullYear(),
        oversPerInnings: OVERS,
        maxOversPerBowler: MAX_OVERS_PER_BOWLER,
        timezone: 'America/Toronto',
        startAt: new Date(now.getTime() - 30 * 24 * 3600 * 1000),
        endAt: new Date(now.getTime() + 365 * 24 * 3600 * 1000),
        provinceId: province.id,
        numberOfTeams: TEAMS.length,
        ballType: 'LEATHER',
        type: 'ACC',
        state: 'LIVE',
        format: 'LEAGUE_SINGLE_ROUND_ROBIN',
        createdByUserId: adminId,
      },
    }));
  await prisma.tournamentCenter.upsert({
    where: { tournamentId_centerId: { tournamentId: tournament.id, centerId: center.id } },
    update: {},
    create: { tournamentId: tournament.id, centerId: center.id },
  });

  const teams: { id: string; playerIds: string[] }[] = [];
  for (const teamSeed of TEAMS) {
    const nameNormalized = normalizeTeamName(teamSeed.name);
    const team = await prisma.team.upsert({
      where: { tournamentId_nameNormalized: { tournamentId: tournament.id, nameNormalized } },
      update: { deletedAt: null },
      create: { tournamentId: tournament.id, name: teamSeed.name, nameNormalized },
    });
    const playerIds: string[] = [];
    for (const [index, fullName] of teamSeed.players.entries()) {
      const userId = await upsertUser({
        mobileNumber: `${teamSeed.mobilePrefix}${String(index + 1).padStart(2, '0')}`,
        fullName,
        role: 'PLAYER',
        centerId: center.id,
        jerseyNumber: index + 1,
        passwordHash,
      });
      await prisma.teamMembership.upsert({
        where: { tournamentId_userId: { tournamentId: tournament.id, userId } },
        update: { teamId: team.id, isDeleted: false, deletedAt: null },
        create: {
          tournamentId: tournament.id,
          teamId: team.id,
          userId,
          playerCategory: 'FULLTIME',
        },
      });
      playerIds.push(userId);
    }
    teams.push({ id: team.id, playerIds });
  }

  const [home, away] = teams;
  if (!home || !away) throw new Error('practice seed: teams missing');
  const captainId = home.playerIds[0];
  const scorerId = away.playerIds[11];
  if (!captainId || !scorerId) throw new Error('practice seed: captain/scorer missing');
  await ensureRoleAssignment(captainId, tournament.id, home.id);

  const existingMatch = await prisma.match.findFirst({
    where: { matchCode: MATCH_CODE, isDeleted: false },
  });
  const match =
    existingMatch ??
    (await prisma.match.create({
      data: {
        matchCode: MATCH_CODE,
        tournamentId: tournament.id,
        homeTeamId: home.id,
        awayTeamId: away.id,
        state: 'PLAYING_XI_LOCKED',
        oversPerInnings: OVERS,
        maxOversPerBowler: MAX_OVERS_PER_BOWLER,
        groundLocation: 'Practice Ground',
      },
    }));
  await ensureSquad(match.id, home.id, home.playerIds, captainId);
  await ensureSquad(match.id, away.id, away.playerIds, captainId);

  if (!existingMatch || resetMatch) {
    await resetMatchToBallZero(match.id, home.id, away.id, scorerId, captainId);
  }

  const login = (mobile: string): string => mobile.replace(/^\+1/, '');
  console.log(
    [
      '',
      `Practice data ready (${existingMatch && !resetMatch ? 'match left as-is; pass --reset-match for ball 0' : 'match at ball 0'}).`,
      `  Match ${MATCH_CODE}: ${TEAMS[0].name} vs ${TEAMS[1].name}, ${OVERS} overs, ${TEAMS[0].name} won the toss and bats.`,
      `  Cockpit / mobile: /matches/${match.id}/score`,
      `  Password for every practice account (local only): ${PASSWORD}`,
      `  Admin   ${login(ADMIN_MOBILE)}`,
      `  Captain ${login(`${TEAMS[0].mobilePrefix}01`)} (${TEAMS[0].players[0]}, ${TEAMS[0].name})`,
      `  Scorer  ${login(`${TEAMS[1].mobilePrefix}12`)} (${TEAMS[1].players[11]}, ${TEAMS[1].name} substitute, scorer grant on ${MATCH_CODE})`,
      '',
    ].join('\n'),
  );
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
