import type { BlogBlock } from "@/lib/content/types";

/**
 * Markdown → BlogBlock converter used by the Blog CMS. The markdown source
 * (contentMd) is the editor's source of truth; blocksJson is the rendered
 * structure consumed by the public article template. Supported syntax:
 * ## / ### headings, paragraphs, - lists, ``` fenced code, *emphasis* and
 * [text](href) links are passed through as raw text for the renderers.
 */

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 80) || "section"
  );
}

export function markdownToBlocks(md: string): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = [];
  let list: string[] = [];
  let code: { language: string; code: string[] } | null = null;
  const usedIds = new Set<string>();

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: "paragraph", text: paragraph.join(" ").trim() });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ kind: "list", items: [...list] });
      list = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (code !== null) {
      if (line.trim().startsWith("```")) {
        blocks.push({ kind: "code", language: code.language || "text", code: code.code.join("\n") });
        code = null;
      } else {
        code.code.push(rawLine);
      }
      continue;
    }
    if (line.trim().startsWith("```")) {
      flushParagraph();
      flushList();
      code = { language: line.trim().slice(3).trim(), code: [] };
      continue;
    }

    const heading = /^(#{2,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const text = heading[2]!.trim();
      let id = slugifyHeading(text);
      let n = 2;
      while (usedIds.has(id)) id = `${slugifyHeading(text)}-${n++}`;
      usedIds.add(id);
      blocks.push({ kind: heading[1] === "##" ? "h2" : "h3", text, id });
      continue;
    }

    const bullet = /^[-*]\s+(.*)$/.exec(line.trim());
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]!.trim());
      continue;
    }

    if (line.trim() === "") {
      flushParagraph();
      flushList();
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  if (code !== null && code.code.length) {
    blocks.push({ kind: "code", language: code.language || "text", code: code.code.join("\n") });
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function readingMinutesFromBlocks(blocks: BlogBlock[]): number {
  const words = blocks.reduce((count, block) => {
    if (block.kind === "paragraph") return count + block.text.split(/\s+/).length;
    if (block.kind === "list") return count + block.items.join(" ").split(/\s+/).length;
    if (block.kind === "code") return count + block.code.split(/\s+/).length;
    return count + block.text.split(/\s+/).length;
  }, 0);
  return Math.max(1, Math.ceil(words / 200));
}

/** Strips inline raw HTML tags and unsafe URI schemes from markdown text. */
export function sanitizeMarkdown(md: string): string {
  return md
    .replace(/<\s*\/?\s*(script|iframe|object|embed|form|style|svg|math|base|meta|link)[^>]*>/gi, "")
    .replace(/<[^>]*\bon[a-z]+\s*=[^>]*>/gi, "")
    .replace(/\bjavascript:/gi, "");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90)
    .replace(/^-+|-+$/g, "");
}
