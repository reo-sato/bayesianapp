import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Experiment, Metric, Run } from "@/lib/db/types";
import { computeBayesianAbMetrics, type AbMetrics } from "@/lib/stats/beta";
import { ResultForm } from "./result-form";

type ConditionStatus = "met" | "not_met" | "insufficient";

function fmtPct(x: number): string {
  return `${(x * 100).toFixed(2)}%`;
}

function fmtCi(ci: [number, number]): string {
  return `${fmtPct(ci[0])} – ${fmtPct(ci[1])}`;
}

function evaluateLaunch(
  armA: Run | null,
  armB: Run | null,
  metrics: AbMetrics | null,
): ConditionStatus {
  if (!armA || !armB || !metrics) return "insufficient";
  return metrics.probabilityBBeatsA >= 0.95 ? "met" : "not_met";
}

function evaluateStop(armA: Run | null, armB: Run | null): ConditionStatus {
  if (!armA || !armB) return "insufficient";
  return armA.visitors >= 100 && armB.visitors >= 100 ? "met" : "not_met";
}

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

  const abMetrics: AbMetrics | null =
    primary && armA && armB
      ? computeBayesianAbMetrics({
          visitorsA: armA.visitors,
          conversionsA: armA.conversions,
          visitorsB: armB.visitors,
          conversionsB: armB.conversions,
        })
      : null;

  const launchStatus = evaluateLaunch(armA, armB, abMetrics);
  const stopStatus = evaluateStop(armA, armB);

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

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Decision view</h2>

        {!primary ? (
          <p className="text-sm text-zinc-500">Primary metric not configured.</p>
        ) : (
          <div className="border rounded p-4 flex flex-col gap-2">
            <span className="text-xs uppercase tracking-wide text-zinc-500">
              Primary metric — {primary.name}
            </span>
            {abMetrics ? (
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                <StatRow label="A posterior mean" value={fmtPct(abMetrics.posteriorMeanA)} />
                <StatRow label="B posterior mean" value={fmtPct(abMetrics.posteriorMeanB)} />
                <StatRow label="A 95% CI" value={fmtCi(abMetrics.credibleIntervalA)} />
                <StatRow label="B 95% CI" value={fmtCi(abMetrics.credibleIntervalB)} />
                <StatRow
                  label="P(B beats A)"
                  value={fmtPct(abMetrics.probabilityBBeatsA)}
                />
                <StatRow
                  label="Expected loss if choosing B"
                  value={fmtPct(abMetrics.expectedLossChoosingB)}
                />
              </div>
            ) : (
              <p className="text-sm text-zinc-500">
                Not available — need latest results for both arms.
              </p>
            )}
          </div>
        )}

        <ConditionRow
          label="Launch condition"
          text={exp.launch_condition}
          status={launchStatus}
          rule="MVP rule: P(B beats A) ≥ 95%"
        />
        <ConditionRow
          label="Stop condition"
          text={exp.stop_condition}
          status={stopStatus}
          rule="MVP rule: each arm has ≥ 100 visitors"
        />
      </section>

      <ResultForm experimentId={exp.id} />
    </main>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span className="text-zinc-500">{label}</span>
      <span className="font-mono">{value}</span>
    </>
  );
}

function StatusBadge({ status }: { status: ConditionStatus }) {
  const map: Record<ConditionStatus, { label: string; cls: string }> = {
    met: {
      label: "Met",
      cls: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    },
    not_met: {
      label: "Not met",
      cls: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    },
    insufficient: {
      label: "Insufficient data",
      cls: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    },
  };
  const { label, cls } = map[status];
  return (
    <span className={`text-xs px-2 py-1 rounded ${cls}`}>{label}</span>
  );
}

function ConditionRow({
  label,
  text,
  status,
  rule,
}: {
  label: string;
  text: string;
  status: ConditionStatus;
  rule: string;
}) {
  return (
    <div className="border rounded p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs uppercase tracking-wide text-zinc-500">
          {label}
        </span>
        <StatusBadge status={status} />
      </div>
      <p className="text-sm whitespace-pre-wrap">{text}</p>
      <p className="text-xs text-zinc-500">{rule}</p>
    </div>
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
