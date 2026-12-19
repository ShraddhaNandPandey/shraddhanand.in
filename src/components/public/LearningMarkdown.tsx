import { LearningCodeBlock } from "@/components/public/LearningCodeBlock";

/**
 * LearningMarkdown — lightweight, safe plain-language Markdown renderer
 * for daily learning explanations (headings, lists, blockquotes, fenced code
 * with 1-click Copy, safe inline links, bold/italic/inline code).
 */
export function headingAnchorId(index: number): string {
  return `sec-${index}`;
}

export function LearningMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let sectionIdx = 0;

  const renderInline = (text: string): React.ReactNode[] => {
    const tokens = text.split(
      /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g
    );
    return tokens.map((part, idx) => {
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={idx}
            className="border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[0.85em] [overflow-wrap:anywhere] text-foreground"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={idx} className="font-semibold text-foreground">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return (
          <em key={idx} className="italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        return (
          <a
            key={idx}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium [overflow-wrap:anywhere] text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-brand-600 hover:decoration-foreground dark:hover:text-brand-300"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith("```")) {
        codeLines.push(lines[i]!);
        i++;
      }
      i++; // skip closing fence
      elements.push(
        <LearningCodeBlock
          key={`code-${i}`}
          code={codeLines.join("\n")}
          language={lang || undefined}
        />
      );
      continue;
    }

    // Standalone Markdown image: ![Caption](/learning/diagram.png)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(((\/|https?:\/\/)[^)\s]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1] || "Architecture diagram";
      const src = imgMatch[2]!;
      elements.push(
        <figure key={`img-${i}`} className="my-6 border border-border bg-card">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="w-full object-cover"
          />
          {alt ? (
            <figcaption className="border-t border-border bg-bg-subtle px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              {alt}
            </figcaption>
          ) : null}
        </figure>
      );
      i++;
      continue;
    }

    // Headings (#, ##, ###, ####+)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const text = headingMatch[2]!;
      if (level <= 2) {
        const anchor = headingAnchorId(sectionIdx++);
        elements.push(
          <h2
            id={anchor}
            key={`h2-${i}`}
            className="mt-8 scroll-mt-24 font-heading text-lg font-semibold uppercase tracking-[0.03em] text-foreground"
          >
            {renderInline(text)}
          </h2>
        );
      } else if (level === 3) {
        elements.push(
          <h3
            key={`h3-${i}`}
            className="mt-6 font-heading text-base font-semibold uppercase tracking-[0.03em] text-foreground"
          >
            {renderInline(text)}
          </h3>
        );
      } else {
        elements.push(
          <h4
            key={`h4-${i}`}
            className="mt-5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-foreground"
          >
            {renderInline(text)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("> ")) {
        quoteLines.push(lines[i]!.trim().slice(2));
        i++;
      }
      elements.push(
        <blockquote
          key={`q-${i}`}
          className="my-4 border-l-2 border-foreground bg-bg-subtle/60 px-4 py-3 text-sm leading-relaxed text-ink-muted"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i]!.trim().startsWith("- ") || lines[i]!.trim().startsWith("* "))
      ) {
        items.push(lines[i]!.trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-3 flex flex-col gap-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-base leading-relaxed text-ink-muted">
              <span
                aria-hidden="true"
                className="mt-2.5 size-1.5 shrink-0 bg-foreground/60"
              />
              <span className="min-w-0 flex-1 break-words">{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-3 flex flex-col gap-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-base leading-relaxed text-ink-muted">
              <span className="mt-0.5 shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                {String(idx + 1).padStart(2, "0")}.
              </span>
              <span className="min-w-0 flex-1 break-words">{renderInline(item)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      !/^#{1,6}\s+/.test(lines[i]!.trim()) &&
      !lines[i]!.trim().startsWith("```") &&
      !lines[i]!.trim().startsWith("> ") &&
      !lines[i]!.trim().startsWith("- ") &&
      !lines[i]!.trim().startsWith("* ") &&
      !/^\d+\.\s+/.test(lines[i]!.trim())
    ) {
      paraLines.push(lines[i]!.trim());
      i++;
    }
    if (paraLines.length === 0) {
      // Defensive guarantee against infinite loops on edge-case tokens
      paraLines.push(trimmed);
      i++;
    }
    elements.push(
      <p key={`p-${i}`} className="my-3 text-base leading-relaxed text-ink-muted">
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="max-w-none break-words">{elements}</div>;
}
