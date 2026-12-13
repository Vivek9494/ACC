/**
 * Read-only inventory of tournaments with provinceId = NULL.
 * Use this to assign provinces before adding a NOT NULL migration.
 *
 * Usage (from apps/api):
 *   pnpm exec ts-node -r tsconfig-paths/register scripts/list-tournaments-without-province.ts
 */
import 'dotenv/config';

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const rows = await prisma.tournament.findMany({
    where: { provinceId: null },
    select: {
      id: true,
      name: true,
      year: true,
      type: true,
      ballType: true,
      createdAt: true,
      isDeleted: true,
      createdByUserId: true,
      centerLinks: {
        select: {
          center: {
            select: {
              id: true,
              name: true,
              province: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const organizerIds = [...new Set(rows.map((row) => row.createdByUserId))];
  const organizers = await prisma.user.findMany({
    where: { id: { in: organizerIds } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      mobileNumber: true,
      role: true,
      center: {
        select: {
          id: true,
          name: true,
          province: { select: { id: true, name: true } },
        },
      },
    },
  });
  const organizerById = new Map(organizers.map((user) => [user.id, user]));

  console.log(`Tournaments with provinceId = NULL: ${rows.length}\n`);

  for (const row of rows) {
    const organizer = organizerById.get(row.createdByUserId);
    const organizerLabel = organizer
      ? `${organizer.firstName} ${organizer.lastName} (${organizer.role}, ${organizer.mobileNumber})`
      : `(missing organizer ${row.createdByUserId})`;
    const organizerProvince = organizer?.center?.province
      ? `${organizer.center.province.name} (${organizer.center.province.id})`
      : 'unknown';

    const linked = row.centerLinks.map((link) => {
      const p = link.center.province;
      return `${link.center.name} → ${p ? `${p.name} (${p.id})` : 'no province'}`;
    });

    console.log(
      [
        `- ${row.id}`,
        `  name: ${row.name} (${row.year})`,
        `  type/ball: ${row.type} / ${row.ballType}`,
        `  created: ${row.createdAt.toISOString()}`,
        `  deleted: ${row.isDeleted}`,
        `  organizer: ${organizerLabel}`,
        `  organizer center province: ${organizerProvince}`,
        `  linked centers: ${linked.length === 0 ? '(none)' : linked.join('; ')}`,
      ].join('\n'),
    );
  }
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
