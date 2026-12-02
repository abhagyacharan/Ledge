"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  const [upgrade, setUpgrade] = useState<string | null>(null);
  return (
    <GoalStep
      initial={initialGoal}
      warnOnChange={false}
      voice={voice}
      soFar={NOTHING_YET}
      onClose={() => router.push("/plans")}
      errorExtra={
        upgrade ? (
          <Link href={upgrade} className="text-[13px] font-semibold underline underline-offset-2">
            Upgrade to Premium
          </Link>
        ) : null
      }
      onSubmit={async (goal) => {
        const result = await call(startPlanAction({ goal }));
        setUpgrade(null);
        if (!result.ok) {
          // Only set when billing is configured (the action decides).
          setUpgrade(result.fieldErrors?.upgrade ?? null);
          return problemOf(result);
        }
        router.push(`/plans/${result.data.planId}/setup`);
        // Stay busy until the next page arrives.
        return null;
      }}
    />
  );
}
