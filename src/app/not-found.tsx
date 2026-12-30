import Link from "next/link";
import { NarrowPage } from "@/components/narrow-page";

export default function NotFound() {
  return (
    <NarrowPage title="This trail doesn't go anywhere">
      <p>The page may have moved, or it isn&apos;t open to your account.</p>
      <Link href="/start" className="btn justify-self-start">
        Back to the start
      </Link>
    </NarrowPage>
  );
}
