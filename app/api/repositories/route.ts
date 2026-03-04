import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const list = await db
    .collection(COLLECTIONS.repositories)
    .find({ userId: new ObjectId(session.user.id) })
    .sort({ "metadata.updatedAt": -1 })
    .project({
      _id: 1,
      provider: 1,
      "metadata.fullName": 1,
      "metadata.name": 1,
      "metadata.htmlUrl": 1,
      "metadata.defaultBranch": 1,
      "metadata.updatedAt": 1,
      updatedAt: 1,
    })
    .toArray();
  const items = list.map((d: { _id: unknown; metadata?: { fullName?: string; name?: string; htmlUrl?: string; defaultBranch?: string; updatedAt?: Date }; updatedAt?: Date }) => ({
    id: (d._id as { toString(): string }).toString(),
    fullName: d.metadata?.fullName,
    name: d.metadata?.name,
    htmlUrl: d.metadata?.htmlUrl,
    defaultBranch: d.metadata?.defaultBranch,
    updatedAt: d.metadata?.updatedAt ?? d.updatedAt,
  }));
  return NextResponse.json(items);
}
