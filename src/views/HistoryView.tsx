import React, { useMemo, useState } from 'react';
import { Search, Download, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { formatBytes, formatDuration, percentSaved, triggerDownload } from '../utils/format';

interface HistoryViewProps {
  language: Language;
  history: HistoryRecord[];
  onClearHistory: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  language,
  history,
  onClearHistory,
}) => {
  const t = getT(language);
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');

  const filtered = useMemo(() => {
    return history.filter((item) => {
      if (filterCat !== 'all' && item.category !== filterCat) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          item.fileName.toLowerCase().includes(q) ||
          item.outputName.toLowerCase().includes(q) ||
          item.operation.toLowerCase().includes(q) ||
          item.targetFormat.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [history, query, filterCat]);

  const exportCsv = () => {
    const header = 'Timestamp,File,Output,Category,Operation,Format,SourceBytes,OutputBytes,DurationMs,Status,Mode\n';
    const rows = filtered
      .map((h) =>
        [
          new Date(h.timestamp).toISOString(),
          `"${h.fileName.replace(/"/g, '""')}"`,
          `"${h.outputName.replace(/"/g, '""')}"`,
          h.category,
          `"${h.operation.replace(/"/g, '""')}"`,
          h.targetFormat,
          h.sourceSize,
          h.outputSize,
          Math.round(h.durationMs),
          h.status,
          `"${h.gpuMode}"`,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, 'byconverter_gecmis.csv');
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'tr' ? 'İşlem Geçmişi' : 'Processing History'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Tamamlanan ve hatalı tüm dönüştürme kayıtları tarayıcıda yerel olarak saklanır (masaüstünde SQLite).'
              : 'All completed and failed jobs are stored locally in your browser (SQLite on desktop).'}
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={exportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#243450] dark:bg-[#131C2E] dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
            <button
              onClick={onClearHistory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/8 px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#EF4444]/15 dark:text-[#FCA5A5]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.common.clear}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'tr' ? 'Dosya, format veya işlem ara...' : 'Search file, format, or operation...'}
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-[#1E2C45] dark:bg-[#131C2E] dark:text-white"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          {(['all', 'image', 'audio', 'video', 'pdf', 'archive'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                filterCat === cat
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {cat === 'all' ? (language === 'tr' ? 'Tümü' : 'All') : cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#131C2E]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {t.home.noHistory}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1E2C45]">
                <tr>
                  <th className="px-4 py-3 font-medium">{language === 'tr' ? 'Çıktı' : 'Output'}</th>
                  <th className="px-4 py-3 font-medium">{language === 'tr' ? 'İşlem' : 'Operation'}</th>
                  <th className="px-4 py-3 font-medium">{language === 'tr' ? 'Motor' : 'Engine'}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.original}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.result}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.savings}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.common.duration}</th>
                  <th className="px-4 py-3 font-medium text-right">{language === 'tr' ? 'Tarih' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-[#182338]">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      <span className="inline-flex items-center gap-1.5">
                        {row.status === 'completed' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                        )}
                        <span className="max-w-[220px] truncate">{row.outputName || row.fileName}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.operation}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{row.gpuMode}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                      {formatBytes(row.sourceSize)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatBytes(row.outputSize)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#059669] dark:text-[#10B981]">
                      {percentSaved(row.sourceSize, row.outputSize)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                      {formatDuration(row.durationMs)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(row.timestamp).toLocaleString(language === 'tr' ? 'tr-TR' : 'en-US', {
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
