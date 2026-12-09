import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { preparePhoto } from "@/lib/display-photo";

export async function POST(req: Request) {
  const user = await getSession();
  if (user?.role !== "couple" || !isSessionRequestAllowed(req)) return new Response(null, { status: 403 });
  const form = await req.formData().catch(() => null);
  const photo = await preparePhoto(form?.get("photo") ?? "", 320).catch(() => null);
  if (!photo) return Response.json({ error: "Kies een JPG-, PNG- of WebP-foto van maximaal 8 MB." }, { status: 400 });
  const avatar = `/api/fotos/profiel/${user.id}?v=${photo.version}`;
  await prisma.$transaction([
    prisma.profilePhoto.upsert({ where: { id: user.id }, create: { id: user.id, ...photo }, update: photo }),
    prisma.user.update({ where: { id: user.id }, data: { avatar } }),
  ]);
  return Response.json({ avatar });
}
