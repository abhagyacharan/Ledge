"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ok } from "@/lib/result";
import { guarded } from "@/server/action-guard";
import { dismissWrapped } from "@/server/data/wrapped";

const dismissSchema = z.object({ year: z.number().int().min(2000).max(2200) });

/** Hides Home's "your year is ready" card for that year (it comes back next December). */
export async function dismissWrappedAction(input: unknown) {
  return guarded(dismissSchema, input, async ({ year }, userId) => {
    await dismissWrapped(userId, year);
    revalidatePath("/");
    return ok();
  });
}
