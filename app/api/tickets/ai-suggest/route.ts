import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { chat } from "@/lib/groq";
import { apiError } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const { type, description, intent } = body;
  if (!description || typeof description !== "string") return apiError("description required", 400);

  const prompt = intent === "missing"
    ? "Given this ticket description, suggest 1-4 short missing info chips. Reply with a JSON array of strings only."
    : intent === "title"
      ? "Suggest 1-3 concise ticket titles. Reply with a JSON array of strings only."
      : intent === "acceptance"
        ? "Suggest acceptance criteria. Reply with a single string, bullet points allowed."
        : intent === "steps"
          ? "Suggest steps to reproduce for this bug. Reply with a single string, numbered."
          : "Suggest improvements. Reply with a short paragraph.";

  const res = await chat([
    { role: "system", content: "You respond only with the requested JSON or text. No preamble." },
    { role: "user", content: `${prompt}\n\nDescription:\n${description.slice(0, 3000)}` },
  ]);

  let parsed: unknown = null;
  try {
    const trimmed = res.trim().replace(/^```json?\n?|\n?```$/g, "");
    parsed = JSON.parse(trimmed);
  } catch {
    parsed = res;
  }

  return NextResponse.json({
    suggestions: Array.isArray(parsed) ? parsed : [parsed],
    raw: res,
  });
}
