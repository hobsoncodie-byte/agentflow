import Link from "next/link";
import { redirect } from "next/navigation";
import LocalTime from "@/components/local-time";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type NoteSummary = {
  id: string;
  title: string;
  person: string;
  preview: string;
  updated_at: string;
};

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  await requireUser();
  const supabase = await createClient();

  let request = supabase
    .from("notes")
    .select("id, title, person, preview, updated_at")
    .order("updated_at", { ascending: false });
  if (query) {
    // Escape LIKE wildcards so "50%" means a literal percent sign.
    request = request.ilike(
      "search_text",
      `%${query.replace(/[\\%_]/g, "\\$&")}%`
    );
  }

  const { data, error } = await request;
  if (error) throw new Error(error.message);
  const notes = data as NoteSummary[];

  async function createNote() {
    "use server";

    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("notes")
      .insert({ title: "" })
      .select("id")
      .single();

    if (error) throw new Error(error.message);
    redirect(`/dashboard/notes/${data.id}`);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Notes</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              Write down conversations so you can look back at them. No other
              Flownz user can see your notes.
            </p>
          </div>
          <form action={createNote}>
            <button
              type="submit"
              className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              New note
            </button>
          </form>
        </div>

        <form className="mt-6 flex gap-3">
          <input
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Search notes"
            placeholder="Search by word or person..."
            className="w-full rounded-2xl border bg-background px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground"
          />
          <button
            type="submit"
            className="rounded-xl border px-4 py-2.5 text-sm font-medium transition hover:bg-muted"
          >
            Search
          </button>
        </form>
      </section>

      {query && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="text-muted-foreground">Results for “{query}”</span>
          <Link href="/dashboard/notes" className="font-medium underline">
            Show all notes
          </Link>
        </div>
      )}

      {notes.length === 0 ? (
        <p className="rounded-3xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
          {query ? "No notes match that." : "No notes yet. Select New note to start."}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {notes.map((note) => (
            <Link
              key={note.id}
              href={`/dashboard/notes/${note.id}`}
              className="block min-w-0 rounded-3xl border bg-background p-5 shadow-sm transition hover:bg-muted"
            >
              <div className="break-words font-semibold">
                {note.title || "Untitled note"}
              </div>
              <div className="mt-1 break-words text-xs text-muted-foreground">
                {note.person && `${note.person} • `}
                <LocalTime value={note.updated_at} />
              </div>
              <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {note.preview}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
