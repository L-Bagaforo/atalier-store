import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { AuthHeader, AuthPageShell, AuthSkeleton } from "@/components/auth/auth-page";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { SignedInPanel } from "@/components/auth/signed-in-panel";
import { auth } from "@/lib/auth";
import { safeNextPath } from "@/lib/sign-up";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create your Atelier account.",
  robots: { index: false },
};

/** Signed-in visitors see who they are signed in as instead of the form. */
export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <AuthPageShell>
      {/* The session and ?next= are per request. */}
      <Suspense fallback={<AuthSkeleton fields={3} />}>
        <SignUpContent searchParams={searchParams} />
      </Suspense>
    </AuthPageShell>
  );
}

async function SignUpContent({ searchParams }: Pick<PageProps<"/sign-up">, "searchParams">) {
  const next = safeNextPath((await searchParams).next);
  const session = await auth.api.getSession({ headers: await headers() });
  const checkingOut = next === "/bag";

  if (session) {
    return (
      <>
        <AuthHeader eyebrow="Your account" title="You're signed in" />
        <SignedInPanel
          title={`Hello, ${session.user.name}.`}
          message={`You're signed in as ${session.user.email}.${checkingOut ? " Online checkout is coming soon." : ""}`}
          next={next}
        />
      </>
    );
  }

  return (
    <>
      <AuthHeader
        eyebrow={checkingOut ? "Checkout" : "Join Atelier"}
        title="Create an account"
        intro={
          checkingOut
            ? "Create an account to check out. Your bag will be waiting for you."
            : "It only takes a moment. All fields are required."
        }
      />
      <SignUpForm next={next} />
    </>
  );
}
