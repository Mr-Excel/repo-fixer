import { redirect } from "next/navigation";
import { auth } from "@/lib/next-auth";
import { isOnboardingComplete } from "@/lib/onboarding";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/auth/login");
  }
  const complete = await isOnboardingComplete(session.user.id);
  if (!complete) {
    redirect("/onboarding");
  }
  return <AppShell>{children}</AppShell>;
}
