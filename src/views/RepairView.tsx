import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { FileInspectionReport, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { inspectFileIntegrity } from '../engines/repairEngine';
import { formatBytes } from '../utils/format';

interface RepairViewProps {
  language: Language;
}

export const RepairView: React.FC<RepairViewProps> = ({ language }) => {
  const t = getT(language);
  const [reports, setReports] = useState<FileInspectionReport[]>([]);
  const [busy, setBusy] = useState(false);

  const handleAnalyze = async (files: File[]) => {
    setBusy(true);
    try {
      const next: FileInspectionReport[] = [];
      for (const f of files) {
        next.push(await inspectFileIntegrity(f));
      }
      setReports((prev) => [...next, ...prev]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Dosya Bütünlük Analizi ve Onarma Raporu' : 'File Integrity Analysis & Repair Report'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'Gerçek ikili başlık (magic bytes), uzantı uyuşmazlığı, sıfır blok ve PDF kapanış kontrolü. Onarım garantisi verilmez; bulunan veriler şeffafça raporlanır.'
            : 'Real magic-byte inspection, extension mismatch detection, null-byte scan, and PDF EOF check. Findings are reported honestly without false repair guarantees.'}
        </p>
      </div>

      <DropZone
        compact
        title={language === 'tr' ? 'Analiz edilecek dosyaları bırakın' : 'Drop files to inspect'}
        subtitle="MP4 · MKV · AVI · MP3 · WAV · PNG · JPG · PDF · ZIP · RAR · 7Z"
        buttonLabel={busy ? t.common.processing : t.common.addFiles}
        onFilesSelected={handleAnalyze}
      />

      {reports.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setReports([])}
              className="cursor-pointer text-xs text-slate-500 hover:text-[#DC2626]"
            >
              {language === 'tr' ? 'Raporları Temizle' : 'Clear Reports'}
            </button>
          </div>
          {reports.map((rep, i) => (
            <div
              key={`${rep.fileName}_${i}`}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck
                    className={`h-5 w-5 shrink-0 ${
                      rep.isSuspicious || rep.isEmpty
                        ? 'text-[#EF4444]'
                        : rep.warnings.length > 0
                          ? 'text-amber-500'
                          : 'text-[#10B981]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {rep.fileName}
                    </div>
                    <div className="font-mono text-xs tabular-nums text-slate-500">
                      {formatBytes(rep.size)} · .{rep.extension} → {rep.detectedFormat}
                    </div>
                  </div>
                </div>
                <div className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-[11px] text-slate-700 dark:bg-[#0B1120] dark:text-[#22D3EE]">
                  {rep.headerHex || '—'}
                </div>
              </div>

              {rep.warnings.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                  {rep.warnings.map((w, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {rep.findings.map((f, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-4 py-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">{f.check}</span>
                    <span className="flex items-center gap-1.5 text-right text-slate-600 dark:text-slate-400">
                      {f.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                      )}
                      <span>{f.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:bg-[#0B1120] dark:text-slate-300">
                <strong>{language === 'tr' ? 'Öneri:' : 'Recommendation:'}</strong> {rep.recoveryRecommendation}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
