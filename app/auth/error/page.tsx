"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function AuthErrorPage() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error") ?? "Something went wrong.";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px] text-center">
        <div className="mb-8">
          <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
            RepoFixer
          </Link>
        </div>
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Sign-in error
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          {error === "CredentialsSignin"
            ? "Invalid email or password."
            : error === "OAuthAccountNotLinked"
              ? "This email is already used with another sign-in method."
              : "We couldn’t sign you in. Please try again."}
        </p>
        <Link href="/auth/login">
          <Button className="w-full">Back to sign in</Button>
        </Link>
      </div>
    </div>
  );
}
