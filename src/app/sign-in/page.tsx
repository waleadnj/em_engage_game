import Link from "next/link";
import { SignInForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return (
    <NarrowPage title="Sign in">
      {reset === "done" && <p role="status">Your password is changed. Sign in with the new one.</p>}
      <SignInForm />
      <p>
        <Link href="/forgot-password" className="link">
          Forgot your password?
        </Link>
      </p>
      <p>
        New here?{" "}
        <Link href="/sign-up" className="link">
          Create an account
        </Link>
      </p>
    </NarrowPage>
  );
}
