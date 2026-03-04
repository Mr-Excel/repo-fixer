import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { chat } from "@/lib/groq";
import { apiError } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const commentId = body.commentId;
  const question = body.question;
  if (!commentId || !question) return apiError("commentId and question required", 400);

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const ticket = await db.collection(COLLECTIONS.tickets).findOne({
    _id: new ObjectId(id),
    userId: new ObjectId(session.user.id),
  });
  if (!ticket) return apiError("Not found", 404);

  const t = ticket as unknown as { title: string; type: string; description: string };
  const context = `Ticket: ${t.title} (${t.type})\nDescription: ${t.description}`;
  const answer = await chat([
    { role: "system", content: "You are a helpful assistant answering questions about a development ticket. Be concise and contextual." },
    { role: "user", content: `${context}\n\nQuestion: ${question}` },
  ]);

  await db.collection(COLLECTIONS.ticketComments).updateOne(
    { _id: new ObjectId(commentId), ticketId: new ObjectId(id) },
    { $set: { answer, updatedAt: new Date() } }
  );

  return NextResponse.json({ answer });
}
