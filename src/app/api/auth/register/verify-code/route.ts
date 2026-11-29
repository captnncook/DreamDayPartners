import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTImpl(req: NextRequest) {
  const body = await req.json();
  const { pendingId, code } = body as { pendingId: string; code: string };

  if (typeof pendingId !== "string" || typeof code !== "string" || !pendingId || !/^\d{6}$/.test(code.trim())) {
    return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 400 });
  }

  const rows = await prisma.$queryRawUnsafe<Array<{
    id: string; email: string; type: string; data: string;
    code: string; codeExpiresAt: Date; attempts: number;
  }>>(
    `SELECT * FROM "pending_registrations" WHERE id = $1`,
    pendingId
  );

  const pending = rows[0];
  if (!pending) {
    // Kan gebeuren als deze aanvraag al eerder succesvol is afgerond (account
    // bestaat al) en de client per ongeluk nogmaals dezelfde stap uitvoert —
    // niet meteen alarmerend als "kapot", vandaar de zachtere tekst.
    return NextResponse.json({ error: "Deze aanmelding is al verwerkt of verlopen. Probeer in te loggen, of start hieronder opnieuw." }, { status: 404 });
  }
  if (new Date() > new Date(pending.codeExpiresAt)) {
    return NextResponse.json({ error: "De code is verlopen. Vraag een nieuwe aan." }, { status: 410 });
  }
  if (pending.attempts >= 6) return NextResponse.json({ error: "Te veel pogingen. Vraag een nieuwe code aan." }, { status: 429 });
  if (pending.code !== code.trim()) {
    await prisma.$executeRaw`UPDATE "pending_registrations" SET attempts = attempts + 1 WHERE id = ${pendingId} AND attempts < 6`;
    return NextResponse.json({ error: "Onjuiste code. Probeer het opnieuw." }, { status: 422 });
  }

  const verifiedToken = randomBytes(32).toString("base64url");

  const [result] = await prisma.$queryRaw<{ verifiedToken: string }[]>`
    UPDATE "pending_registrations" SET verified=true, "verifiedToken"=COALESCE("verifiedToken", ${verifiedToken})
    WHERE id=${pendingId} AND code=${code.trim()} AND attempts < 6 AND "codeExpiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    RETURNING "verifiedToken"
  `;
  if (!result?.verifiedToken) return NextResponse.json({ error: "Verificatie verlopen" }, { status: 410 });
  return NextResponse.json({ verifiedToken: result.verifiedToken });
}

export const POST = withErrorLogging(POSTImpl);
