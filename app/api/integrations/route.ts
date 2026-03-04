import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { listIntegrationsByUser } from "@/lib/integrations";
import { apiError } from "@/lib/validation";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const list = await listIntegrationsByUser(session.user.id);
  return NextResponse.json(list);
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return apiError("id required", 400);
  const { deleteIntegration } = await import("@/lib/integrations");
  const deleted = await deleteIntegration(id, session.user.id);
  if (!deleted) return apiError("Not found", 404);
  return NextResponse.json({ ok: true });
}
