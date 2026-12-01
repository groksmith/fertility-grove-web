import type { ReactNode } from "react";

const NOTE = "Sample content, shown until the real content is published";

/** Marks prototype sample content shown while the backend has none (see lib/api/samples.ts). */
export function SampleTag({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center rounded-full bg-raised px-2.5 text-[12px] font-semibold text-ink-soft ring-1 ring-inset ring-line-strong ${className}`}
      title={NOTE}
    >
      Sample
    </span>
  );
}

/** An inline prototype value (a count, a date) standing in for a field the API doesn't send yet
    (lib/api/prototype-fill.ts): the prototype's text, with a dotted underline and the sample note
    instead of a pill that would crowd the line. A real value renders as is. */
export function SampleValue({ sample, children }: { sample: boolean; children: ReactNode }) {
  if (!sample) return <>{children}</>;
  return (
    <span
      className="cursor-help underline decoration-line-strong decoration-dotted underline-offset-[3px]"
      title={NOTE}
    >
      {children}
      <span className="sr-only"> (sample)</span>
    </span>
  );
}
