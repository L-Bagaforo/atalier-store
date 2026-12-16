import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthHeader, AuthPageShell, AuthSkeleton } from "@/components/auth/auth-page";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SignedInPanel } from "@/components/auth/signed-in-panel";
import { adminLandingPath } from "@/lib/admin-landing";
import { auth } from "@/lib/auth";
import { safeNextPath } from "@/lib/sign-up";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Atelier account.",
  robots: { index: false },
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthPageShell>
      {/* The session and ?next= are per request. */}
      <Suspense fallback={<AuthSkeleton fields={2} />}>
        <SignInContent searchParams={searchParams} />
      </Suspense>
    </AuthPageShell>
  );
}

async function SignInContent({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const next = safeNextPath((await searchParams).next);
  const session = await auth.api.getSession({ headers: await headers() });
  const checkingOut = next === "/bag";

  if (session?.user.role === "admin") redirect(adminLandingPath(next));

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
        eyebrow={checkingOut ? "Checkout" : "Welcome back"}
        title="Sign in"
        intro={
          checkingOut
            ? "Sign in to check out. Your bag will be waiting for you."
            : "Sign in with the email and password you used to create your account."
        }
      />
      <SignInForm next={next} />
    </>
  );
}
