export type MarkdownPosition = {
  start: { offset?: number };
  end: { offset?: number };
};

export type MarkdownAlign = "left" | "right" | "center" | null;

export type MarkdownNode = {
  type: string;
  value?: string;
  children?: MarkdownNode[];
  position?: MarkdownPosition;
  depth?: number;
  ordered?: boolean | null;
  start?: number | null;
  checked?: boolean | null;
  url?: string;
  title?: string | null;
  alt?: string | null;
  lang?: string | null;
  align?: MarkdownAlign;
  label?: string;
  identifier?: string;
};

export type MarkdownDocument = {
  source: string;
  root: MarkdownNode;
};
