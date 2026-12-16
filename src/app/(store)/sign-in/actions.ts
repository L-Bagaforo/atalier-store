"use server";

import { APIError } from "better-auth/api";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminLandingPath } from "@/lib/admin-landing";
import { WELCOME_COOKIE } from "@/lib/welcome";
import { auth } from "@/lib/auth";
import { safeNextPath, type SignInField, type SignInState } from "@/lib/sign-up";

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { email };

  const fieldErrors: Partial<Record<SignInField, string>> = {};
  if (!email) fieldErrors.email = "Please enter your email address.";
  if (!password) fieldErrors.password = "Please enter your password.";
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors, values };

  const next = safeNextPath(formData.get("next"));
  let result: Awaited<ReturnType<typeof auth.api.signInEmail>>;
  try {
    // nextCookies() applies the session cookie, so the customer is signed in.
    result = await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
  } catch (error) {
    // Same message whether the email or the password is wrong, so the form
    // doesn't reveal which addresses have accounts.
    if (
      error instanceof APIError &&
      (error.body?.code === "INVALID_EMAIL_OR_PASSWORD" || error.body?.code === "INVALID_EMAIL")
    ) {
      return {
        status: "error",
        message: "That email and password don't match our records.",
        fieldErrors: {},
        values,
      };
    }
    console.error("Sign-in failed", error);
    return {
      status: "error",
      message: "We couldn't sign you in just now. Please try again.",
      fieldErrors: {},
      values,
    };
  }

  // Admins go straight to the admin area (redirect() must stay outside the try,
  // since it works by throwing).
  if (result.user.role === "admin") redirect(adminLandingPath(next));

  // Customers go to the page they came from, or the homepage, where the header
  // shows a one-time "Welcome back" note. The banner deletes this cookie as soon
  // as it reads it, so the note is gone on the next refresh.
  (await cookies()).set(WELCOME_COOKIE, result.user.name, {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
  });
  redirect(next ?? "/");
}
