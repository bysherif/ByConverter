import React from 'react';
import JSZip from 'jszip';
import { Folder, FileCode, Download, CheckCircle2, Clock } from 'lucide-react';
import { Language } from '../types/byconverter';
import {
  BlueprintNode,
  licenseNoticesText,
  roadmapPhases,
  solutionBlueprint,
} from '../data/solutionBlueprint';
import { triggerDownload } from '../utils/format';

interface ArchitectureViewProps {
  language: Language;
}

const TreeRow: React.FC<{ node: BlueprintNode; depth: number; language: Language }> = ({
  node,
  depth,
  language,
}) => {
  return (
    <>
      <div
        className="flex flex-wrap items-baseline justify-between gap-2 py-2 border-b border-slate-100 dark:border-[#1E2C45]/70 text-xs"
        style={{ paddingLeft: `${depth * 18 + 12}px`, paddingRight: '12px' }}
      >
        <span className="inline-flex items-center gap-2 font-mono font-medium text-slate-900 dark:text-white">
          {node.type === 'folder' ? (
            <Folder className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE] shrink-0" />
          ) : (
            <FileCode className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          )}
          <span>{node.name}</span>
        </span>
        <span className="text-slate-500 dark:text-slate-400 text-right">
          {language === 'tr' ? node.roleTr : node.roleEn}
        </span>
      </div>
      {node.children?.map((child) => (
        <TreeRow key={child.name} node={child} depth={depth + 1} language={language} />
      ))}
    </>
  );
};

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({ language }) => {
  const handleDownloadBlueprintZip = async () => {
    const zip = new JSZip();
    zip.file(
      'README.md',
      `# ByConverter (.NET 10 LTS / WPF + MVVM)\n\nGelistirici: MUHAMMED SERIF OZBAYSAR\n\nModuler Windows masaustu cozumu proje yapisi.\nBu arsiv Aşama 1 mimari taslagini ve lisans bildirimlerini icerir.\n`
    );
    zip.file('LICENSE_NOTICES.md', licenseNoticesText);
    zip.file(
      'ByConverter.sln.txt',
      `Microsoft Visual Studio Solution File (.NET 10 LTS)\n- ByConverter.App (WPF + MVVM)\n- ByConverter.Core\n- ByConverter.Engines.FFmpeg\n- ByConverter.Engines.GpuDetection\n- ByConverter.Engines.Image\n- ByConverter.Engines.Document\n- ByConverter.Engines.Archive\n- ByConverter.Queue\n- ByConverter.Data (SQLite)\n- ByConverter.Repair\n- ByConverter.Security\n- tests/ByConverter.Tests\n`
    );
    zip.file(
      'src/ByConverter.Data/schema.sql',
      `CREATE TABLE IF NOT EXISTS conversion_history (\n  id TEXT PRIMARY KEY,\n  file_name TEXT NOT NULL,\n  output_name TEXT NOT NULL,\n  category TEXT NOT NULL,\n  target_format TEXT NOT NULL,\n  source_size INTEGER,\n  output_size INTEGER,\n  duration_ms INTEGER,\n  status TEXT NOT NULL,\n  gpu_mode TEXT,\n  error_message TEXT,\n  created_at TEXT NOT NULL\n);\n\nCREATE TABLE IF NOT EXISTS queue_items (\n  id TEXT PRIMARY KEY,\n  source_path TEXT NOT NULL,\n  target_format TEXT NOT NULL,\n  priority INTEGER DEFAULT 1,\n  status TEXT NOT NULL,\n  progress REAL DEFAULT 0,\n  updated_at TEXT NOT NULL\n);\n\nCREATE TABLE IF NOT EXISTS user_settings (\n  key TEXT PRIMARY KEY,\n  value TEXT NOT NULL\n);\n`
    );
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    triggerDownload(blob, 'ByConverter_Net10_Mimari_Taslak.zip');
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'tr' ? 'ByConverter .NET 10 / WPF Çözüm Mimarisi' : 'ByConverter .NET 10 / WPF Architecture'}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Bu web çalışma alanı tarayıcıda gerçek dönüştürme motorlarını çalıştırır. Aşağıda talep edilen Windows (.NET 10 LTS + WPF + MVVM + SQLite) modüler çözüm klasör yapısı ve 10 aşamalı yol haritası yer almaktadır.'
              : 'This web workbench executes real browser-native engines. Below is the modular Windows (.NET 10 LTS + WPF + MVVM + SQLite) solution folder structure and 10-phase roadmap.'}
          </p>
        </div>

        <button
          onClick={handleDownloadBlueprintZip}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{language === 'tr' ? 'Mimari Paketi İndir (.zip)' : 'Download Blueprint (.zip)'}</span>
        </button>
      </div>

      {/* Folder Tree */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold text-slate-900 dark:border-[#1E2C45] dark:text-white">
          {language === 'tr' ? 'Proje Klasör Yapısı' : 'Solution Folder Structure'}
        </div>
        <div>
          {solutionBlueprint.map((node) => (
            <TreeRow key={node.name} node={node} depth={0} language={language} />
          ))}
        </div>
      </div>

      {/* Roadmap */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold text-slate-900 dark:border-[#1E2C45] dark:text-white">
          {language === 'tr' ? 'Proje Geliştirme Sırası (Aşama 1 – 10)' : 'Development Roadmap (Phase 1 – 10)'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1E2C45]">
              <tr>
                <th className="px-4 py-2.5 font-medium">#</th>
                <th className="px-4 py-2.5 font-medium">{language === 'tr' ? 'Aşama' : 'Phase'}</th>
                <th className="px-4 py-2.5 font-medium">{language === 'tr' ? 'Web Durumu' : 'Web Status'}</th>
                <th className="px-4 py-2.5 font-medium">{language === 'tr' ? 'Açıklama' : 'Summary'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
              {roadmapPhases.map((p) => (
                <tr key={p.phase}>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-500">{p.phase}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                    {language === 'tr' ? p.titleTr : p.titleEn}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {p.webStatus === 'ready' ? (
                      <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#10B981]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {language === 'tr' ? 'Hazır' : 'Ready'}
                      </span>
                    ) : p.webStatus === 'partial' ? (
                      <span className="inline-flex items-center gap-1 text-[#0891B2] dark:text-[#22D3EE]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {language === 'tr' ? 'Kısmi (Web)' : 'Partial (Web)'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3.5 w-3.5" /> {language === 'tr' ? 'Masaüstü' : 'Desktop'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                    {language === 'tr' ? p.summaryTr : p.summaryEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* License Notes */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Lisans ve Bağımlılık Bildirimleri' : 'License & Dependency Notices'}
        </h3>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-mono text-[11px] leading-relaxed text-slate-700 dark:bg-[#0B1120] dark:text-slate-300">
          {licenseNoticesText}
        </pre>
      </div>
    </div>
  );
};
