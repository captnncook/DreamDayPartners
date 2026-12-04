import { getSession } from "@/lib/session";
import { toPublicUser } from "@/lib/public-user";
import { prisma } from "@/lib/prisma";
import { activeVendorBooking, timelineVendorAccess, weddingAccessWhere, timelineVisibilityWhere } from "@/lib/wedding-access";
import { redirect, notFound } from "next/navigation";
import { getVendorTypeConfig } from "@/lib/vendorTypeConfigs";
import DraaiboekClient from "./DraaiboekClient";

export default async function DraaiboekPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ item?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;
  const itemId = (await searchParams).item;

  const accessWhere = { id: id, ...weddingAccessWhere(user, "portal") };

  const wedding = await prisma.wedding.findFirst({
    where: accessWhere,
    select: { id: true, title: true, date: true, endDate: true },
  });
  if (!wedding) notFound();

  const draaiboeken = await prisma.draaiboek.findMany({
    where: { weddingId: id },
    include: {
      items: {
        where: await timelineVisibilityWhere(user, id),
        include: { vendor: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const { bookings, canCoordinate } = await timelineVendorAccess(user, id);

  const teamMembers = await prisma.weddingTeamMember.findMany({
    where: { weddingId: id },
    include: { user: { select: { id: true, name: true, role: true } } },
  });

  const vendors = await prisma.weddingVendor.findMany({
    where: { weddingId: id, ...(user.role === "vendor" && !canCoordinate ? activeVendorBooking(user.id) : {}) },
    include: { vendor: { select: { id: true, name: true, category: true } } },
  });

  const ownBooking = bookings[0];
  const vendorTemplate = ownBooking && !(ownBooking.vendor.isPremium && ownBooking.vendor.disabledModules.includes("timelinePlanner"))
    ? getVendorTypeConfig(ownBooking.vendor.category).timelineTemplate ?? []
    : [];

  return (
    <DraaiboekClient
      key={itemId ?? id}
      initialItemId={itemId}
      weddingId={id}
      weddingTitle={wedding.title}
      weddingDate={wedding.date.toISOString()}
      weddingEndDate={wedding.endDate ? wedding.endDate.toISOString() : null}
      draaiboeken={JSON.parse(JSON.stringify(draaiboeken))}
      teamMembers={JSON.parse(JSON.stringify(teamMembers))}
      vendors={JSON.parse(JSON.stringify(vendors))}
      currentUser={toPublicUser(user)}
      ownBookingIds={bookings.map(({ id }) => id)}
      canCoordinate={canCoordinate}
      vendorTemplate={vendorTemplate}
    />
  );
}
