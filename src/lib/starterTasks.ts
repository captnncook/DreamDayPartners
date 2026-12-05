import { prisma } from "@/lib/prisma";

// Standaard checklist voor een net aangemaakte bruiloft. Bestond al als
// los, hand-matig te activeren knopje ("20 standaardtaken toevoegen?") op
// de takenpagina, maar een net aangemeld bruidspaar landt daarvoor eerst op
// een volledig leeg takenoverzicht ("Geen taken. Geniet ervan!") zonder
// enige aanwijzing dat deze checklist bestaat — vooral vervelend voor een
// bruiloft met een korte planningstermijn die juist houvast nodig heeft.
export const STARTER_TASKS = [
  { title: "Datum en locatie bepalen", category: "venue" },
  { title: "Budget vaststellen", category: "general" },
  { title: "Gastenlijst opstellen", category: "general" },
  { title: "Trouwlocatie boeken", category: "venue" },
  { title: "Catering regelen", category: "catering" },
  { title: "Fotograaf boeken", category: "photo" },
  { title: "Trouwkleding uitzoeken", category: "clothing" },
  { title: "Bloemen en decoratie regelen", category: "decoration" },
  { title: "DJ of band boeken", category: "music" },
  { title: "Uitnodigingen versturen", category: "general" },
  { title: "Huwelijkse voorwaarden bespreken", category: "legal" },
  { title: "Trouwambtenaar regelen", category: "legal" },
  { title: "Huwelijksreis plannen", category: "general" },
  { title: "Taart bestellen", category: "catering" },
  { title: "Make-up en haar afspraken maken", category: "clothing" },
  { title: "Vervoer regelen", category: "general" },
  { title: "Dag-draaiboek opstellen", category: "general" },
  { title: "Zitplaatsindeling gasten maken", category: "general" },
  { title: "Ringen uitzoeken en bestellen", category: "general" },
  { title: "Huwelijksgeloften schrijven", category: "general" },
];

export async function seedStarterTasks(weddingId: string) {
  await prisma.$transaction(async tx => {
    // The title is only used to recognize starter tasks. Other contributors
    // may independently create separate tasks with the same wording.
    await tx.$queryRaw`SELECT id FROM weddings WHERE id = ${weddingId} FOR UPDATE`;
    const existing = await tx.task.findMany({
      where: { weddingId, vendorBookingId: null, title: { in: STARTER_TASKS.map(task => task.title) } },
      select: { title: true },
    });
    const titles = new Set(existing.map(task => task.title));
    await tx.task.createMany({
      data: STARTER_TASKS.filter(task => !titles.has(task.title)).map(task => ({
        ...task,
        weddingId,
        status: "open",
      })),
    });
  });
}
