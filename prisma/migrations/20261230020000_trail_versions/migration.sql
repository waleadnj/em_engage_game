-- Moves trails into versions and stages into a table. Existing trails, games, points and
-- student stages are converted, not dropped.

CREATE TYPE "VersionStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'RETIRED');
ALTER TYPE "Role" ADD VALUE 'CONTENT_AUTHOR';

-- Stages
CREATE TABLE "Stage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    CONSTRAINT "Stage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Stage_name_key" ON "Stage"("name");
INSERT INTO "Stage" ("id", "name", "description", "displayOrder") VALUES
  ('5f0c1c0e-1d5a-4c55-9f0a-000000000001', 'Discover', 'Beginning a college search.', 1),
  ('5f0c1c0e-1d5a-4c55-9f0a-000000000002', 'Explore', 'Inquiring or applying.', 2),
  ('5f0c1c0e-1d5a-4c55-9f0a-000000000003', 'Experience', 'Admitted and deciding.', 3),
  ('5f0c1c0e-1d5a-4c55-9f0a-000000000004', 'Belong', 'Deposited and getting ready to start.', 4);

ALTER TABLE "StudentProfile" ADD COLUMN "stageId" TEXT;
UPDATE "StudentProfile" p SET "stageId" = s."id" FROM "Stage" s WHERE upper(s."name") = p."journeyStage"::text;
ALTER TABLE "StudentProfile" ALTER COLUMN "stageId" SET NOT NULL, DROP COLUMN "journeyStage";
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_stageId_fkey"
  FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Versions
CREATE TABLE "MissionVersion" (
    "id" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'DRAFT',
    "content" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "reviewNote" TEXT,
    "editedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MissionVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MissionVersion_missionId_number_key" ON "MissionVersion"("missionId", "number");
ALTER TABLE "MissionVersion" ADD CONSTRAINT "MissionVersion_missionId_fkey"
  FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MissionVersion" ADD CONSTRAINT "MissionVersion_editedById_fkey"
  FOREIGN KEY ("editedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "MissionVersion_one_open" ON "MissionVersion" ("missionId") WHERE "status" IN ('DRAFT', 'IN_REVIEW');

ALTER TABLE "Mission" ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "publishedVersionId" TEXT;
UPDATE "Mission" m SET "displayOrder" = o.n
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS n FROM "Mission") o WHERE o."id" = m."id";

-- Deal each trail's questions out across its stops. Question and option IDs stay the same, so
-- games already played still match their questions.
WITH dealt AS (
  SELECT quiz."missionId", quiz."questionCount", q."id", q."questionText", q."explanation",
    (row_number() OVER (PARTITION BY quiz."id" ORDER BY q."category", q."id") - 1) % quiz."questionCount" AS stop
  FROM "Quiz" quiz
  JOIN "QuizQuestion" q ON q."category" = ANY (quiz."categories")
  WHERE q."status" = 'PUBLISHED' OR EXISTS (SELECT 1 FROM "QuizAnswer" a WHERE a."questionId" = q."id")
), stops AS (
  SELECT d."missionId", d.stop, jsonb_agg(jsonb_build_object(
      'id', d."id",
      'text', d."questionText",
      'explanation', d."explanation",
      'options', (SELECT jsonb_agg(jsonb_build_object('id', o."id", 'text', o."optionText") ORDER BY o."id")
                  FROM "QuizOption" o WHERE o."questionId" = d."id"),
      'correctOptionId', (SELECT o."id" FROM "QuizOption" o WHERE o."questionId" = d."id" AND o."isCorrect")
    ) ORDER BY d."id") AS questions
  FROM dealt d GROUP BY d."missionId", d.stop
), trails AS (
  SELECT s."missionId", jsonb_agg(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'name', coalesce((ARRAY['Library', 'Lecture hall', 'The quad', 'Studio', 'Stadium'])[s.stop + 1], 'Stop ' || (s.stop + 1)),
      'reading', '', 'videoUrl', '', 'transcript', '',
      'questions', s.questions
    ) ORDER BY s.stop) AS stops
  FROM stops s GROUP BY s."missionId"
)
INSERT INTO "MissionVersion" ("id", "missionId", "number", "status", "content", "publishedAt", "updatedAt")
SELECT gen_random_uuid()::text, m."id", 1,
  (CASE m."status" WHEN 'DRAFT' THEN 'DRAFT' ELSE 'PUBLISHED' END)::"VersionStatus",
  jsonb_build_object(
    'title', m."title",
    'description', m."description",
    'audience', m."audience"::text,
    'stageIds', coalesce((SELECT jsonb_agg(st."id" ORDER BY st."displayOrder") FROM "Stage" st
                          WHERE upper(st."name") = ANY (m."eligibleStages"::text[])), '[]'::jsonb),
    'pointValue', m."pointValue",
    'estimatedMinutes', m."estimatedMinutes",
    'stops', coalesce(t.stops, '[]'::jsonb)
  ),
  CASE m."status" WHEN 'DRAFT' THEN NULL ELSE m."updatedAt" END,
  m."updatedAt"
FROM "Mission" m LEFT JOIN trails t ON t."missionId" = m."id";

UPDATE "Mission" m SET "publishedVersionId" = v."id"
  FROM "MissionVersion" v WHERE v."missionId" = m."id" AND v."status" = 'PUBLISHED';
CREATE UNIQUE INDEX "Mission_publishedVersionId_key" ON "Mission"("publishedVersionId");
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_publishedVersionId_fkey"
  FOREIGN KEY ("publishedVersionId") REFERENCES "MissionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Point games at the version they were played on
ALTER TABLE "QuizAttempt" ADD COLUMN "missionId" TEXT, ADD COLUMN "versionId" TEXT;
UPDATE "QuizAttempt" a SET "missionId" = q."missionId", "versionId" = v."id"
  FROM "Quiz" q JOIN "MissionVersion" v ON v."missionId" = q."missionId" WHERE q."id" = a."quizId";
ALTER TABLE "QuizAttempt" ALTER COLUMN "missionId" SET NOT NULL, ALTER COLUMN "versionId" SET NOT NULL;
ALTER TABLE "QuizAttempt" DROP CONSTRAINT "QuizAttempt_quizId_fkey";
DROP INDEX "QuizAttempt_userId_quizId_idx";
DROP INDEX "QuizAttempt_one_open";
ALTER TABLE "QuizAttempt" DROP COLUMN "quizId";
CREATE INDEX "QuizAttempt_userId_missionId_idx" ON "QuizAttempt"("userId", "missionId");
CREATE UNIQUE INDEX "QuizAttempt_one_open" ON "QuizAttempt" ("userId", "missionId") WHERE "completedAt" IS NULL;
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_missionId_fkey"
  FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_versionId_fkey"
  FOREIGN KEY ("versionId") REFERENCES "MissionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Remove what the versions now hold
ALTER TABLE "QuizAnswer" DROP CONSTRAINT "QuizAnswer_questionId_fkey", DROP CONSTRAINT "QuizAnswer_optionId_fkey";
DROP TABLE "QuizOption";
DROP TABLE "QuizQuestion";
DROP TABLE "Quiz";
ALTER TABLE "Mission" DROP COLUMN "audience", DROP COLUMN "category", DROP COLUMN "description",
  DROP COLUMN "eligibleStages", DROP COLUMN "estimatedMinutes", DROP COLUMN "pointValue", DROP COLUMN "title";
DROP TYPE "JourneyStage";
DROP TYPE "MissionCategory";
