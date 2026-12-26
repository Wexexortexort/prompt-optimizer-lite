import { useEffect, useRef, useState } from 'react';
import type { HistoryEntry } from '../types';
import { ArrowLeftIcon, CheckIcon, CopyIcon, TrashIcon } from './Icons';
import { MarkdownView } from './MarkdownView';

interface HistoryViewProps {
  entries: HistoryEntry[];
  recordHistory: boolean;
  onToggleRecordHistory: (enabled: boolean) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onLoadEntry: (entry: HistoryEntry) => void;
  onBackToOptimize: () => void;
}

function formatTime(ts: number): string {
  try {
    const d = new Date(ts);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}

export function HistoryView({
  entries,
  recordHistory,
  onToggleRecordHistory,
  onDeleteEntry,
  onClearAll,
  onLoadEntry,
  onBackToOptimize,
}: HistoryViewProps) {
  const [selectedId, setSelectedId] = useState<string>(entries[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const clearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!entries.some((e) => e.id === selectedId)) {
      setSelectedId(entries[0]?.id || '');
    }
    if (entries.length === 0) {
      setConfirmClear(false);
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
        clearTimerRef.current = null;
      }
    }
  }, [entries, selectedId]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      clearTimerRef.current = window.setTimeout(() => {
        setConfirmClear(false);
        clearTimerRef.current = null;
      }, 3000);
      return;
    }
    setConfirmClear(false);
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    void onClearAll();
  };

  const active = entries.find((e) => e.id === selectedId) || entries[0] || null;

  const handleCopy = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.optimizedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-[238px_1fr] gap-2.5 p-2.5 pt-2">
      {/* Left Island: Toggle + History List */}
      <aside className="liquid-glass-card flex min-h-0 flex-col overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-3 py-2 dark:border-white/[0.08]">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-[12px] font-semibold text-[#1D1D1F] dark:text-white">
              历史
            </span>
            <span className="rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#5E5E63] dark:bg-white/[0.1] dark:text-[#A1A1A6]">
              {entries.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={recordHistory}
              title={recordHistory ? '点击暂停记录优化历史' : '点击开启记录优化历史'}
              onClick={() => void onToggleRecordHistory(!recordHistory)}
              className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#5E5E63] dark:text-[#A1A1A6]"
            >
              <span>记录</span>
              <span
                className={`relative h-4 w-7 rounded-full transition ${
                  recordHistory
                    ? 'bg-[#0071E3] dark:bg-[#0A84FF]'
                    : 'bg-black/20 dark:bg-white/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                    recordHistory ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={handleClearClick}
                title={confirmClear ? '再次点击确认清空全部历史' : '清空全部历史'}
                className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-medium transition ${
                  confirmClear
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'text-rose-600 hover:bg-rose-500/10 dark:text-rose-400'
                }`}
              >
                {confirmClear ? '确认清空?' : '清空'}
              </button>
            )}
          </div>
        </div>

        {!recordHistory && (
          <div className="border-b border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[10.5px] text-amber-800 dark:text-amber-200">
            已暂停记录新的优化历史
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
          {entries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-3 text-center">
              <p className="text-[12px] font-medium text-[#5E5E63] dark:text-[#8E8E93]">
                暂无优化历史
              </p>
              <p className="mt-1 text-[10.5px] text-[#86868B]">
                {recordHistory ? '完成优化后将自动保存于此' : '开启上方「记录」开关后开始保存'}
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              const isSelected = active?.id === entry.id;
              return (
                <div
                  key={entry.id}
                  onClick={() => setSelectedId(entry.id)}
                  className={`group cursor-pointer rounded-xl px-2.5 py-2 transition ${
                    isSelected
                      ? 'bg-white/85 text-[#1D1D1F] shadow-2xs dark:bg-white/[0.15] dark:text-white'
                      : 'text-[#1D1D1F]/80 hover:bg-black/[0.04] dark:text-[#E5E5EA]/85 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate rounded-full bg-[#0071E3]/10 px-1.5 py-0.5 text-[9.5px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                      {entry.templateName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="font-mono text-[9.5px] text-[#86868B]">
                        {formatTime(entry.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteEntry(entry.id);
                        }}
                        title="删除此条记录"
                        className="rounded p-0.5 text-[#86868B] opacity-0 transition hover:bg-rose-500/15 hover:text-rose-600 group-hover:opacity-100 dark:hover:text-rose-400"
                      >
                        <TrashIcon className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[#1D1D1F]/90 dark:text-[#E5E5EA]/90">
                    {entry.rawPrompt}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-black/[0.06] p-2 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onBackToOptimize}
            className="apple-glass-input inline-flex w-full items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11.5px] font-medium text-[#1D1D1F] hover:bg-white dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
          >
            <ArrowLeftIcon className="h-3 w-3" />
            返回优化
          </button>
        </div>
      </aside>

      {/* Right Island: Entry Detail */}
      <section className="liquid-glass-card liquid-glass-card-alt flex min-h-0 flex-col overflow-hidden rounded-2xl">
        {active ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-3.5 py-2 dark:border-white/[0.08]">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#5E5E63] dark:text-[#A1A1A6]">
                <span className="truncate font-medium text-[#1D1D1F] dark:text-white">
                  {active.modelName}
                </span>
                <span>·</span>
                <span className="truncate">{active.templateName}</span>
                <span>·</span>
                <span className="shrink-0 font-mono text-[10.5px] text-[#86868B]">
                  {formatTime(active.createdAt)}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onLoadEntry(active)}
                  className="rounded-full bg-[#0071E3] px-3 py-1 text-[11px] font-medium text-white shadow-xs transition hover:bg-[#0077ED] dark:bg-[#0A84FF]"
                >
                  载入工作台
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="apple-glass-input inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-white dark:hover:bg-white/[0.14]"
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

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
              <div className="apple-glass-surface rounded-xl px-3 py-2">
                <div className="mb-1 text-[10.5px] font-medium text-[#86868B]">
                  原始输入
                </div>
                <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-[#5E5E63] dark:text-[#C7C7CC]">
                  {active.rawPrompt}
                </p>
                {active.iterationInstruction && (
                  <p className="mt-1.5 border-t border-black/[0.06] pt-1.5 text-[11px] text-[#0071E3] dark:border-white/[0.08] dark:text-[#0A84FF]">
                    微调指令：{active.iterationInstruction}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1 text-[10.5px] font-medium text-[#86868B]">
                  优化结果
                </div>
                <MarkdownView content={active.optimizedPrompt} />
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-[12px] text-[#86868B]">
            选择左侧记录查看详情
          </div>
        )}
      </section>
    </div>
  );
}
