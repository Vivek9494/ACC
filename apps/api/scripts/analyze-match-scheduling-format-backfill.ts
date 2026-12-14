/**
 * Read-only analysis for backfilling Tournament.matchSchedulingFormat.
 *
 * Run: `pnpm exec ts-node -r tsconfig-paths/register scripts/analyze-match-scheduling-format-backfill.ts`
 * (from apps/api, with DATABASE_URL set)
 *
 * Proposed rules (null format only):
 *   groups exist → GROUP_STAGE_KNOCKOUT
 *   any active match with roundRobinPairKey → ROUND_ROBIN
 *   other active matches → MANUAL
 *   nothing → leave null
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const tournaments = await prisma.tournament.findMany({
    where: { isDeleted: false },
    select: {
      id: true,
      name: true,
      matchSchedulingFormat: true,
      ballType: true,
      _count: {
        select: {
          groups: true,
          matches: { where: { isDeleted: false } },
        },
      },
    },
  });

  let alreadySet = 0;
  let leaveNull = 0;
  let toGroupKnockout = 0;
  let toRoundRobin = 0;
  let toManual = 0;

  const samples: { id: string; name: string; proposed: string }[] = [];

  for (const row of tournaments) {
    if (row.matchSchedulingFormat != null) {
      alreadySet += 1;
      continue;
    }

    if (row._count.groups > 0) {
      toGroupKnockout += 1;
      if (samples.length < 8) {
        samples.push({ id: row.id, name: row.name, proposed: 'GROUP_STAGE_KNOCKOUT' });
      }
      continue;
    }

    if (row._count.matches === 0) {
      leaveNull += 1;
      continue;
    }

    const rrCount = await prisma.match.count({
      where: {
        tournamentId: row.id,
        isDeleted: false,
        roundRobinPairKey: { not: null },
      },
    });

    if (rrCount > 0) {
      toRoundRobin += 1;
      if (samples.length < 8) {
        samples.push({ id: row.id, name: row.name, proposed: 'ROUND_ROBIN' });
      }
      continue;
    }

    toManual += 1;
    if (samples.length < 8) {
      samples.push({ id: row.id, name: row.name, proposed: 'MANUAL' });
    }
  }

  console.log('=== matchSchedulingFormat backfill analysis (read-only) ===');
  console.log(`Active tournaments: ${tournaments.length}`);
  console.log(`Already have format: ${alreadySet}`);
  console.log(`Would set GROUP_STAGE_KNOCKOUT: ${toGroupKnockout}`);
  console.log(`Would set ROUND_ROBIN: ${toRoundRobin}`);
  console.log(`Would set MANUAL: ${toManual}`);
  console.log(`Would leave null (no groups/matches): ${leaveNull}`);
  console.log('Samples:', samples);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
