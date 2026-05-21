import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6 max-w-2xl mx-auto w-full">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-sm text-zinc-700 dark:text-zinc-300">
        Signed in as <span className="font-mono">{user.email}</span>
      </p>
      <form action="/auth/signout" method="post">
        <button
          type="submit"
          className="bg-black text-white rounded px-4 py-2 text-sm"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
