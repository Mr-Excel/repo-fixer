import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { getDecryptedToken } from "@/lib/integrations";
import { apiError } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return apiError("Unauthorized", 401);
  const integrationId = req.nextUrl.searchParams.get("integrationId");
  if (!integrationId) return apiError("integrationId required", 400);

  let token: string;
  try {
    token = await getDecryptedToken(integrationId, session.user.id);
  } catch {
    return apiError("Integration not found", 404);
  }

  const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
    },
  });
  if (!res.ok) {
    return apiError("Failed to fetch repositories", 502);
  }
  const repos = (await res.json()) as Array<{
    id: number;
    full_name: string;
    name: string;
    private: boolean;
    html_url: string;
    default_branch?: string;
    updated_at: string;
  }>;
  const list = repos.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    name: r.name,
    private: r.private,
    htmlUrl: r.html_url,
    defaultBranch: r.default_branch ?? "main",
    updatedAt: r.updated_at,
  }));
  return NextResponse.json(list);
}
