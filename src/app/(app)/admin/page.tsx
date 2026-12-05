import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AdminOverviewClient from "./AdminOverviewClient";
import { weddingInactivityCutoff } from "@/lib/wedding-activity";

export default async function AdminPage() {
  const user = await getSession();
  if (!user || user.role !== "admin") redirect("/dashboard");

  const [userCount, weddingCount, vendorCount] = await Promise.all([
    prisma.user.count(), prisma.wedding.count(), prisma.vendor.count(),
  ]);

  const weddings = await prisma.wedding.findMany({
    include: { owner: { select: { name: true } }, _count: { select: { guests: true, vendors: true } } },
    orderBy: { date: "asc" },
  });

  const cutoff = weddingInactivityCutoff();
  const weddingsForClient = weddings.map((w) => ({
    id: w.id,
    title: w.title,
    weddingCode: w.weddingCode,
    ownerName: w.owner.name,
    guestCount: w._count.guests,
    vendorCount: w._count.vendors,
    lastActivityAt: w.lastActivityAt.toISOString(),
    inactive: w.lastActivityAt <= cutoff,
  }));

  return (
    <AdminOverviewClient
      userCount={userCount}
      weddingCount={weddingCount}
      vendorCount={vendorCount}
      weddings={weddingsForClient}
    />
  );
}
