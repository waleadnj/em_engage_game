import Link from "next/link";
import { SignInForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <NarrowPage title="Sign in">
      <SignInForm />
      <p>
        New here?{" "}
        <Link href="/sign-up" className="link">
          Create an account
        </Link>
      </p>
    </NarrowPage>
  );
}
