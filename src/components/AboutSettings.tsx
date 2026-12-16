import { useEffect, useState } from 'react';
import { checkForUpdates, getAppVersion, openExternalUrl } from '../api/tauri';
import type { UpdateCheckResult } from '../types';
import {
  BrandMarkIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GithubIcon,
  RefreshIcon,
} from './Icons';

const REPO_URL = 'https://github.com/Wexexortexort/prompt-optimizer-lite';

export function AboutSettings() {
  const [version, setVersion] = useState('0.1.0');
  const [checking, setChecking] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  useEffect(() => {
    void getAppVersion().then(setVersion);
  }, []);

  const handleCheckUpdates = async () => {
    setChecking(true);
    setCheckError(null);
    try {
      const res = await checkForUpdates();
      setUpdateResult(res);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : String(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="h-full space-y-2.5 overflow-y-auto p-3.5">
      {/* App Identity Card */}
      <div className="apple-glass-surface flex items-center justify-between gap-3 rounded-xl p-3.5">
        <div className="flex items-center gap-3">
          <BrandMarkIcon className="h-9 w-9 shrink-0 text-[#1D1D1F] dark:text-[#F5F5F7]" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
                PromptOptimizerLite
              </span>
              <span className="rounded-full bg-[#0071E3]/12 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
                v{version}
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#6E6E73] dark:text-[#A1A1A6]">
              基于 Tauri v2 与 Rust 构建的极简桌面提示词优化伴侣 · MIT 开源协议
            </p>
          </div>
        </div>
      </div>

      {/* Actions: Update Check & GitHub Link */}
      <div className="apple-glass-surface space-y-2.5 rounded-xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">
              版本更新
            </div>
            <div className="text-[11px] text-[#86868B]">
              检查 GitHub Releases 最新稳定版本
            </div>
          </div>
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleCheckUpdates()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-3.5 py-1.5 text-[11.5px] font-medium text-white shadow-xs transition hover:bg-[#0077ED] disabled:opacity-55 dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF]"
          >
            <RefreshIcon className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? '检查中…' : '检查更新'}
          </button>
        </div>

        {checkError && (
          <div className="rounded-lg bg-rose-500/12 px-3 py-2 text-[11.5px] text-rose-700 dark:text-rose-300">
            {checkError}
          </div>
        )}

        {updateResult && (
          <div
            className={`rounded-lg px-3 py-2 text-[11.5px] ${
              updateResult.hasUpdate
                ? 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                : 'bg-black/[0.04] text-[#1D1D1F] dark:bg-white/[0.06] dark:text-[#E5E5EA]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{updateResult.message}</span>
              {updateResult.hasUpdate && (
                <button
                  type="button"
                  onClick={() => void openExternalUrl(updateResult.releaseUrl)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0071E3] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0077ED] dark:bg-[#0A84FF]"
                >
                  <DownloadIcon className="h-3 w-3" />
                  前往下载
                </button>
              )}
            </div>
            {updateResult.releaseNotes && (
              <p className="mt-1.5 whitespace-pre-wrap text-[11px] opacity-80">
                {updateResult.releaseNotes}
              </p>
            )}
          </div>
        )}

        <div className="h-px bg-black/[0.06] dark:bg-white/[0.08]" />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[12.5px] font-medium text-[#1D1D1F] dark:text-white">
              GitHub 开源仓库
            </div>
            <div className="font-mono text-[11px] text-[#86868B]">
              Wexexortexort/prompt-optimizer-lite
            </div>
          </div>
          <button
            type="button"
            onClick={() => void openExternalUrl(REPO_URL)}
            className="apple-glass-input inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium text-[#1D1D1F] hover:bg-white dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
          >
            <GithubIcon className="h-3.5 w-3.5" />
            <span>打开 GitHub</span>
            <ExternalLinkIcon className="h-3 w-3 opacity-65" />
          </button>
        </div>
      </div>
    </div>
  );
}
