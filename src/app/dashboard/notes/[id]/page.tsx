import Link from "next/link";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import LocalTime from "@/components/local-time";
import NoteEditor, { type NoteFields } from "@/components/note-editor";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireUser();
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  // RLS hides other people's notes, so they look the same as missing ones.
  const { data: note, error } = await supabase
    .from("notes")
    .select("title, person, body, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!note) notFound();

  async function saveNote(fields: NoteFields) {
    "use server";

    await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("notes")
      .update({
        title: String(fields.title),
        person: String(fields.person),
        body: String(fields.body),
      })
      .eq("id", id)
      .select("id");

    if (error || data.length === 0) return false;
    revalidatePath("/dashboard/notes");
    return true;
  }

  async function deleteNote() {
    "use server";

    await requireUser();
    const supabase = await createClient();
    const { error } = await supabase.from("notes").delete().eq("id", id);
    if (error) throw new Error(error.message);

    revalidatePath("/dashboard/notes");
    redirect("/dashboard/notes");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <Link
          href="/dashboard/notes"
          className="font-medium transition hover:text-foreground"
        >
          ← All notes
        </Link>
        <span>
          Created <LocalTime value={note.created_at} />
        </span>
      </div>
      <NoteEditor
        key={id}
        initial={{ title: note.title, person: note.person, body: note.body }}
        save={saveNote}
        remove={deleteNote}
      />
    </div>
  );
}
