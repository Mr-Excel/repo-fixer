import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDb } from "@/lib/db";
import { COLLECTIONS } from "@/lib/db";
import { apiError } from "@/lib/validation";
import { z } from "zod";

const clarificationStepSchema = z.object({ question: z.string(), answer: z.string().nullable() });
const updateSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  description: z.string().max(10000).optional(),
  acceptanceCriteria: z.array(z.string().max(2000)).optional(),
  stepsToReproduce: z.string().max(5000).optional(),
  impactedComponents: z.string().max(2000).optional(),
  imageDetails: z.record(z.string(), z.unknown()).nullable().optional(),
  previewUrl: z.string().url().nullable().optional(),
  clarificationSteps: z.array(clarificationStepSchema).optional(),
  stepIndex: z.number().int().min(0).optional(),
  stepAnswer: z.string().max(5000).optional(),
});

export const GET = auth(async (req, ctx) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  const { id } = (await ctx?.params) ?? {};
  if (!id) return apiError("Bad request", 400);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const doc = await db.collection(COLLECTIONS.tickets).findOne({ _id: new ObjectId(id), userId: new ObjectId(req.auth.user.id) });
  if (!doc) return apiError("Not found", 404);
  const d = doc as Record<string, unknown>;
  const repoIdObj = d.repositoryId as { toString(): string } | undefined;
  let repositoryName = "";
  if (repoIdObj) {
    const repo = await db.collection(COLLECTIONS.repositories).findOne(
      { _id: repoIdObj },
      { projection: { "metadata.fullName": 1, "metadata.name": 1 } }
    );
    repositoryName = (repo as { metadata?: { fullName?: string; name?: string } })?.metadata?.fullName ?? (repo as { metadata?: { name?: string } })?.metadata?.name ?? "";
  }
  return NextResponse.json({
    id: (d._id as { toString(): string }).toString(),
    repositoryId: repoIdObj ? repoIdObj.toString() : null,
    repositoryName,
    title: d.title,
    type: d.type,
    status: d.status,
    description: d.description,
    acceptanceCriteria: Array.isArray(d.acceptanceCriteria)
      ? d.acceptanceCriteria
      : typeof d.acceptanceCriteria === "string" && d.acceptanceCriteria
        ? [d.acceptanceCriteria]
        : [],
    stepsToReproduce: d.stepsToReproduce ?? "",
    impactedComponents: d.impactedComponents ?? "",
    clarificationSteps: d.clarificationSteps ?? [],
    imageDetails: d.imageDetails ?? null,
    previewUrl: d.previewUrl ?? null,
    updatedAt: d.updatedAt,
  });
});

export const PATCH = auth(async (req, ctx) => {
  if (!req.auth?.user?.id) return apiError("Unauthorized", 401);
  const { id } = (await ctx?.params) ?? {};
  if (!id) return apiError("Bad request", 400);
  const body = await req.json().catch(() => ({}));
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid body", 400);
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.title != null) update.title = parsed.data.title;
  if (parsed.data.description != null) update.description = parsed.data.description;
  if (parsed.data.acceptanceCriteria != null) update.acceptanceCriteria = parsed.data.acceptanceCriteria;
  if (parsed.data.stepsToReproduce != null) update.stepsToReproduce = parsed.data.stepsToReproduce;
  if (parsed.data.impactedComponents != null) update.impactedComponents = parsed.data.impactedComponents;
  if (parsed.data.imageDetails !== undefined) update.imageDetails = parsed.data.imageDetails;
  if (parsed.data.previewUrl !== undefined) update.previewUrl = parsed.data.previewUrl;
  if (parsed.data.clarificationSteps != null) update.clarificationSteps = parsed.data.clarificationSteps;
  if (
    parsed.data.stepIndex != null &&
    parsed.data.stepAnswer !== undefined
  ) {
    const ticket = await db.collection(COLLECTIONS.tickets).findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(req.auth.user.id),
    });
    if (!ticket) return apiError("Not found", 404);
    const steps = (ticket as { clarificationSteps?: Array<{ question: string; answer?: string | null }> }).clarificationSteps ?? [];
    const idx = parsed.data.stepIndex;
    if (idx < steps.length) {
      const next = steps.map((s, i) => (i === idx ? { ...s, answer: parsed.data.stepAnswer ?? null } : s));
      update.clarificationSteps = next;
    }
  }
  const result = await db.collection(COLLECTIONS.tickets).updateOne(
    { _id: new ObjectId(id), userId: new ObjectId(req.auth.user.id) },
    { $set: update }
  );
  if (result.matchedCount === 0) return apiError("Not found", 404);
  return NextResponse.json({ ok: true });
});
