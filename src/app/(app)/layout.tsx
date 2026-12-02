import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { tasksPathFor } from "@/lib/task-navigation";
import Sidebar from "@/components/Sidebar";
import MobileNav from "@/components/MobileNav";
import ImpersonationBanner from "@/components/ImpersonationBanner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const tasksHref = await tasksPathFor(user);

  return (
    <div className="flex min-h-screen">
      <Sidebar user={user} tasksHref={tasksHref} />
      <div className="flex-1 min-w-0 flex flex-col">
        <ImpersonationBanner />
        <MobileNav user={user} tasksHref={tasksHref} />
        <main className="ddp-main-content flex-1 min-w-0 overflow-auto" style={{ background: "var(--background)" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
