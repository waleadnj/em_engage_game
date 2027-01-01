"use client";

import { createAuthClient } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormMessage } from "@/components/form-message";
import { useReady } from "@/components/use-ready";
import { displayNameSchema } from "@/lib/validation";

const authClient = createAuthClient();
const AFTER_SIGN_IN = "/start";

type Failure = { status: number; message?: string | undefined };

function explain({ status, message }: Failure) {
  if (status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (status === 0 || status >= 500) return "We couldn't reach the server. Please try again.";
  return message ?? "Please check your details and try again.";
}

function AuthForm({
  submit,
  button,
  children,
}: {
  submit: (form: FormData) => Promise<string | null>;
  button: string;
  children: ReactNode;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ready = useReady();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage(null);
    setMessage(await submit(form).catch(() => explain({ status: 0 })));
    setPending(false);
  }

  // method="post" keeps passwords out of the address bar if scripts have not loaded yet.
  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-5">
      {children}
      <FormMessage message={message} />
      <button className="btn" disabled={pending || !ready}>
        {button}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return <p role="status">If that email has an account, we&apos;ve sent a link to reset the password. It works for one hour.</p>;
  }
  return (
    <AuthForm
      button="Send reset link"
      submit={async (form) => {
        const { error } = await authClient.requestPasswordReset({ email: text(form, "email"), redirectTo: "/reset-password" });
        if (error) return explain(error);
        setSent(true);
        return null;
      }}
    >
      <Field name="email" type="email" label="Email" autoComplete="email" />
    </AuthForm>
  );
}

const newPassword = { type: "password", hint: "At least 10 characters.", minLength: 10, maxLength: 128, autoComplete: "new-password" };

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  return (
    <AuthForm
      button="Save new password"
      submit={async (form) => {
        const { error } = await authClient.resetPassword({ newPassword: text(form, "newPassword"), token });
        if (error?.code === "INVALID_TOKEN") return "This link has expired or was already used. Ask for a new one.";
        if (error) return explain(error);
        router.push("/sign-in?reset=done");
        return null;
      }}
    >
      <Field name="newPassword" label="New password" {...newPassword} />
    </AuthForm>
  );
}

export function ChangePasswordForm() {
  const [changes, setChanges] = useState(0);
  return (
    <>
      <AuthForm
        // A new key empties the fields afterward.
        key={changes}
        button="Change password"
        submit={async (form) => {
          const { error } = await authClient.changePassword({
            currentPassword: text(form, "currentPassword"),
            newPassword: text(form, "newPassword"),
            revokeOtherSessions: true,
          });
          if (error?.code === "INVALID_PASSWORD") return "Your current password isn't right.";
          if (error) return explain(error);
          setChanges(changes + 1);
          return null;
        }}
      >
        <Field name="currentPassword" type="password" label="Current password" autoComplete="current-password" />
        <Field name="newPassword" label="New password" {...newPassword} />
      </AuthForm>
      <p role="status" className="font-game text-lg leading-none text-good">
        {changes > 0 ? "Password changed. Other devices are signed out." : ""}
      </p>
    </>
  );
}

function Field({ label, hint, name, ...input }: { label: string; hint?: string; name: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <input id={name} name={name} required className="input mt-1.5" aria-describedby={hint && `${name}-hint`} {...input} />
    </div>
  );
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

export function SignUpForm({ emailIsOn }: { emailIsOn: boolean }) {
  const router = useRouter();
  return (
    <AuthForm
      button="Create account"
      submit={async (form) => {
        const name = displayNameSchema.safeParse(form.get("name"));
        if (!name.success) return name.error.issues[0]!.message;
        const { data, error } = await authClient.signUp.email({
          name: name.data,
          email: text(form, "email"),
          password: text(form, "password"),
          callbackURL: AFTER_SIGN_IN,
          // Read by the server hook in src/server/auth.ts. Anything but "parent" means student.
          ...{ accountType: text(form, "accountType") },
        });
        if (error) return explain(error);
        // Signed in already, because there is no email to confirm. Refreshing updates the header.
        if (data.token) {
          router.push(AFTER_SIGN_IN);
          router.refresh();
        } else router.push("/check-email");
        return null;
      }}
    >
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1.5 font-semibold">I am a</legend>
        <label className="choice">
          <input type="radio" name="accountType" value="student" defaultChecked />
          Student
        </label>
        <label className="choice">
          <input type="radio" name="accountType" value="parent" />
          Parent or guardian
        </label>
      </fieldset>
      <Field name="name" label="Display name" hint="A nickname is best. Please don't use your full name." maxLength={24} autoComplete="nickname" />
      <Field
        name="email"
        type="email"
        label="Email"
        {...(!emailIsOn && { hint: "You'll use it to sign in. We don't send email, so check the spelling." })}
        autoComplete="email"
      />
      <Field name="password" type="password" label="Password" hint="At least 10 characters." minLength={10} maxLength={128} autoComplete="new-password" />
    </AuthForm>
  );
}

export function SignInForm() {
  return (
    <AuthForm
      button="Sign in"
      submit={async (form) => {
        const { error } = await authClient.signIn.email({
          email: text(form, "email"),
          password: text(form, "password"),
          callbackURL: AFTER_SIGN_IN,
        });
        if (error?.code === "EMAIL_NOT_VERIFIED") return "Confirm your email first. We've sent you a new link.";
        return error ? explain(error) : null;
      }}
    >
      <Field name="email" type="email" label="Email" autoComplete="email" />
      <Field name="password" type="password" label="Password" autoComplete="current-password" />
    </AuthForm>
  );
}
