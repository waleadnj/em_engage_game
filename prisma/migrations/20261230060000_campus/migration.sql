CREATE TABLE "PlaceVisit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mapId" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "foundAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "solvedAt" TIMESTAMP(3),
    CONSTRAINT "PlaceVisit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlaceVisit_userId_mapId_placeId_key" ON "PlaceVisit"("userId", "mapId", "placeId");
ALTER TABLE "PlaceVisit" ADD CONSTRAINT "PlaceVisit_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SiteSettings" ADD COLUMN "campusEnabled" BOOLEAN NOT NULL DEFAULT true;
