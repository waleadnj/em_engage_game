import "dotenv/config";
import { isDevelopment } from "@/lib/config";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import { moreMissions } from "./sample-content";
import { addSampleTrails, seedContent } from "./seed-content";

if (!isDevelopment()) {
  console.error("Sample data is for development only. Set APP_ENV=development to use it.");
  process.exit(1);
}

/** Fictional local accounts. This script refuses to run in production. */
const PASSWORD = "quest-local-only";
const accounts = [
  { email: "student@example.test", name: "Sample Student", role: "STUDENT" },
  { email: "parent@example.test", name: "Sample Parent", role: "PARENT" },
  { email: "writer@example.test", name: "Sample Writer", role: "CONTENT_AUTHOR" },
  { email: "publisher@example.test", name: "Sample Publisher", role: "CONTENT_ADMIN" },
  { email: "admin@example.test", name: "Sample Admin", role: "SYSTEM_ADMIN" },
] as const;

await seedContent();
await addSampleTrails(moreMissions);
for (const { email, name, role } of accounts) {
  if (await db.user.findUnique({ where: { email } })) continue;
  await auth().api.signUpEmail({ body: { email, name, password: PASSWORD } });
  await db.user.update({ where: { email }, data: { role, emailVerified: true } });
}
await db.devEmail.deleteMany({ where: { to: { in: accounts.map((account) => account.email) } } });
await db.$disconnect();

console.log(`Sample data is ready. Accounts (password "${PASSWORD}"):`);
for (const { email, role } of accounts) console.log(`  ${email}  ${role}`);
