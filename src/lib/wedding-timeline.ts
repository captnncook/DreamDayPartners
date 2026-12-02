import { prisma } from "./prisma";
import { timelineDays, timelineDayIndex } from "./wedding-timeline-days";

export function getOrCreateTimelineDay(weddingId: string, index = 0) {
  return prisma.$transaction(async tx => {
    if (!Number.isInteger(index)) return null;
    // All writers serialize timeline creation on the same wedding row.
    const [wedding] = await tx.$queryRaw<{ date: Date; endDate: Date | null }[]>`
      SELECT date, "endDate" FROM weddings WHERE id = ${weddingId} FOR UPDATE
    `;
    if (!wedding) return null;
    const days = timelineDays(wedding.date, wedding.endDate);
    if (!days[index]) return null;

    const schedules = await tx.draaiboek.findMany({
      where: { weddingId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    const existing = schedules.find(schedule => timelineDayIndex(days, schedule.date) === index);
    if (existing) return existing;
    return tx.draaiboek.create({
      data: { weddingId, title: "Draaiboek", date: days.length > 1 ? new Date(days[index]) : null },
    });
  });
}
