import { redirect } from "next/navigation";
import { NarrowPage } from "@/components/narrow-page";
import { OnboardingForm } from "@/components/onboarding-form";
import { homePath } from "@/server/permissions";
import { requireActor } from "@/server/session";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const actor = await requireActor();
  if (homePath(actor) !== "/onboarding") redirect(homePath(actor));
  const thisYear = new Date().getFullYear();
  return (
    <NarrowPage title={`Welcome, ${actor.name}`}>
      <p>
        Each trail has a few stops with a question at every one. You earn points for
        finishing and for every right answer, which lead to new levels and badges. Wrong answers still move you forward, and
        you can replay any trail to beat your best score.
      </p>
      <p>
        We save your answers and progress so you can carry on later. Taking part is up to you, and it never affects
        admission, scholarships or aid.
      </p>
      <OnboardingForm
        isStudent={actor.role === "STUDENT"}
        years={Array.from({ length: 7 }, (_, offset) => thisYear + offset)}
      />
    </NarrowPage>
  );
}
