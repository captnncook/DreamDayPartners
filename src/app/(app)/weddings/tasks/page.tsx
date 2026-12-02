import { taskOverviewPath, tasksPathFor } from "@/lib/task-navigation";
import { getSession } from "@/lib/session";
import { weddingAccessWhere } from "@/lib/wedding-access";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import MyTasksClient from "./MyTasksClient";

export default async function MyTasksPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  const destination = await tasksPathFor(user);
  if (destination !== taskOverviewPath) redirect(destination);

  // Bruidspaar ziet alle taken van hun bruiloft(en), niet alleen de taken die
  // letterlijk aan henzelf zijn toegewezen — zelfde aanpak als het dashboard,
  // anders lijkt deze pagina onterecht bijna leeg.
  const where = user.role === "couple"
    ? { wedding: weddingAccessWhere(user, "team") }
    : { assignedTo: user.id };

  const tasks = await prisma.task.findMany({
    where,
    include: { wedding: true },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  const tasksForClient = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate?.toISOString() ?? null,
    weddingId: t.weddingId,
    canEdit: user.role !== "vendor",
    wedding: { title: t.wedding.title },
  }));

  return <MyTasksClient tasks={tasksForClient} />;
}
