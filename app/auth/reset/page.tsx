"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    if (!token) {
      setMessage("Missing reset token.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error ?? "Reset failed.");
        setLoading(false);
        return;
      }
      setSuccess(true);
    } catch {
      setMessage("Something went wrong.");
    }
    setLoading(false);
  }

  if (success) {
    return (
      <>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Password updated
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          You can sign in with your new password.
        </p>
        <Link href="/auth/login">
          <Button className="w-full">Sign in</Button>
        </Link>
      </>
    );
  }

  if (!token) {
    return (
      <>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Invalid link
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          This reset link is missing or invalid. Request a new one.
        </p>
        <Link href="/auth/forgot-password">
          <Button variant="outline" className="w-full">Request reset link</Button>
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
        Set new password
      </h1>
      <p className="mb-6 text-sm text-[var(--muted-foreground)]">
        Choose a new password for your account.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        {message && (
          <p className="text-sm text-[var(--destructive)]" role="alert">
            {message}
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Updating…" : "Update password"}
        </Button>
      </form>
    </>
  );
}

export default function ResetPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
            RepoFixer
          </Link>
        </div>
        <Suspense fallback={<p className="text-[var(--muted-foreground)]">Loading…</p>}>
          <ResetForm />
        </Suspense>
        <p className="mt-8 text-center text-sm text-[var(--muted-foreground)]">
          <Link href="/auth/login" className="font-medium text-[var(--accent)] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
