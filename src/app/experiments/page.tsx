import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Experiment } from "@/lib/db/types";

export default async function ExperimentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("experiments")
    .select("id, owner_id, name, hypothesis, status, launch_condition, stop_condition, created_at, updated_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const experiments = (data ?? []) as Experiment[];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Experiments</h1>
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-sm underline">
            Dashboard
          </Link>
          <Link
            href="/experiments/new"
            className="bg-black text-white rounded px-3 py-2 text-sm"
          >
            New experiment
          </Link>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error.message}</p>}

      {experiments.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          No experiments yet. Create your first one to lock in launch and
          guardrail conditions before you start collecting results.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {experiments.map((e) => (
            <li key={e.id} className="border rounded">
              <Link
                href={`/experiments/${e.id}`}
                className="flex flex-col gap-1 p-4 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{e.name}</span>
                  <span className="text-xs uppercase tracking-wide text-zinc-500">
                    {e.status}
                  </span>
                </div>
                <span className="text-xs text-zinc-500">
                  Created {new Date(e.created_at).toLocaleString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
