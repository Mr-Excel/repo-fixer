import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { z } from "zod";
import { apiError } from "@/lib/validation";
import { auditLog } from "@/lib/audit";

const bodySchema = z.object({
  integrationId: z.string(),
  repoId: z.number(),
  fullName: z.string(),
  name: z.string(),
  htmlUrl: z.string(),
  defaultBranch: z.string(),
  private: z.boolean(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);

  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const userId = new ObjectId(session.user.id);
  const existing = await db.collection(COLLECTIONS.repositories).findOne({
    userId,
    "metadata.fullName": parsed.data.fullName,
  });
  if (existing) {
    return apiError("Repository already linked", 409);
  }

  const { insertedId } = await db.collection(COLLECTIONS.repositories).insertOne({
    userId,
    integrationId: new ObjectId(parsed.data.integrationId),
    provider: "github",
    metadata: {
      repoId: parsed.data.repoId,
      fullName: parsed.data.fullName,
      name: parsed.data.name,
      htmlUrl: parsed.data.htmlUrl,
      defaultBranch: parsed.data.defaultBranch,
      private: parsed.data.private,
      updatedAt: new Date(),
    },
    envVars: [],
    updatedAt: new Date(),
    createdAt: new Date(),
  });
  await auditLog(session.user.id, "repo_link", { fullName: parsed.data.fullName });
  return NextResponse.json({ id: insertedId.toString() });
}
