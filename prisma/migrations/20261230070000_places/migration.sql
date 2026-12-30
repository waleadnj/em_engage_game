CREATE TABLE "CampusPlace" (
    "id" TEXT NOT NULL,
    "mapId" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "published" JSONB,
    "draft" JSONB,
    "inReview" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "reviewNote" TEXT,
    "editedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CampusPlace_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CampusPlace_has_content" CHECK ("published" IS NOT NULL OR "draft" IS NOT NULL)
);
CREATE INDEX "CampusPlace_mapId_idx" ON "CampusPlace"("mapId");
ALTER TABLE "CampusPlace" ADD CONSTRAINT "CampusPlace_editedById_fkey"
  FOREIGN KEY ("editedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Photo" (
    "id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);
