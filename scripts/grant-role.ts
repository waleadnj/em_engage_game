/** Grants a role to an existing account: npm run admin:grant -- person@example.edu SYSTEM_ADMIN */
import "dotenv/config";
import { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

const [email, role] = process.argv.slice(2);
if (!email || !role || !(role in Role)) {
  console.error(`Usage: npm run admin:grant -- <email> <${Object.keys(Role).join("|")}>`);
  process.exit(1);
}
const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
if (!user) {
  console.error("No account has that email. Register it on the site first.");
  process.exit(1);
}
await db.$transaction([
  db.user.update({ where: { id: user.id }, data: { role: role as Role } }),
  db.auditLog.create({
    data: {
      action: "role_granted",
      entityType: "User",
      entityId: user.id,
      summary: `Role changed from ${user.role} to ${role} by server command`,
    },
  }),
]);
await db.$disconnect();
console.log(`Role changed from ${user.role} to ${role}.`);
