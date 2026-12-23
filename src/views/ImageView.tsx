import React, { useEffect, useState } from 'react';
import {
  Download,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Play,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { AppSettings, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { convertImage, inspectImageFile, OutputImageFormat } from '../engines/imageEngine';
import {
  buildOutputFileName,
  formatBytes,
  formatDuration,
  generateId,
  percentSaved,
  triggerDownload,
} from '../utils/format';

interface ImageViewProps {
  language: Language;
  settings: AppSettings;
  initialFiles: File[];
  onRecordHistory: (record: HistoryRecord) => void;
}

interface ImageResultItem {
  id: string;
  sourceName: string;
  sourceSize: number;
  outputName: string;
  outputSize: number;
  width: number;
  height: number;
  durationMs: number;
  url: string;
  blob: Blob;
  status: 'completed' | 'failed';
  error?: string;
}

export const ImageView: React.FC<ImageViewProps> = ({
  language,
  settings,
  initialFiles,
  onRecordHistory,
}) => {
  const t = getT(language);
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [dims, setDims] = useState<Record<string, { width: number; height: number }>>({});

  const [format, setFormat] = useState<OutputImageFormat>(settings.defaultImageFormat);
  const [quality, setQuality] = useState<number>(settings.defaultImageQuality);
  const [resizeW, setResizeW] = useState<string>('');
  const [resizeH, setResizeH] = useState<string>('');
  const [keepAspect, setKeepAspect] = useState(true);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [preserveAlpha, setPreserveAlpha] = useState(settings.preserveTransparency);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkOpacity, setWatermarkOpacity] = useState(55);
  const [cropPercent, setCropPercent] = useState(0);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<ImageResultItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setFiles((prev) => {
        const names = new Set(prev.map((f) => f.name + f.size));
        const next = initialFiles.filter((f) => !names.has(f.name + f.size));
        return [...prev, ...next];
      });
    }
  }, [initialFiles]);

  useEffect(() => {
    files.forEach((f) => {
      const key = `${f.name}_${f.size}`;
      if (!dims[key]) {
        inspectImageFile(f)
          .then((info) => {
            setDims((prev) => ({ ...prev, [key]: { width: info.width, height: info.height } }));
          })
          .catch(() => {});
      }
    });
  }, [files, dims]);

  const handleConvertAll = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    setProgress(0);

    const newResults: ImageResultItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const start = performance.now();
      const outName = buildOutputFileName(f.name, format === 'jpeg' ? 'jpg' : format, settings.outputSuffix);
      try {
        const res = await convertImage(f, {
          format,
          quality: quality / 100,
          width: resizeW ? Number(resizeW) : undefined,
          height: resizeH ? Number(resizeH) : undefined,
          keepAspect,
          rotate,
          flipHorizontal: flipH,
          flipVertical: flipV,
          preserveTransparency: preserveAlpha,
          backgroundColor: bgColor,
          watermarkText,
          watermarkOpacity: watermarkOpacity / 100,
          cropPercent,
        });
        const durationMs = performance.now() - start;
        const url = URL.createObjectURL(res.blob);
        newResults.push({
          id: generateId(),
          sourceName: f.name,
          sourceSize: f.size,
          outputName: outName,
          outputSize: res.blob.size,
          width: res.width,
          height: res.height,
          durationMs,
          url,
          blob: res.blob,
          status: 'completed',
        });
        onRecordHistory({
          id: generateId(),
          fileName: f.name,
          outputName: outName,
          category: 'image',
          operation: language === 'tr' ? 'Görsel Dönüştürme' : 'Image Conversion',
          targetFormat: format,
          sourceSize: f.size,
          outputSize: res.blob.size,
          durationMs,
          status: 'completed',
          timestamp: Date.now(),
          gpuMode: 'Canvas 2D',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        newResults.push({
          id: generateId(),
          sourceName: f.name,
          sourceSize: f.size,
          outputName: outName,
          outputSize: 0,
          width: 0,
          height: 0,
          durationMs: performance.now() - start,
          url: '',
          blob: new Blob(),
          status: 'failed',
          error: msg,
        });
        setError(msg);
      }
      setProgress(Math.round(((i + 1) / files.length) * 100));
    }
    setResults((prev) => [...newResults, ...prev]);
    setBusy(false);
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {language === 'tr' ? 'Görsel Dönüştürme ve Sıkıştırma Motoru' : 'Image Conversion & Compression Engine'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'PNG, JPG, WEBP, BMP ve ICO dönüşümü; boyutlandırma, kırpma, döndürme ve filigran. '
              : 'PNG, JPG, WEBP, BMP, and ICO conversion with resize, crop, rotate, and watermark. '}
            <span className="text-[#059669] dark:text-[#10B981]">{t.common.webReadyNote}</span>
          </p>
        </div>
      </div>

      <DropZone
        compact
        accept="image/*"
        title={language === 'tr' ? 'Görselleri buraya bırakın (toplu destekli)' : 'Drop images here (batch supported)'}
        subtitle="JPG · PNG · WEBP · BMP · GIF · TIFF · ICO · SVG"
        buttonLabel={t.common.addFiles}
        onFilesSelected={(selected) => setFiles((prev) => [...prev, ...selected])}
      />

      {/* Settings & Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              {language === 'tr' ? 'Çıktı Formatı' : 'Output Format'}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {(['webp', 'jpeg', 'png', 'bmp', 'ico'] as OutputImageFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setFormat(fmt)}
                  className={`cursor-pointer rounded-lg py-2 text-xs font-mono font-semibold uppercase border ${
                    format === fmt
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300 dark:hover:bg-[#182338]'
                  }`}
                >
                  {fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {(format === 'jpeg' || format === 'webp') && (
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'tr' ? 'Kalite / Sıkıştırma' : 'Quality / Compression'}
                </span>
                <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#22D3EE]">{quality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[#2563EB]"
              />
            </div>
          )}

          {/* Resize */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {language === 'tr' ? 'Yeniden Boyutlandır (px)' : 'Resize (px)'}
              </span>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepAspect}
                  onChange={(e) => setKeepAspect(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                {language === 'tr' ? 'Oranı koru' : 'Lock ratio'}
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={16}
                placeholder={language === 'tr' ? 'Genişlik (otomatik)' : 'Width (auto)'}
                value={resizeW}
                onChange={(e) => setResizeW(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="number"
                min={16}
                placeholder={language === 'tr' ? 'Yükseklik (otomatik)' : 'Height (auto)'}
                value={resizeH}
                onChange={(e) => setResizeH(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Crop */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {language === 'tr' ? 'Kenardan Kırpma (%)' : 'Edge Crop (%)'}
              </span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">{cropPercent}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              value={cropPercent}
              onChange={(e) => setCropPercent(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
          </div>

          {/* Rotate & Flip */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {language === 'tr' ? 'Döndürme ve Çevirme' : 'Rotate & Flip'}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setRotate((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-[#182338]"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>{rotate}°</span>
              </button>
              <button
                onClick={() => setFlipH((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  flipH
                    ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#38BDF8]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200'
                }`}
              >
                <FlipHorizontal className="h-3.5 w-3.5" />
                <span>{language === 'tr' ? 'Yatay' : 'Flip H'}</span>
              </button>
              <button
                onClick={() => setFlipV((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  flipV
                    ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#38BDF8]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200'
                }`}
              >
                <FlipVertical className="h-3.5 w-3.5" />
                <span>{language === 'tr' ? 'Dikey' : 'Flip V'}</span>
              </button>
            </div>
          </div>

          {/* Transparency & Watermark */}
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-[#1E2C45]">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveAlpha}
                  onChange={(e) => setPreserveAlpha(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                {language === 'tr' ? 'Şeffaflığı koru' : 'Preserve transparency'}
              </label>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                title={language === 'tr' ? 'Arka plan rengi' : 'Background color'}
                className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-transparent dark:border-[#243450]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {language === 'tr' ? 'Metin Filigranı (isteğe bağlı)' : 'Text Watermark (optional)'}
              </label>
              <input
                type="text"
                placeholder="Örn: © ByConverter"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white focus:border-[#2563EB] focus:outline-none"
              />
              {watermarkText && (
                <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500">
                  <span>{language === 'tr' ? 'Opaklık' : 'Opacity'}</span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="flex-1 accent-[#2563EB]"
                  />
                  <span className="font-mono tabular-nums">{watermarkOpacity}%</span>
                </div>
              )}
            </div>
          </div>

          <button
            disabled={busy || files.length === 0}
            onClick={handleConvertAll}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Play className="h-4 w-4" />
            <span>
              {busy
                ? `${t.common.processing} ${progress}%`
                : `${t.common.process} (${files.length})`}
            </span>
          </button>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* File List & Results */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E2C45]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'tr' ? 'Seçilen Görseller' : 'Selected Images'} ({files.length})
              </h3>
              {files.length > 0 && (
                <button
                  onClick={() => setFiles([])}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-slate-500 hover:text-[#DC2626] dark:text-slate-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.common.clear}
                </button>
              )}
            </div>
            {files.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {t.common.noFilesYet}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {files.map((f, idx) => {
                  const key = `${f.name}_${f.size}`;
                  const d = dims[key];
                  return (
                    <li key={`${key}_${idx}`} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {f.name}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatBytes(f.size)} {d ? `· ${d.width}×${d.height} px` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:text-[#DC2626]"
                        aria-label={t.common.remove}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Results */}
          {results.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-[#1E2C45] dark:bg-[#131C2E]">
              <div className="border-b border-slate-200 px-4 py-3 dark:border-[#1E2C45] flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {language === 'tr' ? 'Dönüştürülen Çıktılar' : 'Converted Outputs'} ({results.length})
                </h3>
                <button
                  onClick={() => setResults([])}
                  className="cursor-pointer text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  {t.common.clear}
                </button>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {results.map((r) => (
                  <li key={r.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3">
                    {r.status === 'completed' && r.url ? (
                      <img
                        src={r.url}
                        alt={r.outputName}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-[#243450]"
                      />
                    ) : (
                      <AlertCircle className="h-5 w-5 shrink-0 text-[#EF4444]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {r.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />}
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {r.outputName}
                        </span>
                      </div>
                      {r.status === 'completed' ? (
                        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatBytes(r.sourceSize)} → {formatBytes(r.outputSize)} ·{' '}
                          <span className="text-[#059669] dark:text-[#10B981]">
                            {percentSaved(r.sourceSize, r.outputSize)}
                          </span>{' '}
                          · {r.width}×{r.height} · {formatDuration(r.durationMs)}
                        </div>
                      ) : (
                        <div className="text-xs text-[#DC2626] dark:text-[#FCA5A5]">{r.error}</div>
                      )}
                    </div>
                    {r.status === 'completed' && (
                      <button
                        onClick={() => triggerDownload(r.blob, r.outputName)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t.common.download}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
