-- Incoming batter after a crease-vacating delivery (wicket / retired hurt).
-- Persisted on the delivery so undo of a later ball keeps them at the crease.
ALTER TABLE "Delivery" ADD COLUMN "incomingBatterUserId" TEXT;
ALTER TABLE "Delivery" ADD COLUMN "incomingBatterExternalId" TEXT;
