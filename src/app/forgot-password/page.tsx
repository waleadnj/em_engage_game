import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";
import { isDevelopment } from "@/lib/config";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <NarrowPage title="Reset your password">
      <p>Enter the email you signed up with.</p>
      <ForgotPasswordForm />
      {isDevelopment() && (
        <p className="bg-tint px-4 py-3">
          Test version: no email is really sent.{" "}
          <Link href="/dev/outbox" className="link">
            Open the test outbox
          </Link>
        </p>
      )}
    </NarrowPage>
  );
}
