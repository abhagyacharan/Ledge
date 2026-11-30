import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlanPageView } from "@/modules/planner/components/plans/plan-page";
import { parseListView } from "@/modules/planner/plan-page";
import { ListScreen } from "@/modules/todos/components/list-screen";
import { id as uuid } from "@/modules/todos/schema";
import { getList } from "@/server/data/lists";
import { getPlanForList } from "@/server/data/plan-page";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "List" };

export default async function ListPage({ params, searchParams }: PageProps<"/lists/[listId]">) {
  const { userId } = await requireUser();
  const [{ listId }, query] = await Promise.all([params, searchParams]);

  const parsed = uuid.safeParse(listId);
  if (!parsed.success) notFound();
  const list = await getList(userId, parsed.data);
  if (!list) notFound(); // someone else's list looks exactly like a missing one

  const first = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : undefined;

  // A list a plan made for itself is that plan's page (docs/specs/plans-redesign.md §1). Any other
  // list, including one a plan only put its tasks into, is the normal list screen.
  const plan = await getPlanForList(userId, list.id);
  if (plan) {
    return (
      <PlanPageView
        userId={userId}
        plan={plan}
        taskParam={first(query.task)}
        variant="list"
        list={list}
        view={parseListView((key) => first(query[key]))}
      />
    );
  }

  return <ListScreen userId={userId} list={list} taskParam={first(query.task)} />;
}
