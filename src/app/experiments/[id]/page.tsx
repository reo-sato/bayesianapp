import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Experiment, Metric, Run } from "@/lib/db/types";
import { ResultForm } from "./result-form";

async function latestRun(
  supabase: Awaited<ReturnType<typeof createClient>>,
  experimentId: string,
  arm: "A" | "B",
): Promise<Run | null> {
  const { data } = await supabase
    .from("runs")
    .select("id, experiment_id, arm, visitors, conversions, recorded_at, created_at")
    .eq("experiment_id", experimentId)
    .eq("arm", arm)
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Run | null) ?? null;
}

export default async function ExperimentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: experiment } = await supabase
    .from("experiments")
    .select(
      "id, owner_id, name, hypothesis, status, launch_condition, stop_condition, created_at, updated_at",
    )
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!experiment) notFound();
  const exp = experiment as Experiment;

  const { data: metricsData } = await supabase
    .from("metrics")
    .select(
      "id, experiment_id, name, role, value_type, unit, direction, guardrail_threshold_pct, created_at",
    )
    .eq("experiment_id", exp.id)
    .order("created_at", { ascending: true });
  const metrics = (metricsData ?? []) as Metric[];
  const primary = metrics.find((m) => m.role === "primary") ?? null;
  const guardrails = metrics.filter((m) => m.role === "guardrail");

  const [armA, armB] = await Promise.all([
    latestRun(supabase, exp.id, "A"),
    latestRun(supabase, exp.id, "B"),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{exp.name}</h1>
        <Link href="/experiments" className="text-sm underline">
          Back to list
        </Link>
      </div>

      <section className="flex flex-col gap-3 border rounded p-4">
        <Row label="Status" value={exp.status} />
        {exp.hypothesis && <Row label="Hypothesis" value={exp.hypothesis} />}
        <Row label="Launch condition" value={exp.launch_condition} />
        <Row label="Stop condition" value={exp.stop_condition} />
        <Row
          label="Primary metric"
          value={
            primary
              ? `${primary.name} (${primary.direction === "increase" ? "higher is better" : "lower is better"})`
              : "—"
          }
        />
        <div className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-wide text-zinc-500">
            Guardrails
          </span>
          {guardrails.length === 0 ? (
            <span className="text-sm">—</span>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {guardrails.map((g) => (
                <li key={g.id}>
                  {g.name} — max {g.guardrail_threshold_pct}% deterioration (
                  {g.direction === "increase" ? "higher is better" : "lower is better"})
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Latest results</h2>
        <div className="grid grid-cols-2 gap-3">
          <ArmCard label="Arm A" run={armA} />
          <ArmCard label="Arm B" run={armB} />
        </div>
      </section>

      <ResultForm experimentId={exp.id} />
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      <span className="text-sm whitespace-pre-wrap">{value}</span>
    </div>
  );
}

function ArmCard({ label, run }: { label: string; run: Run | null }) {
  return (
    <div className="border rounded p-4 flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-zinc-500">
        {label}
      </span>
      {run ? (
        <>
          <span className="text-sm">
            Visitors: <span className="font-mono">{run.visitors}</span>
          </span>
          <span className="text-sm">
            Conversions: <span className="font-mono">{run.conversions}</span>
          </span>
          <span className="text-xs text-zinc-500">
            Recorded {new Date(run.recorded_at).toLocaleString()}
          </span>
        </>
      ) : (
        <span className="text-sm text-zinc-500">No data yet</span>
      )}
    </div>
  );
}
