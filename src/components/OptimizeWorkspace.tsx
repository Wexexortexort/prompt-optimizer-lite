import { useEffect, useRef, useState } from 'react';
import { cancelOptimizeStream, listenStreamEvents, startOptimizeStream } from '../api/tauri';
import type { ModelConfig, PromptTemplate, RenderMode, SubmitShortcut } from '../types';
import { GlassDropdown } from './GlassDropdown';
import { ArrowUpIcon, CheckIcon, CopyIcon, RotateCcwIcon, StopIcon } from './Icons';
import { MarkdownView } from './MarkdownView';

interface OptimizeWorkspaceProps {
  models: ModelConfig[];
  templates: PromptTemplate[];
  selectedModelId: string;
  selectedTemplateId: string;
  submitShortcut: SubmitShortcut;
  autoCopy: boolean;
  defaultRenderMode: RenderMode;
  onSelectModel: (id: string) => void;
  onSelectTemplate: (id: string) => void;
  onOpenModelSettings: () => void;
  onOpenTemplateSettings: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function OptimizeWorkspace({
  models,
  templates,
  selectedModelId,
  selectedTemplateId,
  submitShortcut,
  autoCopy,
  defaultRenderMode,
  onSelectModel,
  onSelectTemplate,
  onOpenModelSettings,
  onOpenTemplateSettings,
  onNotify,
}: OptimizeWorkspaceProps) {
  const enabledModels = models.filter((m) => m.enabled);
  const activeModel =
    enabledModels.find((m) => m.id === selectedModelId) || enabledModels[0] || null;
  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0] || null;

  const [rawPrompt, setRawPrompt] = useState('');
  const [versions, setVersions] = useState<string[]>([]);
  const [reasoning, setReasoning] = useState('');
  const [showReasoning, setShowReasoning] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [renderMode, setRenderMode] = useState<RenderMode>(defaultRenderMode);
  const [copied, setCopied] = useState(false);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [tweakInput, setTweakInput] = useState('');

  const activeRequestIdRef = useRef<string | null>(null);
  const streamAccRef = useRef('');
  const autoCopyRef = useRef(autoCopy);
  autoCopyRef.current = autoCopy;

  useEffect(() => {
    setRenderMode(defaultRenderMode);
  }, [defaultRenderMode]);

  const currentOutput = isStreaming
    ? streamingText
    : versions.length > 0
      ? versions[versions.length - 1]
      : '';

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void listenStreamEvents((ev) => {
      if (ev.requestId !== activeRequestIdRef.current) return;
      if (ev.kind === 'reasoning' && ev.text) {
        setReasoning((prev) => prev + ev.text);
      } else if (ev.kind === 'delta' && ev.text) {
        streamAccRef.current += ev.text;
        setStreamingText(streamAccRef.current);
      } else if (ev.kind === 'done') {
        const finalText = streamAccRef.current.trim();
        if (finalText) {
          setVersions((prev) => [...prev, finalText]);
          if (!ev.cancelled && autoCopyRef.current) {
            void navigator.clipboard
              .writeText(finalText)
              .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
                onNotify('优化完成并已自动复制');
              })
              .catch(() => {});
          }
        }
        setStreamingText('');
        setIsStreaming(false);
        activeRequestIdRef.current = null;
        if (typeof ev.elapsedMs === 'number') {
          setElapsedMs(ev.elapsedMs);
        }
        if (ev.cancelled) {
          onNotify('已停止生成');
        }
      } else if (ev.kind === 'error') {
        setIsStreaming(false);
        setStreamingText('');
        activeRequestIdRef.current = null;
        onNotify(ev.error || '优化请求失败', true);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, [onNotify]);

  const runOptimize = async (iterationInstruction?: string) => {
    if (!activeModel) {
      onNotify('请先在设置中配置一个模型', true);
      onOpenModelSettings();
      return;
    }
    if (!activeTemplate) {
      onNotify('请先选择一个优化模板', true);
      return;
    }
    if (!rawPrompt.trim()) {
      onNotify('请输入待优化的提示词', true);
      return;
    }

    const reqId = crypto.randomUUID();
    activeRequestIdRef.current = reqId;
    streamAccRef.current = '';
    setStreamingText('');
    setReasoning('');
    setElapsedMs(null);
    setIsStreaming(true);

    if (!iterationInstruction) {
      setVersions([]);
    }

    try {
      await startOptimizeStream({
        requestId: reqId,
        model: activeModel,
        systemPrompt: activeTemplate.systemPrompt,
        userWrapper: activeTemplate.userWrapper,
        rawPrompt,
        currentOutput: iterationInstruction ? currentOutput : undefined,
        iterationInstruction: iterationInstruction?.trim() || undefined,
      });
      if (iterationInstruction) {
        setTweakInput('');
      }
    } catch (err) {
      setIsStreaming(false);
      activeRequestIdRef.current = null;
      const message = err instanceof Error ? err.message : String(err);
      onNotify(message, true);
    }
  };

