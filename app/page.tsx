import Link from "next/link";
import { auth } from "@/lib/next-auth";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    const { redirect } = await import("next/navigation");
    redirect("/integrations");
  }
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          RepoFixer
        </h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          Manage repositories, env files, and tickets with AI assistance.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] hover:opacity-90"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
