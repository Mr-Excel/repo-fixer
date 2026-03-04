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
    title: string;
    type: string;
    description: string;
    acceptanceCriteria?: string[];
    clarificationSteps?: Array<{ question: string; answer?: string | null }>;
    status: string;
  };
  const steps = Array.isArray(t.clarificationSteps) ? t.clarificationSteps : [];
  const allAnswered = steps.length > 0 && steps.every((s) => s.answer != null && String(s.answer).trim() !== "");
  if (!allAnswered) {
    return NextResponse.json({ closed: false, message: "Answer all clarification questions first." });
  }

  const qna = steps.map((s) => `Q: ${s.question}\nA: ${s.answer ?? ""}`).join("\n\n");
  const systemPrompt = `You evaluate if a development ticket has enough context to be considered complete (ready to implement or close).
Reply with a single JSON object only: { "complete": boolean, "message": "short explanation" }.
If the ticket has clear description, acceptance criteria, and all clarifications are answered satisfactorily, set complete: true. Otherwise complete: false with a brief reason.`;

  const userPrompt = `Ticket: ${t.title} (${t.type})\nDescription: ${t.description}\n\nQ&A:\n${qna}`;

  const res = await chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt.slice(0, 6000) },
  ]);

  let complete = false;
  let message = "Evaluation failed.";
  try {
    const trimmed = res.trim().replace(/^```json?\n?|\n?```$/g, "");
    const data = JSON.parse(trimmed) as { complete?: boolean; message?: string };
    complete = data.complete === true;
    message = typeof data.message === "string" ? data.message : message;
  } catch {
    // keep defaults
  }

  if (complete) {
    await db.collection(COLLECTIONS.tickets).updateOne(
      { _id: new ObjectId(id), userId: new ObjectId(session.user.id) },
      { $set: { status: "closed", updatedAt: new Date() } }
    );
  }

  return NextResponse.json({ closed: complete, message });
}
