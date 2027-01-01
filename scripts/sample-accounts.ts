/**
 * Opens or closes the sample accounts on a demonstration site. Use ./osprey.sh sample-accounts on a server.
 * "on" reads their new password from standard input, so that it never shows in a list of running programs.
 */
import "dotenv/config";
import { text } from "node:stream/consumers";
import { db } from "@/lib/db";
import { closeSampleAccounts, openSampleAccounts, sampleAccounts } from "../prisma/sample-accounts";

const [choice] = process.argv.slice(2);
try {
  if (choice === "on") {
    await openSampleAccounts((await text(process.stdin)).replace(/\r?\n$/, ""));
    console.log("The sample accounts are open:");
    for (const { email, name } of sampleAccounts) console.log(`  ${email}  ${name}`);
  } else if (choice === "off") {
    await closeSampleAccounts();
    console.log("The sample accounts are closed.");
  } else throw new Error("Say on or off.");
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
await db.$disconnect();
