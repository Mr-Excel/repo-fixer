import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";
import { storeIntegrationToken } from "@/lib/integrations";
import { auditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/auth/login", process.env.NEXTAUTH_URL));
  }
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";

  if (error) {
    return NextResponse.redirect(`${base}/integrations?error=${encodeURIComponent(error)}`);
  }
  if (!code || !state) {
    return NextResponse.redirect(`${base}/integrations?error=missing_params`);
  }
  let userId: string;
  try {
    userId = JSON.parse(Buffer.from(state, "base64url").toString()).userId;
    if (userId !== session.user?.id) throw new Error("state mismatch");
  } catch {
    return NextResponse.redirect(`${base}/integrations?error=invalid_state`);
  }

  const clientId = process.env.AUTH_GITHUB_ID;
  const clientSecret = process.env.AUTH_GITHUB_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${base}/integrations?error=config`);
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: `${base}/api/integrations/github/callback`,
    }),
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(
      `${base}/integrations?error=${encodeURIComponent(tokenData.error ?? "no_token")}`
    );
  }

  const userRes = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const ghUser = (await userRes.json()) as { login?: string; name?: string | null };
  const accountId = ghUser.login ?? "unknown";
  const accountDisplayName = ghUser.name ?? null;

  const integrationId = await storeIntegrationToken(
    userId,
    "github",
    accountId,
    accountDisplayName,
    tokenData.access_token
  );
  await auditLog(userId, "integration_connect", { provider: "github", accountId });

  return NextResponse.redirect(
    `${base}/integrations?open=github&integrationId=${integrationId}`
  );
}
