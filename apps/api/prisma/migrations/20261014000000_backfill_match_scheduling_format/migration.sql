-- Backfill Tournament.matchSchedulingFormat when null (analysis-driven).
-- Priority: groups → GROUP_STAGE_KNOCKOUT; roundRobinPairKey matches → ROUND_ROBIN;
-- other active matches → MANUAL; otherwise leave null.

-- 1) Groups exist
UPDATE "Tournament" t
SET "matchSchedulingFormat" = 'GROUP_STAGE_KNOCKOUT'
WHERE t."isDeleted" = false
  AND t."matchSchedulingFormat" IS NULL
  AND EXISTS (
    SELECT 1 FROM "TournamentGroup" g WHERE g."tournamentId" = t."id"
  );

-- 2) Round-robin pair marker on any active match
UPDATE "Tournament" t
SET "matchSchedulingFormat" = 'ROUND_ROBIN'
WHERE t."isDeleted" = false
  AND t."matchSchedulingFormat" IS NULL
  AND EXISTS (
    SELECT 1
    FROM "Match" m
    WHERE m."tournamentId" = t."id"
      AND m."isDeleted" = false
      AND m."roundRobinPairKey" IS NOT NULL
  );

-- 3) Any other active matches → MANUAL
UPDATE "Tournament" t
SET "matchSchedulingFormat" = 'MANUAL'
WHERE t."isDeleted" = false
  AND t."matchSchedulingFormat" IS NULL
  AND EXISTS (
    SELECT 1
    FROM "Match" m
    WHERE m."tournamentId" = t."id"
      AND m."isDeleted" = false
  );
