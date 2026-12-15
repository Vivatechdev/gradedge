import React from "react";
import Link from "next/link";

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      const href = match[3].trim();
      const safeHref =
        href.startsWith("/") || href.startsWith("https://") || href.startsWith("http://")
          ? href
          : "#";
      const isExternal = safeHref.startsWith("http");
      nodes.push(
        isExternal ? (
          <a
            key={key++}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-navy underline decoration-gold/60 underline-offset-4 hover:text-gold transition-colors"
          >
            {match[2]}
          </a>
        ) : (
          <Link
            key={key++}
            href={safeHref}
            className="text-navy underline decoration-gold/60 underline-offset-4 hover:text-gold transition-colors"
          >
            {match[2]}
          </Link>
        )
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={key++} className="font-semibold text-tone-heading">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <em key={key++} className="italic">
          {match[5]}
        </em>
      );
    } else if (match[6]) {
      nodes.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 bg-paper border border-tone-rule rounded-[2px] font-mono text-[0.85em] text-navy"
        >
          {match[6]}
        </code>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

export function MarkdownRenderer({ content }: { content: string }) {
  const normalized = content.replace(/\r\n/g, "\n").trim();
  if (!normalized) return null;

  const blocks = normalized.split(/\n{2,}/);

  return (
    <div className="space-y-6 text-tone-body leading-relaxed">
      {blocks.map((rawBlock, idx) => {
        const block = rawBlock.trim();
        if (!block) return null;

        // Code block
        if (block.startsWith("```")) {
          const lines = block.split("\n");
          const codeBody = lines.slice(1, lines[lines.length - 1] === "```" ? -1 : undefined).join("\n");
          return (
            <pre
              key={idx}
              className="p-4 bg-navy-deep text-cream rounded-[2px] overflow-x-auto font-mono text-xs leading-relaxed border border-navy"
            >
              <code>{codeBody}</code>
            </pre>
          );
        }

        // Horizontal rule
        if (/^[-*_]{3,}$/.test(block)) {
          return <hr key={idx} className="border-tone-rule my-8" />;
        }

        // Headings
        if (block.startsWith("### ")) {
          return (
            <h3 key={idx} className="font-serif text-xl font-semibold text-tone-heading pt-3">
              {renderInline(block.slice(4))}
            </h3>
          );
        }
        if (block.startsWith("## ")) {
          return (
            <h2 key={idx} className="font-serif text-2xl font-semibold text-tone-heading pt-4 border-b border-tone-rule/60 pb-2">
              {renderInline(block.slice(3))}
            </h2>
          );
        }
        if (block.startsWith("# ")) {
          return (
            <h2 key={idx} className="font-serif text-2xl sm:text-3xl font-semibold text-tone-heading pt-4">
              {renderInline(block.slice(2))}
            </h2>
          );
        }

        // Blockquote
        if (block.startsWith("> ")) {
          const quoteText = block
            .split("\n")
            .map((l) => l.replace(/^>\s?/, ""))
            .join(" ");
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-gold pl-5 py-1 italic font-serif text-lg text-navy bg-paper/60 pr-4 rounded-r-[2px]"
            >
              {renderInline(quoteText)}
            </blockquote>
          );
        }

        // Unordered list
        const lines = block.split("\n");
        if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={idx} className="list-disc pl-6 space-y-2 text-base">
              {lines.map((l, i) => (
                <li key={i} className="leading-relaxed">
                  {renderInline(l.trim().replace(/^[-*]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        // Ordered list
        if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return (
            <ol key={idx} className="list-decimal pl-6 space-y-2 text-base">
              {lines.map((l, i) => (
                <li key={i} className="leading-relaxed">
                  {renderInline(l.trim().replace(/^\d+\.\s+/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        // Default paragraph
        return (
          <p key={idx} className="type-body text-tone-body leading-relaxed">
            {renderInline(block.replace(/\n/g, " "))}
          </p>
        );
      })}
    </div>
  );
}

