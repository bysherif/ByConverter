import React, { useEffect, useState } from 'react';
import { Archive, Download, ShieldAlert, CheckCircle2, Trash2, AlertCircle, FolderOpen } from 'lucide-react';
import { AppSettings, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { DesktopBoundaryNotice } from '../components/DesktopBoundaryNotice';
import {
  ArchiveEntryInfo,
  createZipArchive,
  extractCleanZip,
  extractSingleZipEntry,
  inspectZipArchive,
} from '../engines/archiveEngine';
import { formatBytes, formatDuration, generateId, triggerDownload } from '../utils/format';

interface ArchiveViewProps {
  language: Language;
  settings: AppSettings;
  initialFiles: File[];
  onRecordHistory: (record: HistoryRecord) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  language,
  settings,
  initialFiles,
  onRecordHistory,
}) => {
  const t = getT(language);
  const [mode, setMode] = useState<'create' | 'inspect'>('create');
  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [zipName, setZipName] = useState('arsiv');
  const [zipLevel, setZipLevel] = useState(settings.defaultZipLevel);
  const [progress, setProgress] = useState(0);

  const [inspectFile, setInspectFile] = useState<File | null>(null);
  const [entries, setEntries] = useState<ArchiveEntryInfo[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; ms: number; note?: string } | null>(null);

  useEffect(() => {
    if (initialFiles[0]?.name.toLowerCase().endsWith('.zip')) {
      setMode('inspect');
      setInspectFile(initialFiles[0]);
    } else if (initialFiles.length > 0) {
      setMode('create');
      setPackFiles((prev) => [...prev, ...initialFiles]);
    }
  }, [initialFiles]);

  useEffect(() => {
    if (!inspectFile) {
      setEntries([]);
      return;
    }
    setError(null);
    inspectZipArchive(inspectFile)
      .then(setEntries)
      .catch((err) => {
        setEntries([]);
        setError(err instanceof Error ? err.message : String(err));
      });
  }, [inspectFile]);

  const handleCreateZip = async () => {
    if (packFiles.length === 0) return;
    setBusy(true);
    setProgress(0);
    setError(null);
    const start = performance.now();
    try {
      const blob = await createZipArchive(packFiles, zipLevel, (p) => setProgress(Math.round(p)));
      const ms = performance.now() - start;
      const safeName = `${zipName.replace(/[^a-zA-Z0-9ğüşöçıİĞÜŞÖÇ_-]/g, '_') || 'arsiv'}.zip`;
      setResult({ blob, name: safeName, ms });
      onRecordHistory({
        id: generateId(),
        fileName: `${packFiles.length} files`,
        outputName: safeName,
        category: 'archive',
        operation: `ZIP Oluştur (Lv ${zipLevel})`,
        targetFormat: 'zip',
        sourceSize: packFiles.reduce((s, f) => s + f.size, 0),
        outputSize: blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'JSZip DEFLATE',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCleanExtract = async () => {
    if (!inspectFile) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const res = await extractCleanZip(inspectFile);
      const ms = performance.now() - start;
      const name = inspectFile.name.replace(/\.zip$/i, '') + '_guvenli.zip';
      setResult({
        blob: res.blob,
        name,
        ms,
        note: `${res.extracted} temiz dosya · ${res.skipped} engellenen şüpheli yol`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const suspiciousCount = entries.filter((e) => e.suspicious).length;

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Arşiv Merkezi (ZIP & Path Traversal Koruması)' : 'Archive Center (ZIP & Zip-Slip Guard)'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'Sıkıştırma seviyeli ZIP oluşturma, arşiv içi önizleme ve güvenli dosya çıkarma.'
            : 'Create ZIP archives with compression control, preview contents, and safely extract entries.'}
        </p>
      </div>

      <DesktopBoundaryNotice
        title={language === 'tr' ? '7Z / TAR / GZ / Şifreli RAR Desteği' : '7Z / TAR / GZ / Password RAR Support'}
        description={
          language === 'tr'
            ? '7-Zip entegrasyonu ile 7Z/TAR/GZ/parolalı arşivler Windows .NET 10 sürümünde çalışır. RAR oluşturma yalnızca lisans ve araç desteği uygunsa etkinleştirilir.'
            : '7Z, TAR, GZ, and encrypted archives run via 7-Zip in the Windows .NET 10 build. RAR creation is enabled only when licensed tooling is present.'
        }
      />

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <button
          onClick={() => {
            setMode('create');
            setError(null);
            setResult(null);
          }}
          className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold ${
            mode === 'create' ? 'bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {language === 'tr' ? 'ZIP Oluştur' : 'Create ZIP'}
        </button>
        <button
          onClick={() => {
            setMode('inspect');
            setError(null);
            setResult(null);
          }}
          className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold ${
            mode === 'inspect' ? 'bg-[#2563EB] text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {language === 'tr' ? 'ZIP İncele / Çıkar' : 'Inspect / Extract ZIP'}
        </button>
      </div>

      {mode === 'create' ? (
        <div className="space-y-4">
          <DropZone
            compact
            title={language === 'tr' ? 'Arşivlenecek dosyaları bırakın' : 'Drop files to archive'}
            subtitle={language === 'tr' ? 'Her tür dosya desteklenir' : 'Any file type supported'}
            buttonLabel={t.common.addFiles}
            onFilesSelected={(selected) => setPackFiles((prev) => [...prev, ...selected])}
          />

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'tr' ? 'Arşiv Adı' : 'Archive Name'}
                </label>
                <div className="mt-1 flex items-center">
                  <input
                    type="text"
                    value={zipName}
                    onChange={(e) => setZipName(e.target.value)}
                    className="w-full rounded-l-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                  <span className="rounded-r-lg border border-l-0 border-slate-200 bg-slate-100 px-3 py-2 text-xs font-mono text-slate-600 dark:border-[#243450] dark:bg-[#182338] dark:text-slate-300">
                    .zip
                  </span>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {language === 'tr' ? 'Sıkıştırma Seviyesi' : 'Compression Level'}
                  </span>
                  <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#22D3EE]">
                    {zipLevel === 0 ? 'Depola (0)' : `DEFLATE ${zipLevel}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={9}
                  value={zipLevel}
                  onChange={(e) => setZipLevel(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>
            </div>

            {packFiles.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100 dark:divide-[#1E2C45]/70 dark:border-[#1E2C45]">
                {packFiles.map((f, idx) => (
                  <li key={`${f.name}_${idx}`} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="truncate font-medium text-slate-900 dark:text-white">{f.name}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-slate-500">{formatBytes(f.size)}</span>
                      <button
                        onClick={() => setPackFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="cursor-pointer text-slate-400 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {packFiles.length} {language === 'tr' ? 'dosya' : 'files'} ·{' '}
                {formatBytes(packFiles.reduce((s, f) => s + f.size, 0))}
              </span>
              <button
                disabled={busy || packFiles.length === 0}
                onClick={handleCreateZip}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{busy ? `${progress}%` : language === 'tr' ? 'ZIP Oluştur' : 'Create ZIP'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <DropZone
            compact
            multiple={false}
            accept=".zip,application/zip"
            title={language === 'tr' ? 'İncelenecek ZIP dosyasını seçin' : 'Select a ZIP archive to inspect'}
            subtitle="ZIP"
            buttonLabel={t.common.chooseFile}
            onFilesSelected={(selected) => setInspectFile(selected[0] || null)}
          />

          {inspectFile && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-[#1E2C45] dark:bg-[#131C2E]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-[#1E2C45]">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE] shrink-0" />
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {inspectFile.name}
                  </span>
                  <span className="font-mono text-xs text-slate-500">({entries.length})</span>
                </div>
                <button
                  disabled={busy || entries.length === 0}
                  onClick={handleCleanExtract}
                  className="cursor-pointer rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
                >
                  {language === 'tr' ? 'Güvenli Temiz ZIP İndir' : 'Download Sanitized ZIP'}
                </button>
              </div>

              {suspiciousCount > 0 && (
                <div className="flex items-center gap-2 border-b border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    {suspiciousCount}{' '}
                    {language === 'tr'
                      ? 'adet Path Traversal (Zip Slip) riski taşıyan yol tespit edildi!'
                      : 'suspicious path-traversal (Zip Slip) entries detected!'}
                  </span>
                </div>
              )}

              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 dark:bg-[#0D1526] dark:border-[#1E2C45]">
                    <tr>
                      <th className="px-4 py-2 font-medium">{language === 'tr' ? 'Dosya Yolu' : 'Path'}</th>
                      <th className="px-4 py-2 font-medium text-right">{t.common.size}</th>
                      <th className="px-4 py-2 font-medium text-right">{language === 'tr' ? 'İşlem' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                    {entries.map((entry) => (
                      <tr key={entry.path} className="hover:bg-slate-50 dark:hover:bg-[#182338]">
                        <td className="px-4 py-2 font-mono text-slate-800 dark:text-slate-200">
                          <span className="inline-flex items-center gap-1.5">
                            {entry.suspicious && <ShieldAlert className="h-3.5 w-3.5 text-[#EF4444]" />}
                            <span className="break-all">{entry.path}</span>
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-500">
                          {entry.isDir ? '—' : formatBytes(entry.size)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {!entry.isDir && (
                            <button
                              onClick={async () => {
                                const { blob, safeName } = await extractSingleZipEntry(inspectFile, entry.path);
                                triggerDownload(blob, safeName);
                              }}
                              className="cursor-pointer font-semibold text-[#2563EB] hover:underline dark:text-[#22D3EE]"
                            >
                              {t.common.download}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3.5 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              <span>{result.name}</span>
            </div>
            <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {formatBytes(result.blob.size)} · {formatDuration(result.ms)} {result.note ? `· ${result.note}` : ''}
            </div>
          </div>
          <button
            onClick={() => triggerDownload(result.blob, result.name)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.common.download}</span>
          </button>
        </div>
      )}
    </div>
  );
};
