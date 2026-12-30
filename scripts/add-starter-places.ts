/** Adds the first ten Galloway places as drafts, for staff to check and publish: npm run places:starter */
import "dotenv/config";
import { db } from "@/lib/db";
import { addStarterPlaces } from "../prisma/seed-content";

await addStarterPlaces(false);
await db.$disconnect();
console.log("The starter places are in. Any that were new are drafts, so nobody sees them until they're published.");
