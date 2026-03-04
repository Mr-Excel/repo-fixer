"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Loader2, Plus, Trash2, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Repo = { id: string; fullName?: string; name?: string };

export default function NewTicketPage() {
  const router = useRouter();
  const [repos, setRepos] = useState<Repo[]>([]);
  const [repositoryId, setRepositoryId] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"bug" | "feature" | "task">("task");
  const [description, setDescription] = useState("");
  const [acceptanceCriteria, setAcceptanceCriteria] = useState<string[]>([""]);
  const [stepsToReproduce, setStepsToReproduce] = useState("");
  const [imageDetails, setImageDetails] = useState<Record<string, unknown> | null>(null);
  const [validateLoading, setValidateLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    fetch("/api/repositories")
      .then((r) => r.json())
      .then((data) => {
        setRepos(Array.isArray(data) ? data : []);
        if (Array.isArray(data) && data.length > 0 && !repositoryId) setRepositoryId(data[0].id);
      })
      .catch(() => setRepos([]));
  }, []);

  function addCriterion() {
    setAcceptanceCriteria((prev) => [...prev, ""]);
  }
  function removeCriterion(i: number) {
    setAcceptanceCriteria((prev) => prev.filter((_, idx) => idx !== i));
  }
  function setCriterion(i: number, value: string) {
    setAcceptanceCriteria((prev) => {
      const next = [...prev];
      next[i] = value;
      return next;
    });
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    setImageLoading(true);
    const form = new FormData();
    form.set("file", file);
    fetch("/api/tickets/image-analyze", { method: "POST", body: form, credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setImageDetails(data);
        const suggested = data.suggestedContext;
        if (suggested && typeof suggested === "string" && suggested.trim())
          setDescription((prev) => (prev ? `${prev}\n\n${suggested}` : suggested));
      })
      .catch(() => setImageDetails(null))
      .finally(() => {
        setImageLoading(false);
        e.target.value = "";
      });
  }

  function runValidate() {
    if (!repositoryId || !description.trim()) return;
    setValidateLoading(true);
    fetch("/api/tickets/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repositoryId, description, imageDetails }),
      credentials: "include",
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.title) setTitle(data.title);
        if (data.type) setType(data.type);
        if (Array.isArray(data.acceptanceCriteria) && data.acceptanceCriteria.length > 0)
          setAcceptanceCriteria(data.acceptanceCriteria.map((c: string) => String(c)));
        if (data.stepsToReproduce) setStepsToReproduce(data.stepsToReproduce);
      })
      .finally(() => setValidateLoading(false));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!repositoryId) return;
    setSubmitLoading(true);
    try {
      const criteria = acceptanceCriteria.filter((c) => c.trim());
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          repositoryId,
          title: title || "Untitled",
          type,
          description,
          acceptanceCriteria: criteria,
          stepsToReproduce: stepsToReproduce || undefined,
          imageDetails: imageDetails ?? undefined,
        }),
      });
      const data = await res.json();
      if (data.id) router.push(`/tickets/${data.id}`);
    } finally {
      setSubmitLoading(false);
    }
  }

  const criteriaList = acceptanceCriteria.length ? acceptanceCriteria : [""];

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tickets" className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]/50" aria-label="Back">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--foreground)]">New ticket</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label>Repository *</Label>
          <select
            value={repositoryId}
            onChange={(e) => setRepositoryId(e.target.value)}
            className="w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm"
            required
          >
            <option value="">Select a repository</option>
            {repos.map((r) => (
              <option key={r.id} value={r.id}>
                {r.fullName ?? r.name ?? r.id}
              </option>
            ))}
          </select>
          {repos.length === 0 && (
            <p className="text-xs text-[var(--muted-foreground)]">Link a repository in Integrations first.</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description *</Label>
          <textarea
            id="description"
            className="min-h-[120px] w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What needs to be done? Include context, expected behavior, and any error messages."
            required
          />
          <div className="flex items-center gap-2">
            <Label className="cursor-pointer flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--muted)]/30">
              <ImageIcon className="h-4 w-4" />
              Upload image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
                disabled={imageLoading}
              />
            </Label>
            {imageLoading && <Loader2 className="h-4 w-4 animate-spin text-[var(--muted-foreground)]" />}
            {imageDetails && (
              <span className="text-xs text-[var(--muted-foreground)]">Image analyzed</span>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={runValidate} disabled={!repositoryId || !description.trim() || validateLoading}>
            {validateLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Validate & suggest fields
          </Button>
        </div>

        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short summary"
          />
        </div>

        <div className="space-y-2">
          <Label>Type</Label>
          <div className="flex gap-2">
            {(["bug", "feature", "task"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-sm capitalize",
                  type === t ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]" : "border-[var(--border)]"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Acceptance criteria (one per line)</Label>
            <Button type="button" variant="ghost" size="sm" onClick={addCriterion}>
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          </div>
          {criteriaList.map((value, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={value}
                onChange={(e) => setCriterion(i, e.target.value)}
                placeholder={`Criterion ${i + 1}`}
                className="flex-1"
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => removeCriterion(i)} aria-label="Remove">
                <Trash2 className="h-4 w-4 text-[var(--muted-foreground)]" />
              </Button>
            </div>
          ))}
        </div>

        {type === "bug" && (
          <div className="space-y-2">
            <Label htmlFor="steps">Steps to reproduce</Label>
            <textarea
              id="steps"
              className="min-h-[80px] w-full rounded-lg border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm"
              value={stepsToReproduce}
              onChange={(e) => setStepsToReproduce(e.target.value)}
              placeholder="1. Go to…"
            />
          </div>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={submitLoading || !repositoryId}>
            {submitLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Create ticket
          </Button>
          <Link href="/tickets">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
