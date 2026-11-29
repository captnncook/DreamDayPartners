import { getSession } from "@/lib/session";
import { toPublicUser } from "@/lib/public-user";
import { prisma } from "@/lib/prisma";
import { weddingAccessWhere, weddingThreadWhere } from "@/lib/wedding-access";
import { redirect, notFound } from "next/navigation";
import MessagesClient from "./MessagesClient";

export default async function MessagesPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const wedding = await prisma.wedding.findFirst({ where: { id, ...weddingAccessWhere(user, "portal") }, select: { id: true, title: true } });
  if (!wedding) notFound();

  const threadFilter = await weddingThreadWhere(user, id);
  let linkedVendors: { id: string; name: string }[] = [];

  if (user.role === "couple") {
    // Het bruidspaar is eigenaar van de bruiloft en moet elk gesprek over
    // deze bruiloft kunnen zien, ook een net zelf aangemaakt "vendor"-thread
    // — voorheen filterde dit alleen op type "couple", waardoor een eigen
    // "Leverancier"-gesprek na een herlaad leek te zijn verdwenen.
    const weddingVendors = await prisma.weddingVendor.findMany({
      where: { weddingId: id },
      include: { vendor: { select: { id: true, name: true } } },
    });
    linkedVendors = weddingVendors.map((wv) => wv.vendor);
  }

  const threads = await prisma.messageThread.findMany({
    where: threadFilter,
    include: {
      messages: {
        include: { sender: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <MessagesClient
      weddingId={id}
      weddingTitle={wedding.title}
      threads={JSON.parse(JSON.stringify(threads))}
      currentUser={toPublicUser(user)}
      linkedVendors={linkedVendors}
    />
  );
}
