import type { ReactNode } from "react";
import { splitHighlights } from "./highlight";
import type { MarkdownDocument, MarkdownNode } from "./types";
import "./markdown.css";

type RenderContext = {
  onOpenLink?: (href: string) => void;
};

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

function startOffset(node: MarkdownNode): number {
  return node.position?.start.offset ?? 0;
}

function endOffset(node: MarkdownNode): number {
  return node.position?.end.offset ?? startOffset(node);
}

function classifyLink(url: string): "external" | "internal" | "fragment" | "unsafe" {
  const value = url.trim();
  if (value === "") return "unsafe";
  if (value.startsWith("#")) return "fragment";
  if (value.startsWith("//")) return "external";
  if (/^https?:\/\//i.test(value)) return "external";
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return "unsafe";
  return "internal";
}

function TextRun({ node }: { node: MarkdownNode }) {
  const value = node.value ?? "";
  const base = startOffset(node);
  const segments = splitHighlights(value, base);

  return (
    <>
      {segments.map((segment) =>
        segment.kind === "highlight" ? (
          <mark
            key={`hl-${segment.markerStart}`}
            data-src-start={segment.start}
            data-src-end={segment.end}
            data-hl-start={segment.markerStart}
            data-hl-end={segment.markerEnd}
            data-hl-content-start={segment.contentStart}
            data-hl-content-end={segment.contentEnd}
          >
            {segment.value}
          </mark>
        ) : (
          <span
            key={`text-${segment.start}`}
            data-src-start={segment.start}
            data-src-end={segment.end}
          >
            {segment.value}
          </span>
        ),
      )}
    </>
  );
}

function LinkNode({
  node,
  context,
  children,
}: {
  node: MarkdownNode;
  context: RenderContext;
  children: ReactNode;
}) {
  const href = node.url ?? "";
  const kind = classifyLink(href);

  if (kind === "unsafe") {
    return (
      <span className="md-link md-link--inert" title={node.title ?? undefined}>
        {children}
      </span>
    );
  }

  const internal = kind === "internal" && context.onOpenLink;

  return (
    <a
      href={kind === "external" ? href.trim() : href}
      target={kind === "external" ? "_blank" : undefined}
      rel={kind === "external" ? "noopener noreferrer" : undefined}
      title={node.title ?? undefined}
      onClick={
        internal
          ? (event) => {
              event.preventDefault();
              context.onOpenLink?.(href);
            }
          : undefined
      }
    >
      {children}
    </a>
  );
}

function ImagePlaceholder({ node }: { node: MarkdownNode }) {
  const alt = node.alt?.trim() || "Image";

  return (
    <span
      className="md-image"
      role="img"
      aria-label={alt}
      data-src-start={startOffset(node)}
      data-src-end={endOffset(node)}
    >
      <span className="md-image__label">{alt}</span>
    </span>
  );
}

function renderChildren(
  node: MarkdownNode,
  context: RenderContext,
): ReactNode[] {
  return (node.children ?? []).map((child, index) =>
    renderNode(child, `${node.type}-${index}`, context),
  );
}

function renderTable(node: MarkdownNode, key: string, context: RenderContext) {
  const rows = node.children ?? [];
  const [head, ...body] = rows;
  const renderRow = (row: MarkdownNode, rowKey: string, header: boolean) => (
    <tr key={rowKey}>
      {(row.children ?? []).map((cell, index) => {
        const Cell = header ? "th" : "td";
        return (
          <Cell
            key={`${rowKey}-${index}`}
            style={cell.align ? { textAlign: cell.align } : undefined}
          >
            {renderChildren(cell, context)}
          </Cell>
        );
      })}
    </tr>
  );

  return (
    <div className="md-table-scroll" key={key}>
      <table>
        {head ? <thead>{renderRow(head, "head", true)}</thead> : null}
        <tbody>
          {body.map((row, index) => renderRow(row, `row-${index}`, false))}
        </tbody>
      </table>
    </div>
  );
}

function renderNode(
  node: MarkdownNode,
  key: string,
  context: RenderContext,
): ReactNode {
  switch (node.type) {
    case "text":
      return <TextRun key={key} node={node} />;

    case "paragraph":
      return <p key={key}>{renderChildren(node, context)}</p>;

    case "heading": {
      const level = Math.min(6, Math.max(1, node.depth ?? 1));
      const Tag = `h${level}` as HeadingTag;
      return <Tag key={key}>{renderChildren(node, context)}</Tag>;
    }

    case "emphasis":
      return <em key={key}>{renderChildren(node, context)}</em>;

    case "strong":
      return <strong key={key}>{renderChildren(node, context)}</strong>;

    case "delete":
      return <del key={key}>{renderChildren(node, context)}</del>;

    case "inlineCode":
      return (
        <code className="md-inline-code" key={key}>
          {node.value ?? ""}
        </code>
      );

    case "highlight": {
      const start = startOffset(node);
      const end = endOffset(node);
      return (
        <mark
          key={key}
          data-src-start={start}
          data-src-end={end}
          data-hl-start={start}
          data-hl-end={end}
          data-hl-content-start={start + 2}
          data-hl-content-end={end - 2}
        >
          {renderChildren(node, context)}
        </mark>
      );
    }

    case "link": {
      const children = renderChildren(node, context);
      return (
        <LinkNode key={key} node={node} context={context}>
          {children}
        </LinkNode>
      );
    }

    case "linkReference":
      return <span key={key}>{renderChildren(node, context)}</span>;

    case "image":
    case "imageReference":
      return <ImagePlaceholder key={key} node={node} />;

    case "list": {
      const task = (node.children ?? []).some(
        (child) => typeof child.checked === "boolean",
      );
      const className = task ? "md-task-list" : undefined;
      return node.ordered ? (
        <ol key={key} className={className} start={node.start ?? undefined}>
          {renderChildren(node, context)}
        </ol>
      ) : (
        <ul key={key} className={className}>
          {renderChildren(node, context)}
        </ul>
      );
    }

    case "listItem": {
      const checked = typeof node.checked === "boolean" ? node.checked : null;
      return (
        <li key={key} className={checked === null ? undefined : "md-task-item"}>
          {checked === null ? null : (
            <input
              type="checkbox"
              checked={checked}
              readOnly
              disabled
              aria-label={checked ? "Completed task" : "Incomplete task"}
            />
          )}
          {renderChildren(node, context)}
        </li>
      );
    }

    case "blockquote":
      return <blockquote key={key}>{renderChildren(node, context)}</blockquote>;

    case "code":
      return (
        <pre key={key} className="md-code-block">
          <code className={node.lang ? `language-${node.lang}` : undefined}>
            {node.value ?? ""}
          </code>
        </pre>
      );

    case "thematicBreak":
      return <hr key={key} />;

    case "break":
      return <br key={key} />;

    case "root":
      return <>{renderChildren(node, context)}</>;

    case "table":
      return renderTable(node, key, context);

    case "tableRow":
      return <tr key={key}>{renderChildren(node, context)}</tr>;

    case "tableCell":
      return <td key={key}>{renderChildren(node, context)}</td>;

    case "html":
    case "definition":
    case "footnoteDefinition":
      return null;

    case "footnoteReference":
      return (
        <sup className="md-footnote" key={key}>
          [{node.label ?? node.value ?? "?"}]
        </sup>
      );

    default:
      if (node.children) {
        return <span key={key}>{renderChildren(node, context)}</span>;
      }
      if (typeof node.value === "string") {
        return <span key={key}>{node.value}</span>;
      }
      return null;
  }
}

export function Markdown({
  document,
  onOpenLink,
}: {
  document: MarkdownDocument;
  onOpenLink?: (href: string) => void;
}) {
  const context: RenderContext = { onOpenLink };

  return (
    <div className="markdown">
      {renderNode(document.root, "root", context)}
    </div>
  );
}
