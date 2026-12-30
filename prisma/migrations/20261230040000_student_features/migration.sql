ALTER TABLE "StudentProfile" ADD COLUMN "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SiteSettings" ADD COLUMN "contactEmail" TEXT;
CREATE INDEX "PointTransaction_createdAt_idx" ON "PointTransaction"("createdAt");
