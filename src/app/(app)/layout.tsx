import { UndoNotices } from "@/components/UndoRemoval";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { weddingAccessWhere } from "@/lib/wedding-access";
import { prisma } from "@/lib/prisma";
import InboxNotifications from "@/components/InboxNotifications";
import Sidebar from "@/components/Sidebar";
import MobileNav from "@/components/MobileNav";
import ImpersonationBanner from "@/components/ImpersonationBanner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  // Prefer a concrete wedding for couples and accounts with a single booking.
  const accessible = await prisma.wedding.findMany({
    where: weddingAccessWhere(user, "portal"),
    select: { id: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
    take: 2,
  });
  const taskWeddingId = user.role === "couple" || accessible.length === 1 ? accessible[0]?.id : undefined;

  return (
    <InboxNotifications key={user.id}><div className="flex min-h-screen">
      <UndoNotices />
      <Sidebar user={user} taskWeddingId={taskWeddingId} />
      <div className="flex-1 min-w-0 flex flex-col">
        <ImpersonationBanner />
        <MobileNav user={user} taskWeddingId={taskWeddingId} />
        <main className="ddp-main-content flex-1 min-w-0 overflow-auto" style={{ background: "var(--background)" }}>
          {children}
        </main>
      </div>
    </div></InboxNotifications>
  );
}
