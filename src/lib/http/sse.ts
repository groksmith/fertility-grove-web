/* Server-sent events read from a fetch body (EventSource can't POST). Events end at a blank line;
   `event:` names one (default "message") and each `data:` line adds to its JSON payload. Text may
   arrive split anywhere, so what isn't a whole event yet waits for the next chunk. */

export interface SseEvent {
  event: string;
  data: unknown;
}

export function createSseParser(onEvent: (e: SseEvent) => void) {
  let buffer = "";
  const flush = (block: string) => {
    let event = "message";
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith(":")) continue;
      const i = line.indexOf(":");
      const field = i === -1 ? line : line.slice(0, i);
      const value = i === -1 ? "" : line.slice(i + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (!data.length) return;
    const raw = data.join("\n");
    let parsed: unknown = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {
      /* a plain-text payload stays text */
    }
    onEvent({ event, data: parsed });
  };
  return {
    push(chunk: string) {
      buffer += chunk;
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const b of blocks) if (b.trim()) flush(b);
    },
    end() {
      if (buffer.trim()) flush(buffer);
      buffer = "";
    },
  };
}
