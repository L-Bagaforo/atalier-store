"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUp } from "@/app/(store)/sign-up/actions";
import { AuthSwitch } from "./auth-page";
import { FormAlert, FormField, PasswordToggle } from "./form-field";
import { WelcomeRedirect } from "./welcome-redirect";
import {
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  signInHref,
  type SignUpState,
} from "@/lib/sign-up";

const initialState: SignUpState = { status: "idle" };

/**
 * Name, email and password. Submits to a server action, so it works without
 * JavaScript. `next` (already validated) is where the customer goes afterwards;
 * without it they go to the homepage.
 */
export function SignUpForm({ next }: { next: string | null }) {
  const [state, formAction, pending] = useActionState(signUp, initialState);
  const [showPassword, setShowPassword] = useState(false);

  if (state.status === "success") return <WelcomeRedirect name={state.name} next={state.next} />;

  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : { name: "", email: "" };

  return (
    <>
      <form action={formAction} noValidate className="flex flex-col gap-6">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        {state.status === "error" && state.message ? <FormAlert>{state.message}</FormAlert> : null}

        <FormField idPrefix="sign-up" name="name" label="Name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              type="text"
              autoComplete="name"
              maxLength={MAX_NAME_LENGTH}
              defaultValue={values.name}
            />
          )}
        </FormField>

        <FormField idPrefix="sign-up" name="email" label="Email address" error={errors.email}>
          {(props) => (
            <input
              {...props}
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              defaultValue={values.email}
            />
          )}
        </FormField>

        <FormField
          idPrefix="sign-up"
          name="password"
          label="Password"
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          action={
            <PasswordToggle
              shown={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              controls="sign-up-password"
            />
          }
        >
          {(props) => (
            <input
              {...props}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              maxLength={MAX_PASSWORD_LENGTH}
            />
          )}
        </FormField>

        <button type="submit" disabled={pending} className="btn btn-lg mt-2 w-full">
          {pending ? "Creating account…" : "Create account"}
        </button>

        <p className="text-caption text-muted">
          By creating an account you agree to our{" "}
          <Link href="/legal/terms" className="link">
            Terms of sale
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="link">
            Privacy policy
          </Link>
          .
        </p>
      </form>
      <AuthSwitch prompt="Already have an account?" label="Sign in" href={signInHref(next)} />
    </>
  );
}
