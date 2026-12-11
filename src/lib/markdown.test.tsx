import fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown, parseBlocks, safeHref } from "./markdown";

const html = (source: string) => renderToStaticMarkup(<Markdown source={source} />);

describe("parseBlocks", () => {
  it("splits paragraphs, lists and sub-headings", () => {
    expect(
      parseBlocks("One line\ncontinues.\n\n- a\n- b\n\n1. first\n2. second\n\n### Sub"),
    ).toEqual([
      { kind: "paragraph", text: "One line continues." },
      { kind: "list", ordered: false, items: ["a", "b"] },
      { kind: "list", ordered: true, items: ["first", "second"] },
      { kind: "heading", level: 3, text: "Sub" },
    ]);
  });
});

describe("Markdown", () => {
  it("renders bold, italic and http(s) links", () => {
    const out = html("Try **rest**, *water* and [the guide](https://example.org/a).");
    expect(out).toContain('<strong class="font-semibold">rest</strong>');
    expect(out).toContain("<em>water</em>");
    expect(out).toContain('href="https://example.org/a"');
    expect(out).toContain('rel="noreferrer noopener"');
  });

  it("never links anything but a web address", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,x", "/relative", "mailto:a@b.c"])
      expect(html(`[click](${url})`)).not.toContain("href=");
    expect(safeHref("http://ok.test")).toBe("http://ok.test/");
  });

  it("leaves underscores inside words alone", () => {
    expect(html("snake_case_name stays")).toContain("snake_case_name stays");
  });

  it("never turns text into markup", () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const out = html(text);
        // Every tag in the output is one the renderer writes itself.
        for (const tag of out.match(/<\/?([a-z0-9]+)/gi) ?? [])
          expect([
            "<p",
            "</p",
            "<ul",
            "</ul",
            "<ol",
            "</ol",
            "<li",
            "</li",
            "<h3",
            "</h3",
            "<h4",
            "</h4",
            "<strong",
            "</strong",
            "<em",
            "</em",
            "<a",
            "</a",
            "<span",
            "</span",
          ]).toContain(tag.toLowerCase());
        expect(out).not.toMatch(/<script|onerror=|onclick=/i);
      }),
    );
  });
});
