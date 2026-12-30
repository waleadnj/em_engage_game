import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";

export const metadata = { title: "New password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <NarrowPage title="Choose a new password">
      {typeof token === "string" ? <ResetPasswordForm token={token} /> : <p>This link has expired or was already used.</p>}
      <p>
        <Link href="/forgot-password" className="link">
          Ask for a new link
        </Link>
      </p>
    </NarrowPage>
  );
}
