-- Manual Pending/OUT → IN moves after poll close (source + markedBy + previousResponse).
CREATE TYPE "PollVoteSource" AS ENUM ('VOTE', 'MANUAL');
CREATE TYPE "PollVotePreviousResponse" AS ENUM ('PENDING', 'OUT');

ALTER TABLE "PollVote" ADD COLUMN "source" "PollVoteSource" NOT NULL DEFAULT 'VOTE';
ALTER TABLE "PollVote" ADD COLUMN "markedByUserId" TEXT;
ALTER TABLE "PollVote" ADD COLUMN "markedAt" TIMESTAMP(3);
ALTER TABLE "PollVote" ADD COLUMN "previousResponse" "PollVotePreviousResponse";

ALTER TABLE "PollVote" ADD CONSTRAINT "PollVote_markedByUserId_fkey" FOREIGN KEY ("markedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "PollVote_markedByUserId_idx" ON "PollVote"("markedByUserId");
