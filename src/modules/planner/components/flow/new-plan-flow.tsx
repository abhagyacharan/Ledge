"use client";

import { useRouter } from "next/navigation";
import { startPlanAction } from "../../actions";
import { call, problemOf } from "./call";
import { GoalStep } from "./goal-step";

const NOTHING_YET = { lines: [], onJump: () => {} };

/**
 * `/plans/new`: the goal step only. The draft exists once the goal is saved, then setup takes
 * over. `initialGoal` comes from `?goal=` (an example chip, the capture sheet, quick add).
 */
export function NewPlanFlow({ voice, initialGoal = "" }: { voice: boolean; initialGoal?: string }) {
  const router = useRouter();
  return (
    <GoalStep
      initial={initialGoal}
      warnOnChange={false}
      voice={voice}
      soFar={NOTHING_YET}
      onClose={() => router.push("/plans")}
      onSubmit={async (goal) => {
        const result = await call(startPlanAction({ goal }));
        if (!result.ok) return problemOf(result);
        router.push(`/plans/${result.data.planId}/setup`);
        // Stay busy until the next page arrives.
        return null;
      }}
    />
  );
}
