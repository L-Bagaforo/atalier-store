"use client";

import { useActionState, useState } from "react";
import { signIn } from "@/app/(store)/sign-in/actions";
import { AuthSwitch } from "./auth-page";
import { FormAlert, FormField, PasswordToggle } from "./form-field";
import { SignedInPanel } from "./signed-in-panel";
import { signUpHref, type SignInState } from "@/lib/sign-up";

const initialState: SignInState = { status: "idle" };

/**
 * Email and password. Submits to a server action, so it works without
 * JavaScript. `next` (already validated) is where the customer goes afterwards.
 */
export function SignInForm({ next }: { next: string | null }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);

  if (state.status === "success") {
    return (
      <SignedInPanel title={`Welcome back, ${state.name}.`} message="You're signed in." next={state.next} />
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : {};
  const email = state.status === "error" ? state.values.email : "";

  return (
    <>
      <form action={formAction} noValidate className="flex flex-col gap-6">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        {state.status === "error" && state.message ? <FormAlert>{state.message}</FormAlert> : null}

        <FormField idPrefix="sign-in" name="email" label="Email address" error={errors.email}>
          {(props) => (
            <input
              {...props}
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              defaultValue={email}
            />
          )}
        </FormField>

        <FormField
          idPrefix="sign-in"
          name="password"
          label="Password"
          error={errors.password}
          action={
            <PasswordToggle
              shown={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              controls="sign-in-password"
            />
          }
        >
          {(props) => (
            <input {...props} type={showPassword ? "text" : "password"} autoComplete="current-password" />
          )}
        </FormField>

        <button type="submit" disabled={pending} className="btn btn-lg mt-2 w-full">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <AuthSwitch prompt="New to Atelier?" label="Create an account" href={signUpHref(next)} />
    </>
  );
}
