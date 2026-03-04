import { redirect } from "next/navigation";
import { auth } from "@/lib/next-auth";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (session?.user?.id) redirect("/integrations");
  return <>{children}</>;
}
