/**
 * One-off backfill of Tournament.tournamentTypeDefinitionId for APL (all-centres) Tennis
 * tournaments created before the column existed (migration 20261218090000).
 *
 * Matches the Edit form's centre rule: a Tennis type in the tournament's province whose
 * centre set equals the tournament's linked centres. Zero matches → NO MATCH, several →
 * AMBIGUOUS; neither is ever written. Inter-Center / single-centre rows stay null.
 * Only rows with a null id are read, so re-running is a no-op once applied.
 *
 * Usage (from apps/api; dry-run unless --apply):
 *   pnpm exec ts-node -r tsconfig-paths/register scripts/backfill-tournament-type.ts
 *   pnpm exec ts-node -r tsconfig-paths/register scripts/backfill-tournament-type.ts --apply
 */
import 'dotenv/config';

import { BallType, PrismaClient, TournamentType } from '@prisma/client';

interface TypeCandidate {
  id: string;
  name: string;
  provinceId: string;
  centerIds: readonly string[];
}

export type TypeMatch =
  | { kind: 'skipped'; reason: string }
  | { kind: 'noMatch' }
  | { kind: 'ambiguous'; names: string[] }
  | { kind: 'matched'; id: string; name: string };

export function matchTournamentType(
  tournament: { type: TournamentType; provinceId: string | null; centerIds: readonly string[] },
  definitions: readonly TypeCandidate[],
): TypeMatch {
  if (tournament.type !== TournamentType.APL) return { kind: 'skipped', reason: tournament.type };
  if (!tournament.provinceId) return { kind: 'skipped', reason: 'no province' };
  const wanted = new Set(tournament.centerIds);
  const matches = definitions.filter(
    (def) =>
      def.provinceId === tournament.provinceId &&
      wanted.size > 0 &&
      def.centerIds.length === wanted.size &&
      def.centerIds.every((id) => wanted.has(id)),
  );
  const [match, ...others] = matches;
  if (!match) return { kind: 'noMatch' };
  if (others.length > 0) return { kind: 'ambiguous', names: matches.map((m) => m.name) };
  return { kind: 'matched', id: match.id, name: match.name };
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  const apply = process.argv.includes('--apply');
  try {
    const rows = await prisma.tournament.findMany({
      where: { ballType: BallType.TENNIS, isDeleted: false, tournamentTypeDefinitionId: null },
      select: {
        id: true,
        name: true,
        type: true,
        provinceId: true,
        province: { select: { name: true } },
        centerLinks: { select: { centerId: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const definitions = (
      await prisma.tournamentTypeDefinition.findMany({
        where: { ballType: BallType.TENNIS, isDeleted: false },
        select: { id: true, name: true, provinceId: true, centerLinks: { select: { centerId: true } } },
      })
    ).map((def) => ({ ...def, centerIds: def.centerLinks.map((link) => link.centerId) }));

    const counts = { matched: 0, noMatch: 0, ambiguous: 0, skipped: 0 };
    for (const row of rows) {
      const label = `${row.id}  ${row.name}  [${row.province?.name ?? 'no province'}]`;
      const result = matchTournamentType(
        { type: row.type, provinceId: row.provinceId, centerIds: row.centerLinks.map((l) => l.centerId) },
        definitions,
      );
      counts[result.kind] += 1;
      switch (result.kind) {
        case 'skipped':
          console.log(`${label}  SKIPPED (${result.reason})`);
          break;
        case 'noMatch':
          console.log(`${label}  NO MATCH`);
          break;
        case 'ambiguous':
          console.log(`${label}  AMBIGUOUS — multiple types match (${result.names.join(', ')})`);
          break;
        case 'matched':
          console.log(`${label}  → ${result.name} (${result.id})`);
          if (apply) {
            await prisma.tournament.updateMany({
              where: { id: row.id, tournamentTypeDefinitionId: null },
              data: { tournamentTypeDefinitionId: result.id },
            });
          }
          break;
      }
    }

    console.log(
      `\n${apply ? 'APPLIED' : 'DRY RUN (pass --apply to write)'}: matched ${counts.matched}, no match ${counts.noMatch}, ambiguous ${counts.ambiguous}, skipped ${counts.skipped}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
