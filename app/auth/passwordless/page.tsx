"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OtpInput } from "@/components/auth/otp-input";

const RESEND_COOLDOWN_SEC = 60;

export default function PasswordlessPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/integrations";
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error ?? "Failed to send code.");
        setLoading(false);
        return;
      }
      setStep("otp");
      setResendCooldown(RESEND_COOLDOWN_SEC);
      const interval = setInterval(() => {
        setResendCooldown((s) => {
          if (s <= 1) {
            clearInterval(interval);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } catch {
      setMessage("Something went wrong.");
    }
    setLoading(false);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setMessage(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: email.toLowerCase(),
        oneTimeCode: code,
        redirect: false,
      });
      if (res?.error) {
        setMessage("Invalid or expired code.");
        setLoading(false);
        return;
      }
      window.location.href = callbackUrl;
    } catch {
      setMessage("Something went wrong.");
      setLoading(false);
    }
  }

  async function handleResend() {
    if (resendCooldown > 0) return;
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.toLowerCase() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error ?? "Failed to resend.");
        setLoading(false);
        return;
      }
      setResendCooldown(RESEND_COOLDOWN_SEC);
      const interval = setInterval(() => {
        setResendCooldown((s) => {
          if (s <= 1) {
            clearInterval(interval);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } catch {
      setMessage("Something went wrong.");
    }
    setLoading(false);
  }

  if (step === "email") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 text-center">
            <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
              RepoFixer
            </Link>
          </div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            Sign in with a code
          </h1>
          <p className="mb-6 text-sm text-[var(--muted-foreground)]">
            We’ll send a 6-digit code to your email. No password needed.
          </p>
          <form onSubmit={handleRequestOtp} className="space-y-4">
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
              {loading ? "Sending code…" : "Send code"}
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 text-center">
          <Link href="/" className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
            RepoFixer
          </Link>
        </div>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Enter your code
        </h1>
        <p className="mb-6 text-sm text-[var(--muted-foreground)]">
          We sent a 6-digit code to <strong>{email}</strong>
        </p>
        <form onSubmit={handleVerifyOtp} className="space-y-6">
          {message && (
            <p className="text-sm text-[var(--destructive)]" role="alert">
              {message}
            </p>
          )}
          <OtpInput value={code} onChange={setCode} length={6} />
          <Button
            type="submit"
            className="w-full"
            disabled={loading || code.length !== 6}
          >
            {loading ? "Verifying…" : "Verify and sign in"}
          </Button>
          <p className="text-center text-sm text-[var(--muted-foreground)]">
            {resendCooldown > 0 ? (
              <>Resend code in {resendCooldown}s</>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="font-medium text-[var(--accent)] hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
            )}
          </p>
        </form>
        <p className="mt-8 text-center text-sm text-[var(--muted-foreground)]">
          <Link href="/auth/passwordless" className="font-medium text-[var(--accent)] hover:underline">
            Use a different email
          </Link>
        </p>
      </div>
    </div>
  );
}
