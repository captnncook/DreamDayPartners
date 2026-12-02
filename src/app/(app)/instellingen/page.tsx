import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { weddingAccessWhere } from "@/lib/wedding-access";
import WeddingLocationEditor from "@/components/WeddingLocationEditor";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const user = await getSession();
  const wedding = user?.role === "couple" ? await prisma.wedding.findFirst({
    where: weddingAccessWhere(user, "team"),
    orderBy: [{ date: "asc" }, { id: "asc" }],
    select: { id: true, locationCity: true, province: true },
  }) : null;

  return <SettingsClient locationEditor={wedding && (
    <WeddingLocationEditor weddingId={wedding.id} initialCity={wedding.locationCity ?? ""} initialProvince={wedding.province ?? ""} />
  )} />;
}
