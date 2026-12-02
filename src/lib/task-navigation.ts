import { cache } from "react";
import { prisma } from "./prisma";
import { weddingAccessWhere, type WeddingActor } from "./wedding-access";

export const taskOverviewPath = "/weddings/tasks";

const resolveTasksPath = cache(async (id: string, role: string) => {
  if (!["couple", "planner", "team_member"].includes(role)) return taskOverviewPath;

  const weddings = await prisma.wedding.findMany({
    where: weddingAccessWhere({ id, role }, "team"),
    select: { id: true },
    take: 2,
  });

  // Keep the cross-wedding view when a user has several projects.
  return weddings.length === 1 ? `/weddings/${weddings[0].id}/tasks` : taskOverviewPath;
});

export function tasksPathFor(user: WeddingActor) {
  return resolveTasksPath(user.id, user.role);
}
