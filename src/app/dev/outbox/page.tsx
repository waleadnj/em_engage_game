import { notFound } from "next/navigation";
import { NarrowPage } from "@/components/narrow-page";
import { isDevelopment } from "@/lib/config";
import { readDevOutbox } from "@/server/services/dev-outbox";

export const metadata = { title: "Test outbox" };

export default async function OutboxPage() {
  if (!isDevelopment()) notFound();
  const emails = await readDevOutbox();
  return (
    <NarrowPage title="Test outbox">
      <p>Emails the site would have sent. This page exists only in the test version.</p>
      {emails.length === 0 && <p>Nothing here yet. Create an account or reset a password to see its email.</p>}
      <ul className="grid gap-3">
        {emails.map((email) => (
          <li key={email.id} className="panel p-5">
            <p className="font-semibold">{email.subject}</p>
            <p className="break-all text-sm text-muted">To {email.to}</p>
            <a href={email.url} className="link mt-2 inline-block">
              {email.subject.startsWith("Reset") ? "Reset password for" : "Confirm"} {email.to}
            </a>
          </li>
        ))}
      </ul>
    </NarrowPage>
  );
}
