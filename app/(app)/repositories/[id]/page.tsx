"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  Plus,
  Trash2,
  FileText,
  ChevronRight,
  Loader2,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type EnvRow = { key: string; value: string; fromVaultId?: string };

type RepoData = {
  id: string;
  provider: string;
  metadata: { fullName?: string; name?: string; htmlUrl?: string; defaultBranch?: string };
  envVars: EnvRow[];
  updatedAt: string;
};

type VaultItem = { id: string; name: string; category: string };

export default function RepositoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [repo, setRepo] = useState<RepoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [vaultList, setVaultList] = useState<VaultItem[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [metadataOpen, setMetadataOpen] = useState(true);
  const [rawImportOpen, setRawImportOpen] = useState(false);
  const [rawImportText, setRawImportText] = useState("");

  const fetchRepo = useCallback(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/repositories/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setRepo(data);
        setRawImportText("");
      })
      .catch(() => setRepo(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchRepo();
  }, [fetchRepo]);

  useEffect(() => {
    fetch("/api/vault")
      .then((r) => r.json())
      .then((data) => setVaultList(Array.isArray(data) ? data : []))
      .catch(() => setVaultList([]));
  }, []);

  function addRow() {
    if (!repo) return;
    setRepo({
      ...repo,
      envVars: [...repo.envVars, { key: "", value: "" }],
    });
  }

  function updateRow(i: number, patch: Partial<EnvRow>) {
    if (!repo) return;
    const next = [...repo.envVars];
    next[i] = { ...next[i], ...patch };
    setRepo({ ...repo, envVars: next });
  }

  function removeRow(i: number) {
    if (!repo) return;
    setRepo({
      ...repo,
      envVars: repo.envVars.filter((_, j) => j !== i),
    });
  }

  async function handleSave() {
    if (!repo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/repositories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ envVars: repo.envVars }),
      });
      if (res.ok) fetchRepo();
    } finally {
      setSaving(false);
    }
  }

  function handlePreview() {
    setPreviewOpen(true);
    setPreviewLoading(true);
    fetch(`/api/repositories/${id}/env-preview`)
      .then((r) => r.json())
      .then((data) => setPreviewContent(data.content ?? ""))
      .catch(() => setPreviewContent(""))
      .finally(() => setPreviewLoading(false));
  }

  function handleRawImport() {
    const text = rawImportText.trim();
    if (!text || !repo) return;
    const lines = text.split(/\r?\n/);
    const newRows: EnvRow[] = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq <= 0) continue;
      const key = t.slice(0, eq).trim();
      const value = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      newRows.push({ key, value });
    }
    setRepo({
      ...repo,
      envVars: [...repo.envVars, ...newRows],
    });
    setRawImportOpen(false);
    setRawImportText("");
  }

  function parseRawForPreview() {
    const text = rawImportText.trim();
    if (!text) return [];
    const lines = text.split(/\r?\n/);
    const rows: EnvRow[] = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq <= 0) continue;
      const key = t.slice(0, eq).trim();
      const value = t.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      rows.push({ key, value });
    }
    return rows;
  }

  if (loading || !repo) {
    return (
      <div className="flex items-center justify-center py-12">
        {loading ? (
          <Loader2 className="h-8 w-8 animate-spin text-[var(--muted-foreground)]" />
        ) : (
          <p className="text-[var(--muted-foreground)]">Repository not found.</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex-1 min-w-0 space-y-6">
        <div className="flex items-center gap-4">
          <Link
            href="/repositories"
            className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]/50 hover:text-[var(--foreground)]"
            aria-label="Back to repositories"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--foreground)]">
              {repo.metadata?.fullName ?? repo.id}
            </h1>
            {repo.metadata?.htmlUrl && (
              <a
                href={repo.metadata.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-[var(--accent)] hover:underline"
              >
                View on GitHub
              </a>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--foreground)]">
              Environment variables
            </h2>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setRawImportOpen(true)}>
                <FileText className="h-4 w-4 mr-1" />
                Import .env
              </Button>
              <Button size="sm" variant="outline" onClick={handlePreview}>
                <Eye className="h-4 w-4 mr-1" />
                Preview compiled
              </Button>
              <Button size="sm" onClick={addRow}>
                <Plus className="h-4 w-4 mr-1" />
                Add row
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {repo.envVars.map((row, i) => (
              <div
                key={i}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
              >
                <Input
                  placeholder="KEY"
                  value={row.key}
                  onChange={(e) => updateRow(i, { key: e.target.value })}
                  className="flex-1 min-w-[120px] font-mono text-sm"
                />
                <span className="text-[var(--muted-foreground)]">=</span>
                <Input
                  placeholder={row.fromVaultId ? `From Vault: ${vaultList.find((v) => v.id === row.fromVaultId)?.name ?? "secret"}` : "value"}
                  value={row.fromVaultId ? "" : row.value}
                  onChange={(e) => updateRow(i, { value: e.target.value, fromVaultId: undefined })}
                  className="flex-1 min-w-[160px] font-mono text-sm"
                  type="password"
                  readOnly={!!row.fromVaultId}
                />
                <select
                  className="rounded-lg border border-[var(--input)] bg-[var(--background)] px-2 py-1.5 text-sm"
                  value={row.fromVaultId ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    updateRow(i, { fromVaultId: v || undefined, value: v ? "" : row.value });
                  }}
                  aria-label="Link from Vault"
                >
                  <option value="">— Vault —</option>
                  {vaultList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.category})
                    </option>
                  ))}
                </select>
                <Button
                  size="icon"
                  variant="ghost"
                  className="shrink-0 text-[var(--muted-foreground)]"
                  onClick={() => removeRow(i)}
                  aria-label="Remove row"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Save
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "lg:w-80 shrink-0 border-t border-[var(--border)] lg:border-t-0 lg:border-l pt-4 lg:pt-0 lg:pl-6"
        )}
      >
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-lg py-2 text-left text-sm font-medium text-[var(--foreground)] hover:bg-[var(--muted)]/50"
          onClick={() => setMetadataOpen((o) => !o)}
          aria-expanded={metadataOpen}
        >
          Metadata
          {metadataOpen ? (
            <ChevronRight className="h-4 w-4 rotate-90" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        <AnimatePresence>
          {metadataOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <dl className="mt-2 space-y-2 text-sm">
                <div>
                  <dt className="text-[var(--muted-foreground)]">Default branch</dt>
                  <dd className="font-mono">{repo.metadata?.defaultBranch ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">Last updated</dt>
                  <dd>{new Date(repo.updatedAt).toLocaleString()}</dd>
                </div>
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={rawImportOpen} onOpenChange={setRawImportOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Import from .env</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <p className="text-sm text-[var(--muted-foreground)] mb-4">
              Paste your .env content below. New keys will be appended.
            </p>
            <textarea
              className="w-full min-h-[200px] rounded-lg border border-[var(--input)] bg-[var(--background)] p-3 font-mono text-sm"
              placeholder="KEY1=value1&#10;KEY2=value2"
              value={rawImportText}
              onChange={(e) => setRawImportText(e.target.value)}
            />
            <Button className="mt-4 w-full" onClick={handleRawImport}>
              Import
            </Button>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Compiled .env preview</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {previewLoading ? (
              <Loader2 className="h-6 w-6 animate-spin text-[var(--muted-foreground)]" />
            ) : (
              <pre className="whitespace-pre-wrap rounded-lg bg-[var(--muted)]/30 p-4 font-mono text-sm">
                {previewContent || "(empty)"}
              </pre>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}
