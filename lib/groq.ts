import Groq from "groq-sdk";

let client: Groq | null = null;

export function getGroq(): Groq {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set");
  if (!client) client = new Groq({ apiKey: key });
  return client;
}

const MODEL = "llama-3.3-70b-versatile";

export async function streamChat(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>
): Promise<AsyncIterable<{ text: string }>> {
  const groq = getGroq();
  const stream = await groq.chat.completions.create({
    model: MODEL,
    messages: messages as Parameters<Groq["chat"]["completions"]["create"]>[0]["messages"],
    stream: true,
  });
  return {
    async *[Symbol.asyncIterator]() {
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) yield { text: delta };
      }
    },
  };
}

export async function chat(
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>
): Promise<string> {
  const groq = getGroq();
  const res = await groq.chat.completions.create({
    model: MODEL,
    messages: messages as Parameters<Groq["chat"]["completions"]["create"]>[0]["messages"],
  });
  return res.choices[0]?.message?.content ?? "";
}

const VISION_MODEL = "llama-3.2-90b-vision-preview";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } };

/** Analyze an image with Groq vision and return structured details (JSON). */
export async function chatWithImage(
  imageBase64: string,
  prompt: string,
  options?: { mimeType?: string }
): Promise<string> {
  const groq = getGroq();
  const dataUrl = imageBase64.startsWith("data:") ? imageBase64 : `data:${options?.mimeType ?? "image/png"};base64,${imageBase64}`;
  const content: ContentPart[] = [
    { type: "text", text: prompt },
    { type: "image_url", image_url: { url: dataUrl, detail: "high" } },
  ];
  const res = await groq.chat.completions.create({
    model: VISION_MODEL,
    messages: [{ role: "user", content }],
  });
  return res.choices[0]?.message?.content ?? "";
}
