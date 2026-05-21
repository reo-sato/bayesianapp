"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { MetricDirection } from "@/lib/db/types";

export type GuardrailInput = {
  name: string;
  direction: MetricDirection;
  threshold_pct: number;
};

export type CreateExperimentInput = {
  name: string;
  hypothesis: string;
  launch_condition: string;
  stop_condition: string;
  primary_metric: {
    name: string;
    direction: MetricDirection;
  };
  guardrails: GuardrailInput[];
};

export type CreateExperimentResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

function validate(input: CreateExperimentInput): string | null {
  if (!input.name.trim()) return "Experiment name is required.";
  if (!input.launch_condition.trim()) return "Launch condition is required.";
  if (!input.stop_condition.trim()) return "Stop condition is required.";
  if (!input.primary_metric.name.trim()) return "Primary metric name is required.";
  for (const g of input.guardrails) {
    if (!g.name.trim()) return "Every guardrail metric needs a name.";
    if (!Number.isFinite(g.threshold_pct)) {
      return "Every guardrail metric needs a numeric threshold (%).";
    }
  }
  return null;
}

export async function createExperiment(
  input: CreateExperimentInput,
): Promise<CreateExperimentResult> {
  const validationError = validate(input);
  if (validationError) return { ok: false, error: validationError };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated." };

  const { data: experiment, error: expErr } = await supabase
    .from("experiments")
    .insert({
      owner_id: user.id,
      name: input.name.trim(),
      hypothesis: input.hypothesis.trim() || null,
      launch_condition: input.launch_condition.trim(),
      stop_condition: input.stop_condition.trim(),
    })
    .select("id")
    .single();

  if (expErr || !experiment) {
    return { ok: false, error: expErr?.message ?? "Failed to create experiment." };
  }

  const metricRows = [
    {
      experiment_id: experiment.id,
      name: input.primary_metric.name.trim(),
      role: "primary" as const,
      value_type: "binary" as const,
      unit: "rate",
      direction: input.primary_metric.direction,
      guardrail_threshold_pct: null,
    },
    ...input.guardrails.map((g) => ({
      experiment_id: experiment.id,
      name: g.name.trim(),
      role: "guardrail" as const,
      value_type: "binary" as const,
      unit: "rate",
      direction: g.direction,
      guardrail_threshold_pct: g.threshold_pct,
    })),
  ];

  const { error: metricsErr } = await supabase.from("metrics").insert(metricRows);

  if (metricsErr) {
    // TODO: 本番運用時は PostgREST RPC（plpgsql 関数）化を検討し、experiments + metrics を単一トランザクションで作る。
    // 現状は補償削除でロールバック相当を実現する MVP 割り切り。
    await supabase.from("experiments").delete().eq("id", experiment.id);
    return { ok: false, error: metricsErr.message };
  }

  revalidatePath("/experiments");
  redirect("/experiments");
}
