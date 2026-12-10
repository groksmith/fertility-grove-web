import { describe, expect, it } from "vitest";
import { createSseParser, type SseEvent } from "./sse";

const collect = () => {
  const seen: SseEvent[] = [];
  return { seen, parser: createSseParser((e) => seen.push(e)) };
};

describe("server-sent events", () => {
  it("reads several events from one chunk", () => {
    const { seen, parser } = collect();
    parser.push('event: delta\ndata: {"text":"IVF "}\n\nevent: delta\ndata: {"text":"is"}\n\n');
    expect(seen).toEqual([
      { event: "delta", data: { text: "IVF " } },
      { event: "delta", data: { text: "is" } },
    ]);
  });

  it("waits for an event split across chunks", () => {
    const { seen, parser } = collect();
    parser.push("event: do");
    parser.push('ne\ndata: {"chatId":');
    expect(seen).toEqual([]);
    parser.push('"c1"}\r\n\r\n');
    expect(seen).toEqual([{ event: "done", data: { chatId: "c1" } }]);
  });

  it("keeps the first space of the text, skips comments, and flushes a last unterminated event", () => {
    const { seen, parser } = collect();
    parser.push(': keep-alive\n\nevent: delta\ndata: {"text":" leading"}');
    parser.end();
    expect(seen).toEqual([{ event: "delta", data: { text: " leading" } }]);
  });
});
