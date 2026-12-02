import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { tasksPathFor } from "@/lib/task-navigation";

export default async function LegacyTasksPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  redirect(await tasksPathFor(user));
}
