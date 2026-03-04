import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { chat } from "@/lib/groq";
import { apiError } from "@/lib/validation";
import { z } from "zod";

const bodySchema = z.object({
  repositoryId: z.string().min(1),
  description: z.string().min(1).max(10000),
  imageDetails: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const repo = await db.collection(COLLECTIONS.repositories).findOne({
    _id: new ObjectId(parsed.data.repositoryId),
    userId: new ObjectId(session.user.id),
  });
  if (!repo) return apiError("Repository not found", 404);
  const meta = (repo as { metadata?: { fullName?: string; name?: string; defaultBranch?: string } }).metadata ?? {};
  const repoContext = `Repository: ${meta.fullName ?? meta.name ?? "unknown"}, default branch: ${meta.defaultBranch ?? "main"}.`;

  const imageCtx = parsed.data.imageDetails
    ? `\nContext from an attached image: ${JSON.stringify(parsed.data.imageDetails)}`
    : "";

  const systemPrompt = `You validate ticket descriptions and extract structured fields. Reply with a single JSON object only, no markdown:
{
  "title": "short concise title",
  "type": "bug" | "feature" | "task",
  "acceptanceCriteria": ["criterion 1", "criterion 2"],
  "stepsToReproduce": "optional numbered steps if bug, else empty string",
  "validationMessage": "optional short message if description is vague or missing critical info, else null"
}
Rules: acceptanceCriteria must be an array of strings; each string is ONE criterion. Do not ask generic questions (e.g. language—we have repo context).`;

  const userPrompt = `${repoContext}${imageCtx}\n\nTicket description:\n${parsed.data.description.slice(0, 6000)}`;

  const res = await chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  try {
    const trimmed = res.trim().replace(/^```json?\n?|\n?```$/g, "");
    const data = JSON.parse(trimmed) as {
      title?: string;
      type?: "bug" | "feature" | "task";
      acceptanceCriteria?: string[];
      stepsToReproduce?: string;
      validationMessage?: string | null;
    };
    const acceptanceCriteria = Array.isArray(data.acceptanceCriteria) ? data.acceptanceCriteria : [];
    return NextResponse.json({
      title: typeof data.title === "string" ? data.title : "Untitled",
      type: data.type === "bug" || data.type === "feature" || data.type === "task" ? data.type : "task",
      acceptanceCriteria,
      stepsToReproduce: typeof data.stepsToReproduce === "string" ? data.stepsToReproduce : "",
      validationMessage: data.validationMessage ?? null,
    });
  } catch {
    return apiError("AI validation failed", 400);
  }
}
