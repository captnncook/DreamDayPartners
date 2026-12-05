import { cache } from "react";
import { notFound } from "next/navigation";
import { fixtureVendorFilter } from "@/lib/fixture-vendors";
import { prisma } from "@/lib/prisma";
import { publicMetadata } from "@/lib/public-metadata";
import VendorProfile from "./VendorProfile";

const getProfile = cache(async (id: string) => {
  const vendor = await prisma.vendor.findFirst({
    where: { id, archivedAt: null, ...fixtureVendorFilter() },
    select: { id: true, name: true, category: true, city: true, description: true, isPremium: true },
  });
  if (!vendor) notFound();
  return vendor;
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const vendor = await getProfile((await params).id);
  const title = [vendor.name, vendor.category, vendor.city].filter(Boolean).join(" · ");
  return publicMetadata(`/leveranciers/${vendor.id}`, title, vendor.description?.trim() || `Ontdek ${title} op DreamDay Platform.`);
}

export default async function VendorPage({ params }: Props) {
  const vendor = await getProfile((await params).id);
  return <VendorProfile key={vendor.id} initialVendor={vendor} />;
}
