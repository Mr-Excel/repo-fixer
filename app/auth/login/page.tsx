"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/integrations";
  const error = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        callbackUrl,
        redirect: false,
      });
      if (res?.error) {
        setMessage("Invalid email or password.");
        setLoading(false);
        return;
      }
      // Use router.push so the session cookie is sent on the same origin
      if (res?.url) {
        window.location.assign(res.url);
      } else {
        window.location.href = callbackUrl;
      }
    } catch {
      setMessage("Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
            RepoFixer
          </Link>
        </div>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Sign in
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          Enter your email and password to continue.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {(error || message) && (
            <p className="text-sm text-[var(--destructive)]" role="alert">
              {message ?? (error === "CredentialsSignin" ? "Invalid email or password." : "Something went wrong.")}
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end">
            <Link
              href="/auth/forgot-password"
              className="text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <div className="mt-6 space-y-3">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[var(--border)]" />
            </div>
            <span className="relative flex justify-center text-xs text-[var(--muted-foreground)]">
              or continue with
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => signIn("github", { callbackUrl })}
            >
              GitHub
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => signIn("google", { callbackUrl })}
            >
              Google
            </Button>
          </div>
        </div>
        <p className="mt-8 text-center text-sm text-[var(--muted-foreground)]">
          No account?{" "}
          <Link href="/auth/signup" className="font-medium text-[var(--accent)] hover:underline">
            Sign up
          </Link>
          {" · "}
          <Link href="/auth/passwordless" className="font-medium text-[var(--accent)] hover:underline">
            Passwordless sign-in
          </Link>
        </p>
      </div>
    </div>
  );
}
