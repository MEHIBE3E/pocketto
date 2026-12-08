import type { ReactNode } from "react";

function inline(text: string, keyPrefix: string): ReactNode[] {
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(https?:\/\/[^\s<]+)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = re.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded-sm bg-raised px-1 font-mono text-sm">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-medium">
          {token.slice(2, -2)}
        </strong>,
      );
    } else {
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noreferrer noopener" className="underline">
          {token}
        </a>,
      );
    }
    last = match.index + token.length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Prose({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    const value = paragraph.join("\n");
    blocks.push(
      <p key={blocks.length} className="whitespace-pre-wrap">
        {inline(value, `p${blocks.length}`)}
      </p>,
    );
    paragraph = [];
  }

  function flushList() {
    if (!list.length) return;
    const items = list;
    blocks.push(
      <ul key={blocks.length} className="flex list-disc flex-col gap-1 pl-5">
        {items.map((item, itemIndex) => (
          <li key={itemIndex}>{inline(item, `l${blocks.length}-${itemIndex}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  }

  for (const line of lines) {
    const item = /^[-*]\s+(.*)/.exec(line);
    const heading = /^(#{1,3})\s+(.*)/.exec(line);
    if (item) {
      flushParagraph();
      list.push(item[1] ?? "");
    } else if (heading) {
      flushParagraph();
      flushList();
      const Tag = heading[1]?.length === 1 ? "h2" : "h3";
      blocks.push(
        <Tag key={blocks.length} className="font-display text-xl">
          {inline(heading[2] ?? "", `h${blocks.length}`)}
        </Tag>,
      );
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return <div className="flex flex-col gap-3">{blocks}</div>;
}

export function Markdown({ text }: { text: string }) {
  const parts = text.split("```");
  return (
    <div className="flex flex-col gap-3">
      {parts.map((part, index) => {
        if (index % 2 === 1) {
          const breakAt = part.indexOf("\n");
          const body = (breakAt === -1 ? part : part.slice(breakAt + 1)).replace(/\n$/, "");
          return (
            <pre key={index} className="overflow-x-auto rounded-md bg-raised p-3 font-mono text-sm">
              <code>{body}</code>
            </pre>
          );
        }
        if (!part.trim()) return null;
        return <Prose key={index} text={part} />;
      })}
    </div>
  );
}
