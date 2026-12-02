import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PlanPageView } from "@/modules/planner/components/plans/plan-page";
import { parseListView } from "@/modules/planner/plan-page";
import { id as uuid } from "@/modules/todos/schema";
import { getList } from "@/server/data/lists";
import { getPlanForList } from "@/server/data/plan-page";
import { getPlan } from "@/server/data/plans";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Plan" };

/**
 * A plan's page (docs/specs/plans-redesign.md §6). The same page opens from the plan's own list
 * (`/lists/[id]`); this is its address under Plans. A draft is not a page: it goes back to its setup.
 * An active plan with its own list opens there instead, so a plan has one page whichever way you
 * reach it (O, 2026-12-02). Finished and archived plans, whose lists are plain lists, stay here.
 */
export default async function PlanPage({ params, searchParams }: PageProps<"/plans/[id]">) {
  const { userId } = await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const parsed = uuid.safeParse(id);
  if (!parsed.success) notFound();
  const plan = await getPlan(userId, parsed.data);
  if (!plan) notFound(); // someone else's plan looks exactly like a missing one
  if (plan.status === "draft") redirect(`/plans/${plan.id}/setup`);
  const first = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : undefined;
  if (plan.status === "active" && plan.listId) {
    const [owner, list] = await Promise.all([
      getPlanForList(userId, plan.listId),
      getList(userId, plan.listId),
    ]);
    if (owner?.id === plan.id && list && !list.isArchived) {
      const task = first(query.task);
      redirect(`/lists/${list.id}${task ? `?task=${encodeURIComponent(task)}` : ""}`);
    }
  }

  return (
    <PlanPageView
      userId={userId}
      plan={plan}
      taskParam={first(query.task)}
      variant="plans"
      view={parseListView((key) => first(query[key]))}
    />
  );
}
