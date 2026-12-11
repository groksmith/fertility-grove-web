/* A small Markdown renderer for article bodies (PRD §16: "headings, lists, bold, italic and
   links"). It builds React elements, never HTML strings, so nothing in the text can inject markup.
   Links open only for http(s) addresses; anything else stays as plain words. Images, HTML and
   code blocks aren't part of the subset: their text shows as written. */

import type { ReactNode } from "react";

export type Block =
  | { kind: "heading"; level: 3 | 4; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

/** Splits a section's Markdown into blocks: headings, paragraphs and one-level lists. */
export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flushPara = () => {
    if (para.length) blocks.push({ kind: "paragraph", text: para.join(" ") });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push({ kind: "list", ...list });
    list = null;
  };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (!line) {
      flushPara();
      flushList();
    } else if (heading) {
      flushPara();
      flushList();
      // Sections are the article's h2; headings inside one sit below it.
      blocks.push({
        kind: "heading",
        level: (heading[1]?.length ?? 3) <= 3 ? 3 : 4,
        text: heading[2] ?? "",
      });
    } else if (bullet || numbered) {
      flushPara();
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)?.[1] ?? "");
    } else if (list && /^\s{2,}/.test(raw)) {
      // An indented line continues the list item above it.
      const last = list.items.length - 1;
      list.items[last] = `${list.items[last] ?? ""} ${line}`;
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

/** Only web addresses become links. */
export function safeHref(url: string): string | undefined {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}

// [text](url), **bold** / __bold__, *italic* / _italic_ (word-bounded), `code`.
const INLINE =
  /\[([^\]]+)]\(([^)\s]+)\)|\*\*(.+?)\*\*|__(.+?)__|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])|`([^`]+)`/g;

/** Inline Markdown as React nodes: bold, italic, links and code (as plain text). */
export function renderInline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const k = `${key}-${n++}`;
    const [, linkText, url, bold1, bold2, em1, em2, code] = m;
    if (linkText !== undefined && url !== undefined) {
      const href = safeHref(url);
      out.push(
        href ? (
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="font-semibold text-accent underline underline-offset-2"
          >
            {renderInline(linkText, k)}
          </a>
        ) : (
          <span key={k}>{renderInline(linkText, k)}</span>
        ),
      );
    } else if (bold1 !== undefined || bold2 !== undefined) {
      out.push(
        <strong key={k} className="font-semibold">
          {renderInline(bold1 ?? bold2 ?? "", k)}
        </strong>,
      );
    } else if (em1 !== undefined || em2 !== undefined) {
      out.push(<em key={k}>{renderInline(em1 ?? em2 ?? "", k)}</em>);
    } else {
      out.push(code ?? "");
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** A section's Markdown, rendered in the article's type styles. */
export function Markdown({ source }: { source: string }) {
  return (
    <>
      {parseBlocks(source).map((b, i) => {
        const key = `b${i}`;
        if (b.kind === "heading") {
          const H = b.level === 3 ? "h3" : "h4";
          return (
            <H key={key} className="mt-5 text-[18px] font-semibold text-ink">
              {renderInline(b.text, key)}
            </H>
          );
        }
        if (b.kind === "list") {
          const L = b.ordered ? "ol" : "ul";
          return (
            <L
              key={key}
              className={`mt-3 space-y-1.5 pl-6 text-[16px] leading-relaxed text-ink ${b.ordered ? "list-decimal" : "list-disc"}`}
            >
              {b.items.map((item, j) => (
                <li key={`${key}-${j}`}>{renderInline(item, `${key}-${j}`)}</li>
              ))}
            </L>
          );
        }
        return (
          <p key={key} className="mt-3 text-[16px] leading-relaxed text-ink">
            {renderInline(b.text, key)}
          </p>
        );
      })}
    </>
  );
}
