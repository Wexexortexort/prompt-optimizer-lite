import { Fragment, useState, type ReactNode } from 'react';
import { parseMarkdownBlocks } from '../utils/markdownParser';
import { CheckIcon, CopyIcon } from './Icons';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded-md bg-black/[0.06] px-1.5 py-0.5 font-mono text-[0.84em] text-[#1D1D1F] dark:bg-white/[0.1] dark:text-[#F5F5F7]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#1D1D1F] dark:text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-black/[0.08] bg-black/[0.04] dark:border-white/[0.1] dark:bg-black/35">
      <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-1 text-[11px] text-[#6E6E73] dark:border-white/[0.08] dark:text-[#A1A1A6]">
        <span className="font-mono">{lang || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          {copied ? <CheckIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <CopyIcon className="h-3 w-3" />}
          <span>{copied ? '已复制' : '复制'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-2.5 font-mono text-[12px] leading-relaxed text-[#1D1D1F] dark:text-[#E5E5EA]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div
      style={{ fontSize: 'var(--editor-font-size)' }}
      className="space-y-1 leading-[1.62] text-[#1D1D1F] dark:text-[#E5E5EA]"
    >
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'code':
            return <CodeBlock key={idx} lang={block.lang} code={block.code} />;
          case 'hr':
            return <hr key={idx} className="my-2.5 border-black/[0.08] dark:border-white/[0.1]" />;
          case 'heading': {
            const cls =
              block.level === 1
                ? 'mt-2 mb-1 text-[1.15em] font-semibold tracking-tight text-[#1D1D1F] dark:text-white'
                : block.level === 2
                  ? 'mt-2 mb-1 text-[1.07em] font-semibold text-[#1D1D1F] dark:text-white'
                  : 'mt-1.5 mb-0.5 text-[1em] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]';
            return (
              <div key={idx} className={cls}>
                {block.text ? renderInline(block.text) : '\u00A0'}
              </div>
            );
          }
          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="my-1.5 border-l-2 border-[#0071E3]/60 pl-2.5 text-[0.94em] text-[#6E6E73] dark:border-[#0A84FF]/60 dark:text-[#A1A1A6]"
              >
                {block.lines.map((q, qi) => (
                  <p key={qi} className="leading-relaxed">
                    {renderInline(q)}
                  </p>
                ))}
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={idx} className="my-1 list-disc space-y-0.5 pl-4.5">
                {block.items.map((item, ii) => (
                  <li key={ii}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="my-1 list-decimal space-y-0.5 pl-4.5">
                {block.items.map((item, ii) => (
                  <li key={ii}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          case 'paragraph':
            return (
              <p key={idx} className="my-1 leading-[1.6]">
                {block.lines.map((pl, pi) => (
                  <Fragment key={pi}>
                    {pi > 0 && <br />}
                    {renderInline(pl)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