  const handleStop = async () => {
    const reqId = activeRequestIdRef.current;
    if (!reqId) return;
    await cancelOptimizeStream(reqId);
  };

  const handleCopy = async () => {
    if (!currentOutput) return;
    try {
      await navigator.clipboard.writeText(currentOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('复制失败，请手动选中复制', true);
    }
  };

  const handleRollback = () => {
    if (versions.length <= 1 || isStreaming) return;
    setVersions((prev) => prev.slice(0, -1));
  };

  const modelOptions = enabledModels.map((m) => ({
    id: m.id,
    label: m.name,
    sublabel: m.model,
  }));

  const templateOptions = templates.map((t) => ({
    id: t.id,
    label: t.name,
  }));

  return (
    <div className="grid h-full min-h-0 grid-cols-1 divide-y divide-black/[0.06] sm:grid-cols-[47%_53%] sm:divide-x sm:divide-y-0 dark:divide-white/[0.08]">
      {/* Left Pane: Input */}
      <section className="apple-glass-pane flex min-h-0 flex-col">
        <div className="flex items-center gap-1.5 border-b border-black/[0.06] px-3 py-1.5 dark:border-white/[0.08]">
          <GlassDropdown
            value={activeModel?.id || ''}
            options={modelOptions}
            placeholder="选择模型…"
            disabled={isStreaming}
            footerActionLabel="添加更多模型…"
            onFooterAction={onOpenModelSettings}
            onChange={onSelectModel}
            className="flex-1"
          />

          <GlassDropdown
            value={activeTemplate?.id || ''}
            options={templateOptions}
            placeholder="选择模板…"
            disabled={isStreaming}
            footerActionLabel="管理模板…"
            onFooterAction={onOpenTemplateSettings}
            onChange={onSelectTemplate}
            className="w-[42%] shrink-0"
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-3.5 pt-2.5 pb-1">
          <textarea
            value={rawPrompt}
            onChange={(e) => setRawPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (isStreaming) return;
              if (submitShortcut === 'enter') {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void runOptimize();
                }
              } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void runOptimize();
              }
            }}
            style={{ fontSize: 'var(--editor-font-size)' }}
            placeholder="输入原始提示词或想法，立即润色优化…"
            className="min-h-0 flex-1 resize-none bg-transparent leading-[1.6] text-[#1D1D1F] placeholder:text-[#86868B] outline-none dark:text-[#F5F5F7] dark:placeholder:text-[#6E6E73]"
          />
        </div>

        <div className="flex items-center justify-between px-3.5 py-2">
          <div className="flex items-center gap-2 text-[11px] text-[#86868B]">
            <span>{rawPrompt.length} 字</span>
            {rawPrompt && !isStreaming && (
              <button
                type="button"
                onClick={() => setRawPrompt('')}
                className="transition hover:text-[#1D1D1F] dark:hover:text-white"
              >
                清空
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <kbd className="hidden rounded border border-black/[0.08] bg-black/[0.03] px-1.5 py-0.5 font-sans text-[10px] text-[#86868B] sm:inline dark:border-white/[0.1] dark:bg-white/[0.05]">
              {submitShortcut === 'enter' ? 'Enter ↵' : 'Ctrl ↵'}
            </kbd>
            {isStreaming ? (
              <button
                type="button"
                onClick={() => void handleStop()}
                className="inline-flex items-center gap-1 rounded-full bg-[#FF3B30] px-3 py-1 text-[12px] font-medium text-white shadow-xs transition hover:opacity-90"
              >
                <StopIcon className="h-3 w-3" />
                停止
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void runOptimize()}
                disabled={!rawPrompt.trim() || !activeModel}
                className="inline-flex items-center gap-1 rounded-full bg-[#0071E3] px-3.5 py-1 text-[12px] font-medium text-white shadow-xs transition hover:bg-[#0077ED] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF]"
              >
                <span>优化</span>
                <ArrowUpIcon className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Right Pane: Output + Lightweight Iteration */}
      <section className="apple-glass-pane-alt flex min-h-0 flex-col">
        <div className="flex items-center justify-between border-b border-black/[0.06] px-3.5 py-1.5 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <span className="text-[11.5px] font-medium text-[#5E5E63] dark:text-[#A1A1A6]">
              优化结果
            </span>
            {versions.length > 0 && (
              <span className="rounded-full bg-[#0071E3]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                v{versions.length}
              </span>
            )}
            {isStreaming && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#0071E3] dark:text-[#0A84FF]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                生成中
              </span>
            )}
            {!isStreaming && elapsedMs !== null && (
              <span className="text-[10.5px] text-[#86868B]">
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {versions.length > 1 && !isStreaming && (
              <button
                type="button"
                onClick={handleRollback}
                title="回退上一版"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-[#5E5E63] transition hover:bg-black/[0.05] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.08] dark:hover:text-white"
              >
                <RotateCcwIcon className="h-3 w-3" />
                上一版
              </button>
            )}
            <div className="flex rounded-md bg-black/[0.05] p-0.5 text-[11px] dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setRenderMode('markdown')}
                className={`rounded-[5px] px-2 py-0.5 transition ${
                  renderMode === 'markdown'
                    ? 'bg-white/90 font-medium text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                    : 'text-[#5E5E63] dark:text-[#A1A1A6]'
                }`}
              >
                渲染
              </button>
              <button
                type="button"
                onClick={() => setRenderMode('raw')}
                className={`rounded-[5px] px-2 py-0.5 transition ${
                  renderMode === 'raw'
                    ? 'bg-white/90 font-medium text-[#1D1D1F] shadow-2xs dark:bg-white/[0.2] dark:text-white'
                    : 'text-[#5E5E63] dark:text-[#A1A1A6]'
                }`}
              >
                原文
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!currentOutput}
              className="apple-glass-input inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#1D1D1F] transition hover:bg-white disabled:opacity-35 dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
            >
              {copied ? (
                <CheckIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <CopyIcon className="h-3 w-3" />
              )}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5">
          {reasoning && (
            <div className="apple-glass-surface mb-2 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => setShowReasoning((v) => !v)}
                className="flex w-full items-center justify-between text-[11px] font-medium text-[#5E5E63] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-white"
              >
                <span>思考过程</span>
                <span>{showReasoning ? '收起' : '展开'}</span>
              </button>
              {showReasoning && (
                <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-[#5E5E63] dark:text-[#A1A1A6]">
                  {reasoning}
                </pre>
              )}
            </div>
          )}

          {currentOutput ? (
            renderMode === 'markdown' ? (
              <MarkdownView content={currentOutput} />
            ) : (
              <pre
                style={{ fontSize: 'var(--editor-font-size)' }}
                className="whitespace-pre-wrap font-mono leading-[1.6] text-[#1D1D1F] dark:text-[#E5E5EA]"
              >
                {currentOutput}
              </pre>
            )
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-[13px] font-medium text-[#5E5E63] dark:text-[#8E8E93]">
                优化结果将在此呈现
              </p>
              <p className="mt-0.5 text-[11px] text-[#86868B] dark:text-[#6E6E73]">
                支持流式输出与继续微调
              </p>
            </div>
          )}
        </div>

        {/* Floating Apple Glass Iteration Bar */}
        {versions.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isStreaming && tweakInput.trim()) {
                void runOptimize(tweakInput);
              }
            }}
            className="border-t border-black/[0.06] px-3 py-1.5 dark:border-white/[0.08]"
          >
            <div className="apple-glass-input flex items-center gap-1.5 rounded-full py-0.5 pr-0.5 pl-3">
              <input
                type="text"
                value={tweakInput}
                onChange={(e) => setTweakInput(e.target.value)}
                disabled={isStreaming}
                placeholder="继续微调（如：再精简一半、改成英文）"
                className="min-w-0 flex-1 bg-transparent text-[12px] text-[#1D1D1F] placeholder:text-[#86868B] outline-none dark:text-[#F5F5F7] dark:placeholder:text-[#6E6E73]"
              />
              <button
                type="submit"
                disabled={isStreaming || !tweakInput.trim()}
                className="shrink-0 rounded-full bg-[#1D1D1F] px-3 py-1 text-[11px] font-medium text-white transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-30 dark:bg-white dark:text-[#1D1D1F]"
              >
                微调
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
