import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { parseMarkdownBlocks } from '../src/utils/markdownParser.ts';

const edgeCases = [
  '',
  '#',
  '# ',
  '## ',
  '### ',
  '###### ',
  '####### ',
  '>',
  '> ',
  '-',
  '- ',
  '* ',
  '1.',
  '1. ',
  '```',
  '```ts',
  '```ts\nconst x = 1;',
  '---',
  '---\n# \n> \n- \n1. ',
];

for (const sample of edgeCases) {
  const t0 = performance.now();
  const blocks = parseMarkdownBlocks(sample);
  const dt = performance.now() - t0;
  assert.ok(Array.isArray(blocks), `Expected array for: ${JSON.stringify(sample)}`);
  assert.ok(dt < 50, `Slow parse (${dt.toFixed(2)}ms) for: ${JSON.stringify(sample)}`);
}

const fullPrompt = `# Role\n你是一位资深的 **Prompt Engineer**。\n\n## 目标\n- 明确边界条件\n- 输出 \`JSON\` 格式\n\n> 注意不要编造事实。\n\n1. 第一步\n2. 第二步\n\n\`\`\`json\n{"ok": true}\n\`\`\`\n`;

for (let end = 1; end <= fullPrompt.length; end++) {
  const prefix = fullPrompt.slice(0, end);
  const t0 = performance.now();
  const blocks = parseMarkdownBlocks(prefix);
  const dt = performance.now() - t0;
  assert.ok(blocks.length >= 1, `Expected blocks at prefix length ${end}`);
  assert.ok(dt < 50, `Prefix length ${end} took ${dt.toFixed(2)}ms`);
}

console.log(`Streaming markdown safety tests passed (${edgeCases.length} edge cases + ${fullPrompt.length} prefix frames).`);
