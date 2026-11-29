import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { activeVendorBooking, weddingAccessWhere } from "@/lib/wedding-access";
import { publicUserSelect } from "@/lib/public-user";
import { redirect } from "next/navigation";
import AllMessagesClient from "./AllMessagesClient";

export default async function AllMessagesPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const bookings = user.role === "vendor" ? await prisma.weddingVendor.findMany({
    where: activeVendorBooking(user.id), select: { weddingId: true, vendorId: true },
  }) : null;
  const threads = await prisma.messageThread.findMany({
    where: bookings ? { type: "vendor", OR: bookings } : {
      wedding: weddingAccessWhere(user, "team"),
      ...(user.role === "couple" ? { type: "couple" } : {}),
    },
    include: { wedding: { select: { id: true, title: true } }, messages: {
      include: { sender: { select: publicUserSelect } }, orderBy: { createdAt: "desc" }, take: 1,
    } },
    orderBy: { createdAt: "desc" },
  });

  return <AllMessagesClient threads={JSON.parse(JSON.stringify(threads))} />;
}
