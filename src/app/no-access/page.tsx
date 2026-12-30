import { NarrowPage } from "@/components/narrow-page";
import { requireActor } from "@/server/session";

export const metadata = { title: "Nothing here yet" };

export default async function NoAccessPage() {
  await requireActor();
  return (
    <NarrowPage title="Nothing here for your account yet">
      <p>You&apos;re signed in, but your role has no pages in this version. Ask a system administrator if you expected some.</p>
    </NarrowPage>
  );
}
