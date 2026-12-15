import type { ReactNode } from "react";

/** Strips inline Markdown the notes commonly use (**bold**, `code`, [text](url)) to plain text. */
function inline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

/**
 * Release notes written on GitHub, shown with headings, bullet lists and paragraphs.
 * A small subset of Markdown on purpose: everything is rendered as text, never as HTML.
 */
export function ReleaseNotes({ markdown }: { markdown: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    if (bullets.length) {
      const items = bullets;
      blocks.push(
        <ul key={blocks.length} className="m-0 flex list-disc flex-col gap-1 pl-6 marker:text-terracota">
          {items.map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
    if (paragraph.length) {
      blocks.push(
        <p key={blocks.length} className="m-0">
          {inline(paragraph.join(" "))}
        </p>,
      );
      paragraph = [];
    }
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      blocks.push(
        <h3 key={blocks.length} className="m-0 mt-1 font-sans text-base font-semibold text-argila">
          {inline(heading[1])}
        </h3>,
      );
    } else if (bullet) {
      if (paragraph.length) flush();
      bullets.push(bullet[1]);
    } else {
      if (bullets.length) flush();
      paragraph.push(line);
    }
  }
  flush();

  return <div className="flex flex-col gap-3 text-argila-media">{blocks}</div>;
}
