"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function format(value: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-NZ", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

/** Shows a timestamp in the viewer's own time zone (UTC until hydrated). */
export default function LocalTime({ value }: { value: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => format(value),
    () => `${format(value, "UTC")} UTC`
  );

  return <time dateTime={value}>{text}</time>;
}
