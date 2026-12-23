import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Trash2,
  X,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { JobPriority, Language, QueueItem } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { formatBytes, formatDuration, percentSaved } from '../utils/format';

interface QueueViewProps {
  language: Language;
  queue: QueueItem[];
  isRunning: boolean;
  isPaused: boolean;
  onAddBatchFiles: (files: File[], targetFormat: string, quality: number) => void;
  onStartQueue: () => void;
  onTogglePause: () => void;
  onCancelItem: (id: string) => void;
  onRetryItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onPriorityChange: (id: string, priority: JobPriority) => void;
  onClearFinished: () => void;
}

export const QueueView: React.FC<QueueViewProps> = ({
  language,
  queue,
  isRunning,
  isPaused,
  onAddBatchFiles,
  onStartQueue,
  onTogglePause,
  onCancelItem,
  onRetryItem,
  onRemoveItem,
  onPriorityChange,
  onClearFinished,
}) => {
  const t = getT(language);
  const [targetFormat, setTargetFormat] = React.useState<'webp' | 'jpeg' | 'png' | 'bmp'>('webp');
  const [quality, setQuality] = React.useState(82);

  const pendingCount = queue.filter((q) => q.status === 'pending').length;
  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const interruptedCount = queue.filter((q) => q.status === 'interrupted').length;

  const avgProgress =
    queue.length > 0 ? Math.round(queue.reduce((s, q) => s + q.progress, 0) / queue.length) : 0;

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'tr' ? 'Gelişmiş İşlem Kuyruğu' : 'Advanced Processing Queue'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Çoklu dosya toplu dönüştürme, öncelik, duraklatma/devam, iptal, yeniden deneme ve güvenli oturum kurtarma.'
              : 'Batch conversion with priority ordering, pause/resume, cancel, retry, and safe interrupted-job recovery.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={pendingCount === 0 && !isRunning}
            onClick={isRunning ? onTogglePause : onStartQueue}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {isRunning && !isPaused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>
              {isRunning
                ? isPaused
                  ? t.common.resume
                  : t.common.pause
                : language === 'tr'
                  ? `Kuyruğu Başlat (${pendingCount})`
                  : `Start Queue (${pendingCount})`}
            </span>
          </button>
          {queue.some((q) => ['completed', 'cancelled', 'failed'].includes(q.status)) && (
            <button
              onClick={onClearFinished}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#243450] dark:bg-[#131C2E] dark:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{language === 'tr' ? 'Bitenleri Temizle' : 'Clear Finished'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Batch Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {language === 'tr' ? 'Toplu Çıktı:' : 'Batch Output:'}
            </span>
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as 'webp' | 'jpeg' | 'png' | 'bmp')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            >
              <option value="webp">WEBP</option>
              <option value="jpeg">JPG</option>
              <option value="png">PNG</option>
              <option value="bmp">BMP</option>
            </select>
          </div>
          {(targetFormat === 'webp' || targetFormat === 'jpeg') && (
            <div className="flex items-center gap-2">
              <span className="text-slate-500">{language === 'tr' ? 'Kalite:' : 'Quality:'}</span>
              <input
                type="range"
                min={20}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-28 accent-[#2563EB]"
              />
              <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#22D3EE]">{quality}%</span>
            </div>
          )}
          <div className="ml-auto font-mono text-xs tabular-nums text-slate-500">
            {completedCount}/{queue.length} · {avgProgress}%
          </div>
        </div>

        <DropZone
          compact
          accept="image/*"
          title={language === 'tr' ? 'Kuyruğa toplu görsel ekleyin' : 'Add images to batch queue'}
          subtitle={language === 'tr' ? 'Önce beklemeye alınır, öncelik sıralamasına göre işlenir' : 'Queued by priority and processed locally'}
          buttonLabel={t.common.addFiles}
          onFilesSelected={(files) => onAddBatchFiles(files, targetFormat, quality)}
        />
      </div>

      {interruptedCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {language === 'tr'
              ? `Önceki oturumdan yarım kalan ${interruptedCount} işlem bulundu. Güvenlik nedeniyle tamamlanmış olarak işaretlenmedi; tarayıcı dosya tanıtıcısını korumadığından yeniden eklemeniz gerekir.`
              : `${interruptedCount} interrupted job(s) from a previous session were found. They are never marked complete; re-add the source files to rerun safely.`}
          </span>
        </div>
      )}

      {/* Overall progress bar */}
      {queue.length > 0 && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1E2C45]">
          <div
            className="h-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] transition-all duration-200"
            style={{ width: `${avgProgress}%` }}
          />
        </div>
      )}

      {/* Queue List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#131C2E]">
        {queue.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {language === 'tr' ? 'İşlem kuyruğu boş. Yukarıdan dosya ekleyebilirsiniz.' : 'Queue is empty. Add files above to begin.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
            {queue.map((item) => {
              const speedMb =
                item.elapsedMs && item.elapsedMs > 0
                  ? (item.sourceSize / 1024 / 1024 / (item.elapsedMs / 1000)).toFixed(2)
                  : null;
              return (
                <li key={item.id} className="px-4 py-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {item.status === 'completed' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                      ) : item.status === 'failed' || item.status === 'interrupted' ? (
                        <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#22D3EE]" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {item.fileName}
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatBytes(item.sourceSize)} → {item.targetFormat.toUpperCase()} ·{' '}
                          {t.common.statusLabels[item.status]}
                          {item.outputSize ? ` · ${formatBytes(item.outputSize)} (${percentSaved(item.sourceSize, item.outputSize)})` : ''}
                          {item.elapsedMs ? ` · ${formatDuration(item.elapsedMs)}` : ''}
                          {speedMb ? ` · ${speedMb} MB/s` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.status === 'pending' && (
                        <>
                          <button
                            onClick={() =>
                              onPriorityChange(item.id, item.priority === 'high' ? 'normal' : 'high')
                            }
                            title={language === 'tr' ? 'Önceliği Yükselt' : 'Raise priority'}
                            className={`cursor-pointer rounded-md p-1.5 ${
                              item.priority === 'high'
                                ? 'text-[#2563EB] bg-[#2563EB]/10 dark:text-[#22D3EE]'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-[#182338]'
                            }`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              onPriorityChange(item.id, item.priority === 'low' ? 'normal' : 'low')
                            }
                            title={language === 'tr' ? 'Önceliği Düşür' : 'Lower priority'}
                            className={`cursor-pointer rounded-md p-1.5 ${
                              item.priority === 'low'
                                ? 'text-amber-500 bg-amber-500/10'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-[#182338]'
                            }`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onCancelItem(item.id)}
                            className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:text-[#DC2626]"
                            title={t.common.cancel}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}

                      {(item.status === 'failed' || item.status === 'cancelled') && item.hasFileHandle && (
                        <button
                          onClick={() => onRetryItem(item.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-[#2563EB]/10 dark:text-[#22D3EE]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t.common.retry}</span>
                        </button>
                      )}

                      {item.status === 'completed' && item.outputUrl && item.outputName && (
                        <a
                          href={item.outputUrl}
                          download={item.outputName}
                          className="inline-flex items-center gap-1 rounded-md bg-[#10B981] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#059669]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{t.common.download}</span>
                        </a>
                      )}

                      <button
                        onClick={() => onRemoveItem(item.id)}
                        className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:text-[#DC2626]"
                        title={t.common.remove}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.errorMessage && (
                    <div className="text-xs text-[#DC2626] dark:text-[#FCA5A5]">{item.errorMessage}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
