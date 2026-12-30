import Link from "next/link";
import { NarrowPage } from "@/components/narrow-page";
import { isDevelopment } from "@/lib/config";

export const metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <NarrowPage title="Check your email">
      <p>If that address is new to us, we&apos;ve sent a link to confirm it. Open the link to start your quest.</p>
      {isDevelopment() && (
        <p className="rounded-lg bg-sage px-4 py-3">
          Test version: no email is really sent.{" "}
          <Link href="/dev/outbox" className="link">
            Open the test outbox
          </Link>
        </p>
      )}
    </NarrowPage>
  );
}
