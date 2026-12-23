import React from 'react';
import {
  Film,
  Music,
  Image as ImageIcon,
  FileText,
  Wrench,
  Archive,
  ArrowRight,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  GpuInfo,
  HistoryRecord,
  Language,
  MediaCategory,
  NavSection,
  StagedFile,
} from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { formatBytes, formatDuration, percentSaved } from '../utils/format';

interface HomeViewProps {
  language: Language;
  stagedFiles: StagedFile[];
  history: HistoryRecord[];
  pendingQueueCount: number;
  showManagement: boolean;
  gpuInfo: GpuInfo | null;
  onFilesSelected: (files: File[]) => void;
  onRemoveStaged: (id: string) => void;
  onClearStaged: () => void;
  onNavigate: (section: NavSection) => void;
  onRouteStagedFile: (file: StagedFile) => void;
}

function categoryIcon(cat: MediaCategory) {
  switch (cat) {
    case 'video':
      return Film;
    case 'audio':
      return Music;
    case 'image':
      return ImageIcon;
    case 'pdf':
    case 'text':
      return FileText;
    case 'archive':
      return Archive;
    default:
      return Wrench;
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  language,
  stagedFiles,
  history,
  pendingQueueCount,
  showManagement,
  gpuInfo,
  onFilesSelected,
  onRemoveStaged,
  onClearStaged,
  onNavigate,
  onRouteStagedFile,
}) => {
  const t = getT(language);

  const completedCount = history.filter((h) => h.status === 'completed').length;
  const totalSavedBytes = history
    .filter((h) => h.status === 'completed' && h.sourceSize > h.outputSize)
    .reduce((sum, h) => sum + (h.sourceSize - h.outputSize), 0);

  const categories: Array<{
    id: NavSection;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    desc: string;
    meta: string;
    accent: string;
  }> = [
    {
      id: 'video',
      icon: Film,
      title: t.home.categories.video.title,
      desc: t.home.categories.video.desc,
      meta: t.home.categories.video.meta,
      accent: 'text-[#2563EB] dark:text-[#60A5FA]',
    },
    {
      id: 'audio',
      icon: Music,
      title: t.home.categories.audio.title,
      desc: t.home.categories.audio.desc,
      meta: t.home.categories.audio.meta,
      accent: 'text-[#0891B2] dark:text-[#22D3EE]',
    },
    {
      id: 'image',
      icon: ImageIcon,
      title: t.home.categories.image.title,
      desc: t.home.categories.image.desc,
      meta: t.home.categories.image.meta,
      accent: 'text-[#10B981] dark:text-[#34D399]',
    },
    {
      id: 'pdf',
      icon: FileText,
      title: t.home.categories.pdf.title,
      desc: t.home.categories.pdf.desc,
      meta: t.home.categories.pdf.meta,
      accent: 'text-[#2563EB] dark:text-[#38BDF8]',
    },
    {
      id: 'tools',
      icon: Wrench,
      title: t.home.categories.tools.title,
      desc: t.home.categories.tools.desc,
      meta: t.home.categories.tools.meta,
      accent: 'text-[#06B6D4] dark:text-[#2DD4BF]',
    },
    {
      id: 'archive',
      icon: Archive,
      title: t.home.categories.archive.title,
      desc: t.home.categories.archive.desc,
      meta: t.home.categories.archive.meta,
      accent: 'text-[#64748B] dark:text-[#94A3B8]',
    },
  ];

  const recent = history.slice(0, 5);

  return (
    <div className="space-y-8 animate-surface-enter">
      {/* Intro & Hero Dropzone */}
      <section className="space-y-5">
        <div className="max-w-3xl space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            {t.home.heroTitle}
          </h2>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            {t.home.heroSubtitle}
          </p>
        </div>

        <DropZone
          title={t.home.dropTitle}
          subtitle={t.home.dropSub}
          buttonLabel={t.home.selectFiles}
          onFilesSelected={onFilesSelected}
        />

        {/* Compact Single-Elevation Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.quickStats.queued}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {pendingQueueCount}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.quickStats.completed}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#059669] dark:text-[#10B981]">
              {completedCount}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.quickStats.savedBytes}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#0891B2] dark:text-[#22D3EE]">
              {formatBytes(totalSavedBytes)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.home.quickStats.activeMode}</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
              {gpuInfo ? (gpuInfo.fallbackActive ? 'CPU Fallback' : gpuInfo.detectedBrand.toUpperCase()) : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Staged Files Preview Cards */}
      {stagedFiles.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.home.stagedTitle} <span className="font-mono text-sm text-slate-500">({stagedFiles.length})</span>
            </h3>
            <button
              onClick={onClearStaged}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#DC2626] dark:text-slate-400 dark:hover:text-[#EF4444]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.home.clearStaged}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {stagedFiles.map((sf) => {
              const Icon = categoryIcon(sf.category);
              return (
                <div
                  key={sf.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1E2C45] dark:bg-[#131C2E]"
                >
                  {sf.previewUrl && sf.category === 'image' ? (
                    <img
                      src={sf.previewUrl}
                      alt={sf.file.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded-lg object-cover bg-slate-100 dark:bg-[#0B1120]"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#2563EB] dark:bg-[#182338] dark:text-[#22D3EE]">
                      <Icon className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {sf.file.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {formatBytes(sf.file.size)} · {sf.category.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onRouteStagedFile(sf)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB]/10 dark:text-[#38BDF8] dark:hover:bg-[#2563EB]/20 whitespace-nowrap"
                    >
                      {language === 'tr' ? 'Aç' : 'Open'}
                    </button>
                    <button
                      onClick={() => onRemoveStaged(sf.id)}
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#DC2626] dark:hover:bg-[#182338] dark:hover:text-[#EF4444]"
                      aria-label={t.common.remove}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Categories Grid */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {t.home.categoriesTitle}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => onNavigate(cat.id)}
                className="group flex cursor-pointer flex-col items-start rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#2563EB]/60 hover:bg-slate-50/70 dark:border-[#1E2C45] dark:bg-[#131C2E] dark:hover:border-[#06B6D4]/55 dark:hover:bg-[#182338] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <div className="flex w-full items-center justify-between">
                  <Icon className={`h-5 w-5 ${cat.accent}`} />
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB] dark:group-hover:text-[#22D3EE]" />
                </div>
                <div className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {cat.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {cat.desc}
                </p>
                <div className="mt-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {cat.meta}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Processing History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t.home.recentTitle}
          </h3>
          {showManagement && history.length > 0 && (
            <button
              onClick={() => onNavigate('history')}
              className="cursor-pointer text-xs font-semibold text-[#2563EB] hover:underline dark:text-[#22D3EE]"
            >
              {t.home.viewAllHistory}
            </button>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#131C2E]">
          {recent.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.home.noHistory}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1E2C45] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">{language === 'tr' ? 'Dosya' : 'File'}</th>
                    <th className="px-4 py-3 font-medium">{t.common.format}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.original}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.result}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.savings}</th>
                    <th className="px-4 py-3 font-medium text-right">{t.common.duration}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                  {recent.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-[#182338]/70">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          {row.status === 'completed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                          )}
                          <span className="max-w-[260px] truncate">{row.outputName || row.fileName}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                        {row.targetFormat.toUpperCase()}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatBytes(row.sourceSize)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatBytes(row.outputSize)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#059669] dark:text-[#10B981]">
                        {percentSaved(row.sourceSize, row.outputSize)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDuration(row.durationMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
