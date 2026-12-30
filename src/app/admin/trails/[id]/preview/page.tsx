import { randomInt } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PreviewGame } from "@/components/admin/preview-game";
import { ProblemList } from "@/components/admin/problem-list";
import { AppError } from "@/lib/errors";
import { findProblems } from "@/lib/trail-content";
import { idSchema } from "@/lib/validation";
import { getTrail } from "@/server/services/trails";
import { requireActor } from "@/server/session";

export const metadata = { title: "Preview trail" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor();
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const trail = await getTrail(actor, id.data).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  const back = `/admin/trails/${trail.id}`;
  const problems = findProblems(trail.content);
  if (problems.length > 0) {
    return (
      <>
        <h1>Not ready to preview</h1>
        <ProblemList problems={problems} />
        <Link href={back} className="btn mt-6">
          Back to editing
        </Link>
      </>
    );
  }
  return (
    <>
      <p className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span>
          <strong>Preview of {trail.content.title}.</strong> Nothing here is saved.
        </span>
        <Link href={back} className="link">
          Back to editing
        </Link>
      </p>
      <PreviewGame
        content={trail.content}
        picks={trail.content.stops.map((stop) => randomInt(stop.questions.length))}
        exit={back}
      />
    </>
  );
}
