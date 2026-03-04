import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { chatWithImage } from "@/lib/groq";
import { apiError } from "@/lib/validation";

const PROMPT = `Analyze this image and return a single JSON object with structured details. Include:
- summary: short description of what the image shows (e.g. UI, diagram, screenshot, error)
- elements: array of strings describing main elements (buttons, text, errors, layout)
- textContent: any visible text you can read (concise)
- suggestedContext: short string to append to a ticket description (what this image adds)

Reply with only the JSON object, no markdown or preamble.`;

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);

  let base64: string;
  let mimeType = "image/png";

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = await req.json().catch(() => ({}));
    const data = body.data ?? body.image ?? body.base64;
    if (!data || typeof data !== "string") return apiError("JSON body must include 'data' or 'image' (base64 string)", 400);
    base64 = data.replace(/^data:image\/\w+;base64,/, "");
    const match = (body.data ?? body.image ?? "").match(/^data:(image\/\w+);base64,/);
    if (match) mimeType = match[1];
  } else if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") ?? formData.get("image");
    if (!file || !(file instanceof Blob)) return apiError("Form must include 'file' or 'image'", 400);
    const buf = Buffer.from(await file.arrayBuffer());
    base64 = buf.toString("base64");
    const type = file.type;
    if (type && type.startsWith("image/")) mimeType = type;
  } else {
    return apiError("Send JSON with base64 image or multipart/form-data with file", 400);
  }

  if (!base64.length) return apiError("Empty image data", 400);

  try {
    const raw = await chatWithImage(base64, PROMPT, { mimeType });
    const trimmed = raw.trim().replace(/^```json?\n?|\n?```$/g, "");
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    return NextResponse.json(parsed);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Image analysis failed";
    return apiError(message, 400);
  }
}
