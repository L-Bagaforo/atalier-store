"use server";

import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import {
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  safeNextPath,
  type SignUpField,
  type SignUpState,
} from "@/lib/sign-up";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signUp(_previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { name, email };

  const fieldErrors: Partial<Record<SignUpField, string>> = {};
  if (!name) fieldErrors.name = "Please enter your name.";
  else if (name.length > MAX_NAME_LENGTH)
    fieldErrors.name = `Please use ${MAX_NAME_LENGTH} characters or fewer.`;
  if (!email) fieldErrors.email = "Please enter your email address.";
  else if (!EMAIL.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (!password) fieldErrors.password = "Please choose a password.";
  else if (password.length < MIN_PASSWORD_LENGTH)
    fieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  else if (password.length > MAX_PASSWORD_LENGTH)
    fieldErrors.password = `Use ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors, values };

  try {
    // nextCookies() applies the session cookie, so the customer is signed in.
    await auth.api.signUpEmail({
      body: { name, email, password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      const code = error.body?.code;
      if (code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        return {
          status: "error",
          fieldErrors: { email: "An account with this email already exists." },
          values,
        };
      }
      if (code === "INVALID_EMAIL") {
        return {
          status: "error",
          fieldErrors: { email: "Please enter a valid email address." },
          values,
        };
      }
      if (code === "PASSWORD_TOO_SHORT" || code === "PASSWORD_TOO_LONG") {
        return {
          status: "error",
          fieldErrors: {
            password: `Use between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
          },
          values,
        };
      }
    }
    console.error("Sign-up failed", error);
    return {
      status: "error",
      message: "We couldn't create your account just now. Please try again.",
      fieldErrors: {},
      values,
    };
  }

  return { status: "success", name, next: safeNextPath(formData.get("next")) };
}
