import "dotenv/config";
import { isDevelopment } from "@/lib/config";
import { db } from "@/lib/db";
import { addSampleAccounts, PUBLIC_PASSWORD, sampleAccounts } from "./sample-accounts";
import { moreMissions } from "./sample-content";
import { addSampleTrails, seedContent } from "./seed-content";

if (!isDevelopment()) {
  console.error("Sample data is for development only. Set APP_ENV=development to use it.");
  process.exit(1);
}

await seedContent();
await addSampleTrails(moreMissions);
await addSampleAccounts(PUBLIC_PASSWORD);
await db.$disconnect();

console.log(`Sample data is ready. Accounts (password "${PUBLIC_PASSWORD}"):`);
for (const { email, role } of sampleAccounts) console.log(`  ${email}  ${role}`);
