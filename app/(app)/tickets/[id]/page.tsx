"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ALLOWED_PREVIEW_ORIGINS = ["https:", "http://localhost"];

function isAllowedUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return ALLOWED_PREVIEW_ORIGINS.some((o) => u.origin.startsWith(o));
  } catch {
    return false;
  }
}

type ClarificationStep = { question: string; answer: string | null };

export default function TicketViewPage() {
  const params = useParams();
  const id = params.id as string;
  const [ticket, setTicket] = useState<Record<string, unknown> | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewInput, setPreviewInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [clarificationStep, setClarificationStep] = useState(0);
  const [stepAnswer, setStepAnswer] = useState("");
  const [submitStepLoading, setSubmitStepLoading] = useState(false);
  const [generateQuestionsLoading, setGenerateQuestionsLoading] = useState(false);
  const [evaluateLoading, setEvaluateLoading] = useState(false);
  const [evaluateMessage, setEvaluateMessage] = useState<string | null>(null);

  const steps = (ticket?.clarificationSteps as ClarificationStep[] | undefined) ?? [];
  const allAnswered = steps.length > 0 && steps.every((s) => s.answer != null && String(s.answer).trim() !== "");
  const currentStepData = steps[clarificationStep];
  const isOpen = ticket?.status === "open";

  function fetchTicket() {
    if (!id) return;
    fetch(`/api/tickets/${id}`, { credentials: "include" })
      .then((r) => r.json())
      .then((t) => {
        setTicket(t);
        setPreviewInput((t.previewUrl as string) ?? "");
        setPreviewUrl((t.previewUrl as string) ?? "");
        const st = (t.clarificationSteps as ClarificationStep[]) ?? [];
        const firstUnanswered = st.findIndex((s: ClarificationStep) => s.answer == null || String(s.answer).trim() === "");
        setClarificationStep(firstUnanswered >= 0 ? firstUnanswered : 0);
        setStepAnswer(firstUnanswered >= 0 ? (st[firstUnanswered]?.answer as string) ?? "" : "");
      })
      .catch(() => setTicket(null))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchTicket();
  }, [id]);

  async function generateQuestions() {
    setGenerateQuestionsLoading(true);
    try {
      await fetch(`/api/tickets/${id}/generate-questions`, { method: "POST", credentials: "include" });
      fetchTicket();
    } finally {
      setGenerateQuestionsLoading(false);
    }
  }

  async function submitStepAnswer() {
    if (!currentStepData || !stepAnswer.trim()) return;
    setSubmitStepLoading(true);
    try {
      await fetch(`/api/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ stepIndex: clarificationStep, stepAnswer: stepAnswer.trim() }),
      });
      setStepAnswer("");
      fetchTicket();
    } finally {
      setSubmitStepLoading(false);
    }
  }

  async function runEvaluate() {
    setEvaluateLoading(true);
    setEvaluateMessage(null);
    try {
      const res = await fetch(`/api/tickets/${id}/evaluate`, { method: "POST", credentials: "include" });
      const data = await res.json();
      setEvaluateMessage(data.message ?? (data.closed ? "Ticket closed." : "Not yet complete."));
      if (data.closed) fetchTicket();
    } finally {
      setEvaluateLoading(false);
    }
  }

  function setPreview() {
    if (isAllowedUrl(previewInput)) setPreviewUrl(previewInput);
    if (previewInput && ticket) {
      fetch(`/api/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ previewUrl: isAllowedUrl(previewInput) ? previewInput : null }),
      }).catch(() => {});
    }
  }

  if (loading || !ticket) {
    return (
      <div className="flex items-center justify-center py-12">
        {loading ? <Loader2 className="h-8 w-8 animate-spin text-[var(--muted-foreground)]" /> : <p className="text-[var(--muted-foreground)]">Not found</p>}
      </div>
    );
  }

  const acceptanceList = Array.isArray(ticket.acceptanceCriteria) ? ticket.acceptanceCriteria : [];

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-6">
      <div className="flex flex-1 flex-col min-w-0 overflow-auto">
        <div className="flex items-center gap-4 mb-4">
          <Link href="/tickets" className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]/50" aria-label="Back">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-[var(--foreground)]">{String(ticket.title)}</h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              {String(ticket.type)} · {String(ticket.status)}
              {ticket.repositoryName ? ` · ${String(ticket.repositoryName)}` : ""}
            </p>
          </div>
        </div>
        <div className="prose prose-sm max-w-none space-y-4">
          <section>
            <h2 className="text-sm font-medium text-[var(--foreground)]">Description</h2>
            <p className="text-[var(--foreground)] whitespace-pre-wrap">{String(ticket.description || "—")}</p>
          </section>
          {acceptanceList.length > 0 ? (
            <section>
              <h2 className="text-sm font-medium text-[var(--foreground)]">Acceptance criteria</h2>
              <ul className="list-disc pl-5 space-y-1 text-[var(--foreground)]">
                {acceptanceList.map((c: string, i: number) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {ticket.stepsToReproduce ? (
            <section>
              <h2 className="text-sm font-medium text-[var(--foreground)]">Steps to reproduce</h2>
              <p className="whitespace-pre-wrap text-[var(--foreground)]">{String(ticket.stepsToReproduce)}</p>
            </section>
          ) : null}
        </div>

        <section className="mt-8">
          <h2 className="text-sm font-medium text-[var(--foreground)] mb-2">Clarification</h2>
          {steps.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] p-4 bg-[var(--muted)]/10">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">
                Generate relevant questions to clarify this ticket. Answer them one by one; when all are answered, AI will evaluate and can close the ticket.
              </p>
              <Button onClick={generateQuestions} disabled={generateQuestionsLoading || !isOpen}>
                {generateQuestionsLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Generate questions
              </Button>
            </div>
          ) : allAnswered ? (
            <div className="rounded-lg border border-[var(--border)] p-4 bg-[var(--muted)]/10">
              <p className="text-sm text-[var(--muted-foreground)] mb-3">All questions answered. Evaluate whether the ticket has enough context to close.</p>
              <Button onClick={runEvaluate} disabled={evaluateLoading || !isOpen}>
                {evaluateLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Evaluate & close
              </Button>
              {evaluateMessage && <p className="mt-2 text-sm text-[var(--foreground)]">{evaluateMessage}</p>}
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--border)] overflow-hidden">
              <div className="px-4 py-3 bg-[var(--muted)]/20 text-xs text-[var(--muted-foreground)]">
                Question {clarificationStep + 1} of {steps.length}
              </div>
              <div className="p-4 space-y-4">
                <p className="font-medium text-[var(--foreground)]">{currentStepData?.question}</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="Your answer"
                    value={stepAnswer}
                    onChange={(e) => setStepAnswer(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submitStepAnswer()}
                  />
                  <Button onClick={submitStepAnswer} disabled={!stepAnswer.trim() || submitStepLoading}>
                    {submitStepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
      <div className="w-96 shrink-0 flex flex-col border-l border-[var(--border)] pl-6">
        <div className="flex gap-2 mb-2">
          <Input
            placeholder="https://…"
            value={previewInput}
            onChange={(e) => setPreviewInput(e.target.value)}
          />
          <Button size="sm" onClick={setPreview}>Preview</Button>
        </div>
        <div className="flex-1 min-h-0 rounded-lg border border-[var(--border)] overflow-hidden bg-[var(--muted)]/20">
          {previewUrl && isAllowedUrl(previewUrl) ? (
            <iframe src={previewUrl} title="Preview" className="w-full h-full min-h-[300px]" sandbox="allow-scripts allow-same-origin" />
          ) : (
            <div className="flex items-center justify-center h-full text-sm text-[var(--muted-foreground)]">
              Enter a URL to preview
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
