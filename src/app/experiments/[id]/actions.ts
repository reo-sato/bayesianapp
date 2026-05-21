"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Arm } from "@/lib/db/types";

export type RecordRunInput = {
  experimentId: string;
  arm: Arm;
  visitors: number;
  conversions: number;
};

export type RecordRunResult =
  | { ok: true }
  | { ok: false; error: string };

function validate(input: RecordRunInput): string | null {
  if (input.arm !== "A" && input.arm !== "B") return "Arm must be A or B.";
  if (!Number.isInteger(input.visitors) || input.visitors < 0) {
    return "Visitors must be a non-negative integer.";
  }
  if (!Number.isInteger(input.conversions) || input.conversions < 0) {
    return "Conversions must be a non-negative integer.";
  }
  if (input.conversions > input.visitors) {
    return "Conversions cannot exceed visitors.";
  }
  return null;
}

export async function recordRun(
  input: RecordRunInput,
): Promise<RecordRunResult> {
  const validationError = validate(input);
  if (validationError) return { ok: false, error: validationError };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated." };

  const { data: experiment, error: expErr } = await supabase
    .from("experiments")
    .select("id")
    .eq("id", input.experimentId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (expErr) return { ok: false, error: expErr.message };
  if (!experiment) return { ok: false, error: "Experiment not found." };

  const { error: insertErr } = await supabase.from("runs").insert({
    experiment_id: input.experimentId,
    arm: input.arm,
    visitors: input.visitors,
    conversions: input.conversions,
  });

  if (insertErr) return { ok: false, error: insertErr.message };

  revalidatePath(`/experiments/${input.experimentId}`);
  return { ok: true };
}
