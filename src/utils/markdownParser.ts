export type MarkdownBlock =
  | { type: 'code'; lang: string; code: string }
  | { type: 'hr' }
  | { type: 'heading'; level: number; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'paragraph'; lines: string[] };

const HEADING_RE = /^(#{1,6})(?:\s+(.*)|\s*)$/;
const HR_RE = /^\s*([-*_])\1{2,}\s*$/;
const UL_RE = /^\s*[-*+]\s+(.*)$/;
const OL_RE = /^\s*\d+\.\s+(.*)$/;
const BLOCKQUOTE_RE = /^\s*>\s?(.*)$/;

function isBlockStart(line: string): boolean {
  const trimmed = line.trimStart();
  return (
    trimmed.startsWith('```') ||
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    BLOCKQUOTE_RE.test(line) ||
    UL_RE.test(line) ||
    OL_RE.test(line)
  );
}

/**
 * Parses Markdown into block AST nodes safely for incremental LLM streaming.
 * Guarantees forward cursor progress on every iteration even on partial tokens
 * like "#", "# ", ">", "-", or unclosed code fences.
 */
export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const startI = i;
    const line = lines[i];
    const trimmedStart = line.trimStart();

    if (trimmedStart.startsWith('```')) {
      const lang = trimmedStart.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trimStart().startsWith('```')) {
        i++;
      }
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
    } else if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
    } else if (HEADING_RE.test(line)) {
      const m = HEADING_RE.exec(line)!;
      blocks.push({
        type: 'heading',
        level: Math.min(4, m[1].length),
        text: (m[2] ?? '').trimEnd(),
      });
      i++;
    } else if (BLOCKQUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const m = BLOCKQUOTE_RE.exec(lines[i]);
        if (!m) break;
        quoteLines.push(m[1]);
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
    } else if (UL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = UL_RE.exec(lines[i]);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ type: 'ul', items });
    } else if (OL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = OL_RE.exec(lines[i]);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push({ type: 'ol', items });
    } else if (line.trim() === '') {
      i++;
    } else {
      const paraLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
        paraLines.push(lines[i]);
        i++;
      }
      if (paraLines.length === 0) {
        paraLines.push(line);
        i++;
      }
      blocks.push({ type: 'paragraph', lines: paraLines });
    }

    // Hard safety invariant against any unforeseen regex edge case
    if (i <= startI) {
      i = startI + 1;
    }
  }

  return blocks;
}
