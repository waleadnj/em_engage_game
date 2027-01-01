/** Checks the email settings: npm run email:test -- you@example.edu */
import "dotenv/config";
import { config, emailIsOn } from "@/lib/config";
import { emailAdapter } from "@/server/integrations/email";

const [to] = process.argv.slice(2);
if (!to) {
  console.error("Usage: npm run email:test -- <email>");
  process.exit(1);
}
if (!emailIsOn()) {
  console.error("Email is off. Set EMAIL_ADAPTER to smtp and fill in the SMTP settings first.");
  process.exit(1);
}
try {
  await emailAdapter().send({ to, subject: "Osprey Quest test email", url: config().APP_URL });
  console.log("The email service accepted the message. Check the inbox, and the spam folder.");
} catch (error) {
  console.error(`The email wasn't sent: ${(error as Error).message}`);
  process.exit(1);
}
