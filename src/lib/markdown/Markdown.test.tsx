import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Markdown } from "./Markdown";
import { parseMarkdown } from "./parse";
import { renderedText } from "./text";

const source = `# Reading

Some **strong**, *em*, ~~gone~~, \`code == literal ==\`, and ==marked==.

- one
- [x] done

> quote

\`\`\`ts
const x = 1;
\`\`\`

| A | B |
| - | - |
| 1 | 2 |

[external](https://example.com) [inside](notes/next.md) [bad](javascript:alert(1))

![alt text](image.png)

<script>alert(1)</script>`;

function renderFixture(onOpenLink?: (href: string) => void) {
  return render(
    <Markdown document={parseMarkdown(source)} onOpenLink={onOpenLink} />,
  );
}

describe("Markdown", () => {
  it("renders GFM structures", () => {
    const { container } = renderFixture();

    expect(container.querySelector("h1")?.textContent).toBe("Reading");
    expect(container.querySelector("strong")?.textContent).toBe("strong");
    expect(container.querySelector("em")?.textContent).toBe("em");
    expect(container.querySelector("del")?.textContent).toBe("gone");
    expect(
      Array.from(container.querySelectorAll("li")).some(
        (item) => item.textContent === "one",
      ),
    ).toBe(true);
    expect(container.querySelector("input[type='checkbox']")).toBeChecked();
    expect(container.querySelector("blockquote")?.textContent).toContain(
      "quote",
    );
    expect(container.querySelector("pre")?.textContent).toContain(
      "const x = 1;",
    );
    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelector("th")?.textContent).toBe("A");
    expect(container.querySelector("td")?.textContent).toBe("1");
  });

  it("annotates text runs with exact source offsets", () => {
    const { container } = renderFixture();
    const runs = container.querySelectorAll(
      "span[data-src-start]:not([role='img'])",
    );

    expect(runs.length).toBeGreaterThan(5);
    for (const run of runs) {
      const start = Number(run.getAttribute("data-src-start"));
      const end = Number(run.getAttribute("data-src-end"));
      expect(source.slice(start, end)).toBe(run.textContent);
    }
  });

  it("annotates escaped and entity text with the whole source run", () => {
    const escaped = "A \\*literal\\* &amp; more.";
    const { container } = render(
      <Markdown document={parseMarkdown(escaped)} />,
    );
    const run = container.querySelector("span[data-src-start]");
    if (!run) throw new Error("run missing");

    const start = Number(run.getAttribute("data-src-start"));
    const end = Number(run.getAttribute("data-src-end"));
    const raw = escaped.slice(start, end);

    expect(raw).toBe(escaped);
    expect(run.textContent).toBe("A *literal* & more.");
    expect(renderedText(parseMarkdown(raw).root)).toBe(run.textContent);
  });

  it("renders highlights and skips inline code", () => {
    const { container } = renderFixture();
    const mark = container.querySelector("mark");
    const inlineCode = container.querySelector(".md-inline-code");

    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe("marked");
    expect(
      source.slice(
        Number(mark?.getAttribute("data-hl-content-start")),
        Number(mark?.getAttribute("data-hl-content-end")),
      ),
    ).toBe("marked");
    expect(source.slice(
      Number(mark?.getAttribute("data-src-start")),
      Number(mark?.getAttribute("data-src-end")),
    )).toBe("==marked==");
    expect(inlineCode?.textContent).toContain("== literal ==");
    expect(inlineCode?.querySelector("mark")).toBeNull();
  });

  it("renders a highlight containing bold inline formatting", () => {
    const sourceWithBold = "A ==critical **method** here== end.";
    const { container } = render(
      <Markdown document={parseMarkdown(sourceWithBold)} />,
    );
    const mark = container.querySelector("mark");

    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe("critical method here");
    expect(mark?.querySelector("strong")?.textContent).toBe("method");
    expect(container.textContent).not.toContain("==");
  });

  it("drops raw HTML and renders an image placeholder", () => {
    const { container } = renderFixture();

    expect(container.querySelector("script")).toBeNull();
    expect(screen.queryByText(/alert\(1\)/)).not.toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "alt text" })).toBeInTheDocument();
  });

  it("routes external, internal, and unsafe links", () => {
    const onOpenLink = vi.fn();
    renderFixture(onOpenLink);

    const external = screen.getByRole("link", { name: "external" });
    expect(external).toHaveAttribute("href", "https://example.com");
    expect(external).toHaveAttribute("target", "_blank");
    expect(external).toHaveAttribute("rel", "noopener noreferrer");

    const internal = screen.getByRole("link", { name: "inside" });
    fireEvent.click(internal);
    expect(onOpenLink).toHaveBeenCalledWith("notes/next.md");

    expect(screen.getByText("bad").tagName).toBe("SPAN");
    expect(screen.queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
  });
});
