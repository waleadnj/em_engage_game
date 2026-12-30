/**
 * Prepares a new site: npm run content:starter
 * Adds the starting levels and badges, and the first ten campus places as drafts for staff to check.
 */
import "dotenv/config";
import { db } from "@/lib/db";
import { addStarterPlaces, addStarterRewards } from "../prisma/seed-content";

await addStarterRewards();
await addStarterPlaces(false);
await db.$disconnect();
console.log("Levels, badges and campus places are in. New places are drafts, so nobody sees them until they're published.");
