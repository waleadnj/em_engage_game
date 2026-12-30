"use client";

import { createAuthClient } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormMessage } from "@/components/form-message";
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
      <button className="btn" disabled={pending}>
        {button}
      </button>
    </form>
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

export function SignUpForm() {
  const router = useRouter();
  return (
    <AuthForm
      button="Create account"
      submit={async (form) => {
        const name = displayNameSchema.safeParse(form.get("name"));
        if (!name.success) return name.error.issues[0]!.message;
        const { error } = await authClient.signUp.email({
          name: name.data,
          email: text(form, "email"),
          password: text(form, "password"),
          callbackURL: AFTER_SIGN_IN,
          // Read by the server hook in src/server/auth.ts. Anything but "parent" means student.
          ...{ accountType: text(form, "accountType") },
        });
        if (error) return explain(error);
        router.push("/check-email");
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
      <Field name="email" type="email" label="Email" autoComplete="email" />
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
