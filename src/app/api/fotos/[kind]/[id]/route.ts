import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (kind === "profiel" && !(await getSession())) return new Response(null, { status: 401 });
  const where = { id };
  const photo = kind === "evenement" ? await prisma.eventPhoto.findUnique({ where }) :
    kind === "profiel" ? await prisma.profilePhoto.findUnique({ where }) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.bytes), { headers: {
    "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff",
    "Cache-Control": kind === "profiel" ? "private, no-store" : "public, max-age=300",
  } });
}
