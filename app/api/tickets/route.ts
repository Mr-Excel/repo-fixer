import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { z } from "zod";
import { auditLog } from "@/lib/audit";
import type { ObjectId } from "mongodb";

const createSchema = z.object({
  repositoryId: z.string().min(1),
  title: z.string().min(1).max(300),
  type: z.enum(["bug", "feature", "task"]),
  description: z.string().max(10000),
  acceptanceCriteria: z.array(z.string().max(2000)).default([]),
  stepsToReproduce: z.string().max(5000).optional(),
  impactedComponents: z.string().max(2000).optional(),
  imageDetails: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const GET = auth(async (req) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  const repositoryId = req.nextUrl.searchParams.get("repositoryId");
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const filter: Record<string, unknown> = { userId: new ObjectId(req.auth.user.id) };
  if (repositoryId) filter.repositoryId = new ObjectId(repositoryId);
  const list = await db
    .collection(COLLECTIONS.tickets)
    .find(filter)
    .sort({ updatedAt: -1 })
    .toArray();
  const repoIds = [...new Set((list as Array<{ repositoryId?: unknown }>).map((d) => d.repositoryId).filter(Boolean))] as ObjectId[];
  const repos =
    repoIds.length > 0
      ? await db
          .collection(COLLECTIONS.repositories)
          .find({ _id: { $in: repoIds } })
          .project({ _id: 1, "metadata.fullName": 1, "metadata.name": 1 })
          .toArray()
      : [];
  const repoMap = Object.fromEntries(
    (repos as Array<{ _id: unknown; metadata?: { fullName?: string; name?: string } }>).map((r) => [
      (r._id as { toString(): string }).toString(),
      r.metadata?.fullName ?? r.metadata?.name ?? "",
    ])
  );
  return NextResponse.json(
    list.map((d: Record<string, unknown>) => ({
      id: (d._id as { toString(): string }).toString(),
      repositoryId: d.repositoryId ? (d.repositoryId as { toString(): string }).toString() : null,
      repositoryName: d.repositoryId ? repoMap[(d.repositoryId as { toString(): string }).toString()] ?? "" : "",
      title: d.title,
      type: d.type,
      status: d.status,
      updatedAt: d.updatedAt,
    }))
  );
});

export const POST = auth(async (req) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const repoId = new ObjectId(parsed.data.repositoryId);
  const repo = await db.collection(COLLECTIONS.repositories).findOne({
    _id: repoId,
    userId: new ObjectId(req.auth.user.id),
  });
  if (!repo) return apiError("Repository not found", 404);
  const { insertedId } = await db.collection(COLLECTIONS.tickets).insertOne({
    userId: new ObjectId(req.auth.user.id),
    repositoryId: repoId,
    title: parsed.data.title,
    type: parsed.data.type,
    status: "open",
    description: parsed.data.description,
    acceptanceCriteria: Array.isArray(parsed.data.acceptanceCriteria) ? parsed.data.acceptanceCriteria : [],
    stepsToReproduce: parsed.data.stepsToReproduce ?? "",
    impactedComponents: parsed.data.impactedComponents ?? "",
    clarificationSteps: [],
    imageDetails: parsed.data.imageDetails ?? null,
    previewUrl: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await auditLog(req.auth.user.id, "ticket_create", { title: parsed.data.title, repositoryId: parsed.data.repositoryId });
  return NextResponse.json({ id: insertedId.toString() });
});
