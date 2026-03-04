import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { chat } from "@/lib/groq";
import { apiError } from "@/lib/validation";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const ticket = await db.collection(COLLECTIONS.tickets).findOne({
    _id: new ObjectId(id),
    userId: new ObjectId(session.user.id),
  });
  if (!ticket) return apiError("Not found", 404);

  const t = ticket as {
    repositoryId?: unknown;
    title: string;
    type: string;
    description: string;
    acceptanceCriteria?: unknown;
    clarificationSteps?: Array<{ question: string; answer?: string | null }>;
  };
  const existing = Array.isArray(t.clarificationSteps) ? t.clarificationSteps : [];
  const hasUnanswered = existing.some((s) => s.answer == null || s.answer === "");
  if (existing.length > 0 && !hasUnanswered) {
    return NextResponse.json({ questions: existing.map((s) => s.question), alreadyGenerated: true });
  }
  if (existing.length > 0) {
    return NextResponse.json({ questions: existing.map((s) => s.question), alreadyGenerated: true });
  }

  let repoContext = "";
  if (t.repositoryId) {
    const repo = await db.collection(COLLECTIONS.repositories).findOne(
      { _id: t.repositoryId },
      { projection: { "metadata.fullName": 1, "metadata.name": 1, "metadata.defaultBranch": 1 } }
    );
    const meta = (repo as { metadata?: { fullName?: string; name?: string; defaultBranch?: string } })?.metadata;
    repoContext = `Repository: ${meta?.fullName ?? meta?.name ?? "unknown"}, default branch: ${meta?.defaultBranch ?? "main"}. Do NOT ask about repo name, language, or branch—we have that.`;
  }

  const systemPrompt = `Generate 2-5 short clarification questions to find the EXACT pain point or issue for this ticket. Rules:
- Ask only questions that uncover concrete problems: exact error message or stack trace, what breaks and when, which file/component/API, steps that trigger the issue, expected vs actual behavior, what the user already tried, environment (browser, OS, version) if relevant.
- Do NOT ask meta or process questions, such as: coding standards, best practices, unit tests, refactoring approach, documentation, or "are there tests to update". We need to understand the actual bug or missing behavior, not the workflow.
- Do NOT ask things we already know from repo metadata: repo name, language, branch.
- Reply with a JSON array of strings only, e.g. ["Exact error message or log line?", "Which API or page fails?"].`;

  const userPrompt = `${repoContext}\n\nTicket: ${t.title} (${t.type})\nDescription: ${t.description.slice(0, 3000)}`;

  const res = await chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  let questions: string[] = [];
  try {
    const trimmed = res.trim().replace(/^```json?\n?|\n?```$/g, "");
    const parsed = JSON.parse(trimmed);
    questions = Array.isArray(parsed) ? parsed.filter((q: unknown) => typeof q === "string") : [];
  } catch {
    return apiError("Failed to parse questions", 400);
  }

  const clarificationSteps = questions.map((q) => ({ question: q, answer: null as string | null }));

  await db.collection(COLLECTIONS.tickets).updateOne(
    { _id: new ObjectId(id), userId: new ObjectId(session.user.id) },
    { $set: { clarificationSteps, updatedAt: new Date() } }
  );

  return NextResponse.json({ questions, clarificationSteps });
}
