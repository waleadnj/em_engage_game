import { db } from "@/lib/db";
import { auth } from "@/server/auth";

/** Printed in the README, so it must never open an account on a public site. */
export const PUBLIC_PASSWORD = "quest-local-only";

/** Fictional people, one for each kind of account. */
export const sampleAccounts = [
  { email: "student@example.test", name: "Sample Student", role: "STUDENT" },
  { email: "parent@example.test", name: "Sample Parent", role: "PARENT" },
  { email: "writer@example.test", name: "Sample Writer", role: "CONTENT_AUTHOR" },
  { email: "publisher@example.test", name: "Sample Publisher", role: "CONTENT_ADMIN" },
  { email: "admin@example.test", name: "Sample Admin", role: "SYSTEM_ADMIN" },
] as const;
const emails = sampleAccounts.map((account) => account.email);

/** Adds the accounts that are missing. Leaves the others alone. */
export async function addSampleAccounts(password: string) {
  for (const { email, name, role } of sampleAccounts) {
    if (await db.user.findUnique({ where: { email } })) continue;
    await auth().api.signUpEmail({ body: { email, name, password } });
    await db.user.update({ where: { email }, data: { role, emailVerified: true } });
  }
  await db.devEmail.deleteMany({ where: { to: { in: emails } } });
}

/**
 * For a demonstration site, where many people share these accounts. Gives all of them this password, and
 * puts back any name, role or password that a visitor changed. Everyone using one is signed out.
 */
export async function openSampleAccounts(password: string) {
  if (password.length < 10 || password.length > 128) throw new Error("Use 10 to 128 characters for the password.");
  if (password === PUBLIC_PASSWORD) throw new Error("That password is public. Choose another.");
  await addSampleAccounts(password);
  const { password: passwords } = await auth().$context;
  for (const { email, name, role } of sampleAccounts) {
    const hash = await passwords.hash(password);
    await db.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { email }, data: { name, role, emailVerified: true, status: "ACTIVE" } });
      await tx.account.updateMany({ where: { userId: user.id, providerId: "credential" }, data: { password: hash } });
      await tx.session.deleteMany({ where: { userId: user.id } });
    });
  }
}

/** Nobody can use the sample accounts until they're opened again. Their progress is kept. */
export async function closeSampleAccounts() {
  await db.$transaction([
    db.user.updateMany({ where: { email: { in: emails } }, data: { status: "SUSPENDED" } }),
    db.session.deleteMany({ where: { user: { email: { in: emails } } } }),
  ]);
}
