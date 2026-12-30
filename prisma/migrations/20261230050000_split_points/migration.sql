-- Points now come from two places: finishing a trail, and each correct answer.
CREATE TYPE "PointKind" AS ENUM ('TRAIL_FINISHED', 'CORRECT_ANSWERS', 'ADJUSTMENT');
-- Everything earned so far was for finishing.
ALTER TABLE "PointTransaction" ADD COLUMN "kind" "PointKind" NOT NULL DEFAULT 'TRAIL_FINISHED';
ALTER TABLE "PointTransaction" ALTER COLUMN "kind" DROP DEFAULT;

-- A trail worth 100 with five stops becomes 50 for finishing and 20 for each correct answer.
UPDATE "MissionVersion" SET "content" = ("content" - 'pointValue') || jsonb_build_object(
  'finishPoints', ceil(("content"->>'pointValue')::numeric / 2)::int,
  'answerPoints', least(100, round(("content"->>'pointValue')::numeric / greatest(1, jsonb_array_length("content"->'stops'))))::int
);
