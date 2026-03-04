import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";

/** List vault secrets (id, name, category, masked) — no values. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const list = await db
    .collection(COLLECTIONS.vaultSecrets)
    .find({ userId: new ObjectId(session.user.id) })
    .sort({ updatedAt: -1 })
    .project({ _id: 1, name: 1, category: 1, updatedAt: 1, last4Chars: 1 })
    .toArray();
  const items = list.map((d) => ({
    id: (d._id as { toString(): string }).toString(),
    name: d.name,
    category: d.category,
    updatedAt: d.updatedAt,
    masked: `••••••${d.last4Chars ?? "****"}`,
  }));
  return NextResponse.json(items);
}
