import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { auditLog } from "@/lib/audit";

const DELAY_MS = 24 * 60 * 60 * 1000; // 1 day

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const confirm = body.confirm === true;
  if (!confirm) return apiError("Confirmation required", 400);

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const userId = session.user.id;
  const existing = await db.collection(COLLECTIONS.deletionRequests).findOne({
    userId: new ObjectId(userId),
  });
  const deleteAt = new Date(Date.now() + DELAY_MS);

  if (existing) {
    await db.collection(COLLECTIONS.deletionRequests).updateOne(
      { userId: new ObjectId(userId) },
      { $set: { deleteAt, updatedAt: new Date() } }
    );
  } else {
    await db.collection(COLLECTIONS.deletionRequests).insertOne({
      userId: new ObjectId(userId),
      deleteAt,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  await auditLog(userId, "account_delete_request");
  return NextResponse.json({
    ok: true,
    deleteAt: deleteAt.toISOString(),
    message: "Account deletion scheduled. You can cancel within 24 hours.",
  });
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  await db.collection(COLLECTIONS.deletionRequests).deleteOne({
    userId: new ObjectId(session.user.id),
  });
  await auditLog(session.user.id, "account_delete_cancel");
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const doc = await db.collection(COLLECTIONS.deletionRequests).findOne({
    userId: new ObjectId(session.user.id),
  });
  if (!doc) return NextResponse.json({ scheduled: false });
  const d = doc as unknown as { deleteAt: Date };
  return NextResponse.json({
    scheduled: true,
    deleteAt: d.deleteAt.toISOString(),
  });
}
