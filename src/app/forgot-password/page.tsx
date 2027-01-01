import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { NarrowPage } from "@/components/narrow-page";
import { emailIsOn, isDevelopment } from "@/lib/config";
import { getSettings } from "@/server/services/settings";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  if (!emailIsOn()) {
    const { contactEmail } = await getSettings();
    return (
      <NarrowPage title="Reset your password">
        <p>
          This site doesn&apos;t send email. Ask an administrator for a reset link
          {contactEmail ? (
            <>
              {" "}
              at{" "}
              <a href={`mailto:${contactEmail}`} className="link break-words">
                {contactEmail}
              </a>
            </>
          ) : (
            ""
          )}
          . It lets you choose a new password.
        </p>
      </NarrowPage>
    );
  }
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
