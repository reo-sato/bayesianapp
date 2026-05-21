"use client";

import { useState, useTransition } from "react";
import {
  createExperiment,
  type CreateExperimentInput,
  type GuardrailInput,
} from "./actions";
import type { MetricDirection } from "@/lib/db/types";

type GuardrailDraft = {
  name: string;
  direction: MetricDirection;
  threshold_pct: string;
};

function emptyGuardrail(): GuardrailDraft {
  return { name: "", direction: "increase", threshold_pct: "" };
}

export function ExperimentForm() {
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [launchCondition, setLaunchCondition] = useState("");
  const [stopCondition, setStopCondition] = useState("");
  const [primaryName, setPrimaryName] = useState("");
  const [primaryDirection, setPrimaryDirection] =
    useState<MetricDirection>("increase");
  const [guardrails, setGuardrails] = useState<GuardrailDraft[]>([
    emptyGuardrail(),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function updateGuardrail(i: number, patch: Partial<GuardrailDraft>) {
    setGuardrails((prev) =>
      prev.map((g, idx) => (idx === i ? { ...g, ...patch } : g)),
    );
  }

  function addGuardrail() {
    setGuardrails((prev) => [...prev, emptyGuardrail()]);
  }

  function removeGuardrail(i: number) {
    setGuardrails((prev) => prev.filter((_, idx) => idx !== i));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsedGuardrails: GuardrailInput[] = [];
    for (const g of guardrails) {
      if (!g.name.trim() && !g.threshold_pct.trim()) continue;
      const n = Number(g.threshold_pct);
      parsedGuardrails.push({
        name: g.name,
        direction: g.direction,
        threshold_pct: n,
      });
    }

    const input: CreateExperimentInput = {
      name,
      hypothesis,
      launch_condition: launchCondition,
      stop_condition: stopCondition,
      primary_metric: { name: primaryName, direction: primaryDirection },
      guardrails: parsedGuardrails,
    };

    startTransition(async () => {
      const result = await createExperiment(input);
      if (result && !result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <Field label="Experiment name">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
        />
      </Field>

      <Field label="Hypothesis (optional)">
        <textarea
          rows={2}
          value={hypothesis}
          onChange={(e) => setHypothesis(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
        />
      </Field>

      <Fieldset legend="Primary metric">
        <Field label="Name">
          <input
            required
            value={primaryName}
            onChange={(e) => setPrimaryName(e.target.value)}
            className="border rounded px-3 py-2 text-sm"
            placeholder="e.g. Purchase CVR"
          />
        </Field>
        <Field label="Better direction">
          <select
            value={primaryDirection}
            onChange={(e) =>
              setPrimaryDirection(e.target.value as MetricDirection)
            }
            className="border rounded px-3 py-2 text-sm"
          >
            <option value="increase">Higher is better</option>
            <option value="decrease">Lower is better</option>
          </select>
        </Field>
      </Fieldset>

      <Fieldset legend="Guardrail metrics">
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Threshold is the maximum percent deterioration you will tolerate
          (e.g. <code>2</code> means allow up to 2% degradation).
        </p>
        {guardrails.map((g, i) => (
          <div
            key={i}
            className="border rounded p-3 flex flex-col gap-3 bg-zinc-50 dark:bg-zinc-900"
          >
            <Field label={`Guardrail ${i + 1} name`}>
              <input
                value={g.name}
                onChange={(e) => updateGuardrail(i, { name: e.target.value })}
                className="border rounded px-3 py-2 text-sm"
                placeholder="e.g. Refund rate"
              />
            </Field>
            <Field label="Better direction">
              <select
                value={g.direction}
                onChange={(e) =>
                  updateGuardrail(i, {
                    direction: e.target.value as MetricDirection,
                  })
                }
                className="border rounded px-3 py-2 text-sm"
              >
                <option value="increase">Higher is better</option>
                <option value="decrease">Lower is better</option>
              </select>
            </Field>
            <Field label="Max deterioration (%)">
              <input
                type="number"
                step="0.1"
                value={g.threshold_pct}
                onChange={(e) =>
                  updateGuardrail(i, { threshold_pct: e.target.value })
                }
                className="border rounded px-3 py-2 text-sm"
                placeholder="2"
              />
            </Field>
            {guardrails.length > 1 && (
              <button
                type="button"
                onClick={() => removeGuardrail(i)}
                className="self-start text-xs text-red-600 underline"
              >
                Remove guardrail
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addGuardrail}
          className="self-start text-sm border rounded px-3 py-1"
        >
          + Add guardrail
        </button>
      </Fieldset>

      <Field label="Launch condition">
        <textarea
          required
          rows={2}
          value={launchCondition}
          onChange={(e) => setLaunchCondition(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
          placeholder="e.g. P(B > A) >= 95% and no guardrail breach"
        />
      </Field>

      <Field label="Stop condition">
        <textarea
          required
          rows={2}
          value={stopCondition}
          onChange={(e) => setStopCondition(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
          placeholder="e.g. 7 days elapsed or 5000 samples per arm"
        />
      </Field>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="bg-black text-white rounded px-4 py-2 text-sm disabled:opacity-50 self-start"
      >
        {pending ? "Creating..." : "Create experiment"}
      </button>
    </form>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function Fieldset({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-3 border rounded p-4">
      <legend className="text-sm font-semibold px-1">{legend}</legend>
      {children}
    </fieldset>
  );
}
