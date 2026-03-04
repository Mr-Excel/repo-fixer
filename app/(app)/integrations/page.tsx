"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Github, FolderGit2, Loader2, ChevronDown, ExternalLink, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
} from "@/components/ui/sheet";
import * as Accordion from "@radix-ui/react-accordion";

type IntegrationItem = {
  id: string;
  provider: string;
  accountId: string;
  accountDisplayName: string | null;
};

type RepoItem = {
  id: number;
  fullName: string;
  name: string;
  private: boolean;
  htmlUrl: string;
  defaultBranch: string;
  updatedAt: string;
};

const PROVIDER_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  github: Github,
};

const COMING_SOON = [
  { id: "gitlab", name: "GitLab", icon: FolderGit2 },
  { id: "bitbucket", name: "Bitbucket", icon: FolderGit2 },
];

export default function IntegrationsPage() {
  const searchParams = useSearchParams();
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetIntegrationId, setSheetIntegrationId] = useState<string | null>(null);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [linkLoading, setLinkLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const open = searchParams.get("open");
    const integrationId = searchParams.get("integrationId");
    if (open === "github" && integrationId) {
      setSheetIntegrationId(integrationId);
      setSheetOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/integrations");
      if (cancelled) return;
      if (res.ok) {
        const data = await res.json();
        setIntegrations(data);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (searchParams.get("error")) {
      setError(searchParams.get("error"));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!sheetOpen || !sheetIntegrationId) return;
    setReposLoading(true);
    setRepos([]);
    fetch(`/api/integrations/github/repos?integrationId=${encodeURIComponent(sheetIntegrationId)}`)
      .then((r) => r.json())
      .then((data) => {
        setRepos(Array.isArray(data) ? data : []);
      })
      .catch(() => setRepos([]))
      .finally(() => setReposLoading(false));
  }, [sheetOpen, sheetIntegrationId]);

  async function handleLink(repo: RepoItem) {
    if (!sheetIntegrationId) return;
    setLinkLoading(repo.fullName);
    try {
      const res = await fetch("/api/repositories/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          integrationId: sheetIntegrationId,
          repoId: repo.id,
          fullName: repo.fullName,
          name: repo.name,
          htmlUrl: repo.htmlUrl,
          defaultBranch: repo.defaultBranch,
          private: repo.private,
        }),
      });
      if (res.ok) {
        setRepos((prev) => prev.filter((r) => r.fullName !== repo.fullName));
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to link");
      }
    } finally {
      setLinkLoading(null);
    }
  }

  async function handleDisconnect(integrationId: string) {
    if (!confirm("Disconnect this account? You can reconnect later.")) return;
    const res = await fetch(`/api/integrations?id=${encodeURIComponent(integrationId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setIntegrations((prev) => prev.filter((i) => i.id !== integrationId));
      if (sheetIntegrationId === integrationId) {
        setSheetOpen(false);
        setSheetIntegrationId(null);
      }
    }
  }

  const githubConnected = integrations.filter((i) => i.provider === "github");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Integrations
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Connect your accounts to link repositories and manage env files.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-[var(--destructive)]/50 bg-[var(--destructive)]/10 px-4 py-3 text-sm text-[var(--destructive)]">
          {error}
          <button
            type="button"
            onClick={() => setError(null)}
            className="ml-2 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--muted)]">
                <Github className="h-5 w-5 text-[var(--foreground)]" />
              </div>
              <div>
                <p className="font-medium text-[var(--foreground)]">GitHub</p>
                <p className="text-sm text-[var(--muted-foreground)]">
                  Connect to link repos and sync.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[var(--muted-foreground)]" />
              ) : (
                <>
                  <Link href="/api/integrations/github">
                    <Button size="sm">Connect</Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          {githubConnected.length > 0 && (
            <ul className="space-y-2 pl-2">
              {githubConnected.map((int) => (
                <li
                  key={int.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3"
                >
                  <span className="text-sm font-medium text-[var(--foreground)]">
                    {int.accountDisplayName ?? int.accountId}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSheetIntegrationId(int.id);
                        setSheetOpen(true);
                      }}
                    >
                      Manage repos
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[var(--muted-foreground)]"
                      onClick={() => handleDisconnect(int.id)}
                    >
                      <Unplug className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {COMING_SOON.map(({ id, name, icon: Icon }) => (
            <div
              key={id}
              className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--muted)]/30 px-4 py-3 opacity-75"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--muted)]">
                  <Icon className="h-5 w-5 text-[var(--muted-foreground)]" />
                </div>
                <div>
                  <p className="font-medium text-[var(--foreground)]">{name}</p>
                  <p className="text-sm text-[var(--muted-foreground)]">Coming soon</p>
                </div>
              </div>
              <Button size="sm" disabled>
                Coming soon
              </Button>
            </div>
          ))}
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={(open) => {
        setSheetOpen(open);
        if (!open) setSheetIntegrationId(null);
      }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Link a repository</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {reposLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--muted-foreground)]" />
              </div>
            ) : repos.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">
                No repositories found.
              </p>
            ) : (
              <Accordion.Root type="single" collapsible className="space-y-1">
                {repos.map((repo) => (
                  <Accordion.Item
                    key={repo.id}
                    value={repo.fullName}
                    className="rounded-lg border border-[var(--border)]"
                  >
                    <Accordion.Header>
                      <Accordion.Trigger className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium hover:underline [&[data-state=open]>svg]:rotate-180">
                        <span className="truncate">{repo.fullName}</span>
                        <ChevronDown className="h-4 w-4 shrink-0 transition-transform" />
                      </Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Content className="overflow-hidden px-4 pb-3 pt-0 text-sm text-[var(--muted-foreground)]">
                      <div className="space-y-2">
                        <p>
                          <span className="font-medium text-[var(--foreground)]">Branch:</span>{" "}
                          {repo.defaultBranch}
                        </p>
                        <p>
                          <span className="font-medium text-[var(--foreground)]">Updated:</span>{" "}
                          {new Date(repo.updatedAt).toLocaleDateString()}
                        </p>
                        <a
                          href={repo.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                        >
                          Open on GitHub <ExternalLink className="h-3 w-3" />
                        </a>
                        <div className="pt-2">
                          <Button
                            size="sm"
                            disabled={linkLoading === repo.fullName}
                            onClick={() => handleLink(repo)}
                          >
                            {linkLoading === repo.fullName ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              "Link"
                            )}
                          </Button>
                        </div>
                      </div>
                    </Accordion.Content>
                  </Accordion.Item>
                ))}
              </Accordion.Root>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}
