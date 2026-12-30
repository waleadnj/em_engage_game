import Link from "next/link";
import { SignUpForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";

export const metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <NarrowPage title="Create your account">
      <SignUpForm />
      <p>
        Already have one?{" "}
        <Link href="/sign-in" className="link">
          Sign in
        </Link>
      </p>
    </NarrowPage>
  );
}
