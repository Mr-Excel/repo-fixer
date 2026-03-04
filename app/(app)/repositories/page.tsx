"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderGit2, ExternalLink } from "lucide-react";

type RepoItem = {
  id: string;
  fullName: string;
  name: string;
  htmlUrl: string;
  defaultBranch: string;
  updatedAt: string;
};

export default function RepositoriesPage() {
  const [list, setList] = useState<RepoItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/repositories")
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Repositories
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Manage linked repos and their environment variables.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--muted-foreground)]">Loading…</div>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-6 py-12 text-center">
          <FolderGit2 className="mx-auto h-12 w-12 text-[var(--muted-foreground)]" />
          <p className="mt-4 font-medium text-[var(--foreground)]">No repositories linked</p>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Connect GitHub in Integrations and link a repo to get started.
          </p>
          <Link
            href="/integrations"
            className="mt-4 inline-block text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Go to Integrations
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((repo) => (
            <li key={repo.id}>
              <Link
                href={`/repositories/${repo.id}`}
                className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3 transition-colors hover:bg-[var(--muted)]/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FolderGit2 className="h-5 w-5 shrink-0 text-[var(--muted-foreground)]" />
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--foreground)] truncate">
                      {repo.fullName}
                    </p>
                    <p className="text-sm text-[var(--muted-foreground)]">
                      Updated {new Date(repo.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
