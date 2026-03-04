"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error ?? "Request failed.");
        setLoading(false);
        return;
      }
      setSent(true);
    } catch {
      setMessage("Something went wrong.");
    }
    setLoading(false);
  }

  if (sent) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 text-center">
            <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
              RepoFixer
            </Link>
          </div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Check your email
          </h1>
          <p className="mb-6 text-sm text-[var(--muted-foreground)]">
            If an account exists for {email}, we sent a reset link. It may take a few minutes.
          </p>
          <Link href="/auth/login">
            <Button variant="outline" className="w-full">Back to sign in</Button>
          </Link>
        </div>
      </div>
    );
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
          Forgot password?
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          Enter your email and we’ll send a link to reset your password.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {message && (
            <p className="text-sm text-[var(--destructive)]" role="alert">
              {message}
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
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </form>
        <p className="mt-8 text-center text-sm text-[var(--muted-foreground)]">
          <Link href="/auth/login" className="font-medium text-[var(--accent)] hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
