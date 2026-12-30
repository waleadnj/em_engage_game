ALTER TABLE "Badge" ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'star';

-- Ten trails can earn 1,500 points, so the old top level was out of reach. Changes only untouched sample levels.
UPDATE "Level" SET "minimumPoints" = 800 WHERE "name" = 'Trailblazer' AND "minimumPoints" = 900;
UPDATE "Level" SET "minimumPoints" = 1300 WHERE "name" = 'Quest Legend' AND "minimumPoints" = 1600;
