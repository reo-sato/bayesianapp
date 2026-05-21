import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ExperimentForm } from "./experiment-form";

export default async function NewExperimentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <main className="flex flex-1 flex-col gap-6 p-6 max-w-2xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">New experiment</h1>
        <Link href="/experiments" className="text-sm underline">
          Back to list
        </Link>
      </div>
      <ExperimentForm />
    </main>
  );
}
