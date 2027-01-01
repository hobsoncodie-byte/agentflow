"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type NoteFields = { title: string; person: string; body: string };

type NoteEditorProps = {
  initial: NoteFields;
  /** Returns whether the note was saved. */
  save: (fields: NoteFields) => Promise<boolean>;
  remove: () => Promise<void>;
};

const AUTOSAVE_MS = 800;

const statusText = {
  saved: "Saved",
  saving: "Saving...",
  error: "Not saved",
};

export default function NoteEditor({ initial, save, remove }: NoteEditorProps) {
  const [fields, setFields] = useState(initial);
  const [status, setStatus] = useState<keyof typeof statusText>("saved");
  const latest = useRef(initial);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    const sending = latest.current;
    setStatus("saving");

    let ok = false;
    try {
      ok = await save(sending);
    } catch {
      // Offline or server error: stays dirty, shown as "Not saved".
    }

    // Typing continued during the save, so a newer save is already scheduled.
    if (latest.current !== sending) return;
    dirty.current = !ok;
    setStatus(ok ? "saved" : "error");
  }, [save]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      // Leaving for another page in the app: save straight away.
      void flushRef.current();
    };
  }, []);

  function change(next: Partial<NoteFields>) {
    latest.current = { ...latest.current, ...next };
    dirty.current = true;
    setFields(latest.current);
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), AUTOSAVE_MS);
  }

  function insertDateTime() {
    const { body } = latest.current;
    const at = bodyRef.current?.selectionStart ?? body.length;
    const now = new Intl.DateTimeFormat("en-NZ", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());
    const before = body.slice(0, at);
    const stamp = `${before && !before.endsWith("\n") ? "\n" : ""}[${now}]\n`;

    change({ body: before + stamp + body.slice(at) });
    requestAnimationFrame(() => {
      bodyRef.current?.focus();
      bodyRef.current?.setSelectionRange(at + stamp.length, at + stamp.length);
    });
  }

  return (
    <div className="rounded-3xl border bg-background p-6 shadow-sm">
      <input
        value={fields.title}
        onChange={(e) => change({ title: e.target.value })}
        aria-label="Title"
        placeholder="Title"
        maxLength={200}
        className="w-full bg-transparent text-2xl font-bold tracking-tight outline-none placeholder:text-muted-foreground"
      />
      <input
        value={fields.person}
        onChange={(e) => change({ person: e.target.value })}
        aria-label="Who the conversation was with"
        placeholder="Who was it with? (optional)"
        maxLength={200}
        className="mt-2 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
      <textarea
        ref={bodyRef}
        value={fields.body}
        onChange={(e) => change({ body: e.target.value })}
        aria-label="Note"
        placeholder="Write down what was said..."
        maxLength={100000}
        className="mt-4 min-h-[50vh] w-full resize-y border-t bg-transparent pt-4 text-base leading-7 outline-none placeholder:text-muted-foreground"
      />

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
        <button
          type="button"
          onClick={insertDateTime}
          className="rounded-xl border px-4 py-2 text-sm font-medium transition hover:bg-muted"
        >
          Add date and time
        </button>
        <span
          role="status"
          className={`text-sm ${status === "error" ? "text-red-600" : "text-muted-foreground"}`}
        >
          {statusText[status]}
        </span>
        {status === "error" && (
          <button
            type="button"
            onClick={() => void flush()}
            className="text-sm font-medium underline"
          >
            Try again
          </button>
        )}
        <form
          action={remove}
          onSubmit={(e) => {
            if (!confirm("Delete this note? This can't be undone.")) {
              e.preventDefault();
              return;
            }
            clearTimeout(timer.current);
            dirty.current = false;
          }}
          className="ml-auto"
        >
          <button
            type="submit"
            className="rounded-xl border px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            Delete
          </button>
        </form>
      </div>
    </div>
  );
}
