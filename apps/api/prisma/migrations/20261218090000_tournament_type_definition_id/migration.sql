-- Saved APL catalog type, so Edit Tournament can pre-select it.
-- Nullable: existing rows keep null (Edit falls back to matching by centers).
ALTER TABLE "Tournament" ADD COLUMN "tournamentTypeDefinitionId" TEXT;

ALTER TABLE "Tournament"
  ADD CONSTRAINT "Tournament_tournamentTypeDefinitionId_fkey"
  FOREIGN KEY ("tournamentTypeDefinitionId") REFERENCES "TournamentTypeDefinition"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
