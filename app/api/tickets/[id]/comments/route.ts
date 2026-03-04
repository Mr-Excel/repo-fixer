import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { z } from "zod";

const bodySchema = z.object({
  question: z.string().min(1).max(2000),
});

export async function GET(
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
  const comments = await db
    .collection(COLLECTIONS.ticketComments)
    .find({ ticketId: new ObjectId(id) })
    .sort({ createdAt: 1 })
    .toArray();
  const items = comments.map((c) => ({
    id: (c._id as unknown as { toString(): string }).toString(),
    question: c.question,
    answer: c.answer,
    createdAt: c.createdAt,
  }));
  return NextResponse.json(items);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const ticket = await db.collection(COLLECTIONS.tickets).findOne({
    _id: new ObjectId(id),
    userId: new ObjectId(session.user.id),
  });
  if (!ticket) return apiError("Not found", 404);

  const { insertedId } = await db.collection(COLLECTIONS.ticketComments).insertOne({
    ticketId: new ObjectId(id),
    userId: new ObjectId(session.user.id),
    question: parsed.data.question,
    answer: null,
    createdAt: new Date(),
  });
  return NextResponse.json({ id: insertedId.toString(), answer: null });
}
