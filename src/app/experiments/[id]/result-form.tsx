"use client";

import { useState, useTransition } from "react";
import { recordRun } from "./actions";
import type { Arm } from "@/lib/db/types";

export function ResultForm({ experimentId }: { experimentId: string }) {
  const [arm, setArm] = useState<Arm>("A");
  const [visitors, setVisitors] = useState("");
  const [conversions, setConversions] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const v = Number(visitors);
    const c = Number(conversions);

    startTransition(async () => {
      const result = await recordRun({
        experimentId,
        arm,
        visitors: v,
        conversions: c,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setVisitors("");
      setConversions("");
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 border rounded p-4">
      <h2 className="text-lg font-semibold">Record result</h2>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Arm</span>
        <select
          value={arm}
          onChange={(e) => setArm(e.target.value as Arm)}
          className="border rounded px-3 py-2 text-sm"
        >
          <option value="A">A</option>
          <option value="B">B</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Visitors</span>
        <input
          required
          type="number"
          min={0}
          step={1}
          value={visitors}
          onChange={(e) => setVisitors(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Conversions</span>
        <input
          required
          type="number"
          min={0}
          step={1}
          value={conversions}
          onChange={(e) => setConversions(e.target.value)}
          className="border rounded px-3 py-2 text-sm"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="bg-black text-white rounded px-4 py-2 text-sm disabled:opacity-50 self-start"
      >
        {pending ? "Saving..." : "Save result"}
      </button>
    </form>
  );
}
