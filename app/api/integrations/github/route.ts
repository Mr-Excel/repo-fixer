import { NextResponse } from "next/server";
import { auth } from "@/lib/next-auth";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/auth/login", process.env.NEXTAUTH_URL));
  }
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const redirectUri = `${base}/api/integrations/github/callback`;
  const clientId = process.env.AUTH_GITHUB_ID;
  if (!clientId) {
    return NextResponse.json({ error: "GitHub app not configured" }, { status: 500 });
  }
  const state = Buffer.from(JSON.stringify({ userId: session.user.id })).toString("base64url");
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "repo,read:user");
  url.searchParams.set("state", state);
  return NextResponse.redirect(url.toString());
}
