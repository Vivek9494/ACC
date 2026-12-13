-- Manual Match Status card audit fields (Delayed / Rain / Cancel / restore).
ALTER TABLE "Match" ADD COLUMN "statusUpdatedAt" TIMESTAMP(3);
ALTER TABLE "Match" ADD COLUMN "statusUpdatedByUserId" TEXT;
ALTER TABLE "Match" ADD COLUMN "statusChangeReason" TEXT;
