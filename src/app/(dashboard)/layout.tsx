import { AppShell } from "@/components/shell";
import { pageUser } from "@/lib/page-auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  return <AppShell me={{ name: user.name, username: user.username, role: user.role }}>{children}</AppShell>;
}
