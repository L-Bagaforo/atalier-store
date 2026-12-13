"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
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

  try {
    // nextCookies() applies the session cookie, so the customer is signed in.
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
    return {
      status: "success",
      name: result.user.name,
      next: safeNextPath(formData.get("next")),
    };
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
}
