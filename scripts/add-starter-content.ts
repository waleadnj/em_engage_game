/**
 * Prepares a new site: npm run content:starter
 * Adds the starting levels and badges, and the first ten campus places as drafts for staff to check.
 * With "-- --samples", for a trial: publishes the places, and adds sample trails. Never adds accounts.
 */
import "dotenv/config";
import { db } from "@/lib/db";
import { moreMissions } from "../prisma/sample-content";
import { addSampleTrails, addStarterPlaces, addStarterRewards, seedContent } from "../prisma/seed-content";

if (process.argv.includes("--samples")) {
  await seedContent();
  await addSampleTrails(moreMissions);
  console.log("Levels, badges, sample trails and campus places are in.");
} else {
  await addStarterRewards();
  await addStarterPlaces(false);
  console.log("Levels, badges and campus places are in. New places are drafts, so nobody sees them until they're published.");
}
await db.$disconnect();
