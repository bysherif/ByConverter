import React, { useEffect, useRef, useState } from 'react';
import { Camera, Film, Music, Download, AlertCircle, CheckCircle2, Layers } from 'lucide-react';
import { AppSettings, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { DesktopBoundaryNotice } from '../components/DesktopBoundaryNotice';
import {
  extractVideoFrame,
  extractVideoFramesZip,
  inspectVideoFile,
  VideoMetadata,
  videoToAnimatedGif,
} from '../engines/videoEngine';
import { processAudioToWav } from '../engines/audioEngine';
import {
  buildOutputFileName,
  formatBytes,
  formatDuration,
  formatMediaTime,
  generateId,
  triggerDownload,
} from '../utils/format';

interface VideoViewProps {
  language: Language;
  settings: AppSettings;
  initialFiles: File[];
  onRecordHistory: (record: HistoryRecord) => void;
}

export const VideoView: React.FC<VideoViewProps> = ({
  language,
  settings,
  initialFiles,
  onRecordHistory,
}) => {
  const t = getT(language);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [file, setFile] = useState<File | null>(initialFiles[0] || null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [meta, setMeta] = useState<VideoMetadata | null>(null);

  const [frameTime, setFrameTime] = useState(0);
  const [frameFormat, setFrameFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [frameCount, setFrameCount] = useState(6);
  const [gifDuration, setGifDuration] = useState(3);
  const [gifFps, setGifFps] = useState(6);
  const [gifWidth, setGifWidth] = useState(360);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; ms: number; url: string; type: string } | null>(null);

  useEffect(() => {
    if (initialFiles[0]) {
      setFile(initialFiles[0]);
    }
  }, [initialFiles]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      setMeta(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setError(null);
    inspectVideoFile(file)
      .then((m) => {
        setMeta(m);
        setFrameTime(Math.min(0.5, m.duration / 2 || 0));
      })
      .catch((err) => {
        setMeta(null);
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const finishResult = (blob: Blob, name: string, op: string, ext: string, start: number) => {
    const ms = performance.now() - start;
    const url = URL.createObjectURL(blob);
    setResult({ blob, name, ms, url, type: blob.type });
    if (file) {
      onRecordHistory({
        id: generateId(),
        fileName: file.name,
        outputName: name,
        category: 'video',
        operation: op,
        targetFormat: ext,
        sourceSize: file.size,
        outputSize: blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'Canvas / HTML5',
      });
    }
  };

  const handleSingleFrame = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const currentT = videoRef.current?.currentTime ?? frameTime;
      const blob = await extractVideoFrame(file, currentT, frameFormat);
      const ext = frameFormat === 'jpeg' ? 'jpg' : frameFormat;
      finishResult(blob, buildOutputFileName(file.name, ext, '_kare'), 'Video → Kare', ext, start);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMultiFrames = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const zipBlob = await extractVideoFramesZip(file, frameCount, frameFormat);
      finishResult(zipBlob, buildOutputFileName(file.name, 'zip', '_kareler'), 'Video → Kare ZIP', 'zip', start);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExtractAudio = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const res = await processAudioToWav(file, {
        trimStart: 0,
        trimEnd: 0,
        gainPercent: 100,
        normalize: false,
        channels: settings.defaultAudioChannels,
        bitDepth: 16,
        sampleRate: settings.defaultAudioSampleRate,
      });
      finishResult(res.blob, buildOutputFileName(file.name, 'wav', '_ses'), 'Video → Ses (WAV)', 'wav', start);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVideoToGif = async () => {
    if (!file) return;
    setBusy(true);
    setProgress(0);
    setError(null);
    const start = performance.now();
    try {
      const blob = await videoToAnimatedGif(
        file,
        {
          startSec: videoRef.current?.currentTime ?? frameTime,
          durationSec: gifDuration,
          fps: gifFps,
          width: gifWidth,
        },
        setProgress
      );
      finishResult(blob, buildOutputFileName(file.name, 'gif', '_anim'), 'Video → GIF', 'gif', start);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Video İnceleme ve Çıkarma Motoru' : 'Video Inspection & Extraction Engine'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'Video metadata okuma, tek/çoklu kare çıkarma, videodan ses çıkarma (WAV) ve animasyonlu GIF üretimi. '
            : 'Inspect metadata, extract frames, rip audio (WAV), and create real animated GIFs. '}
          <span className="text-[#059669] dark:text-[#10B981]">{t.common.webReadyNote}</span>
        </p>
      </div>

      <DesktopBoundaryNotice
        title={language === 'tr' ? 'FFmpeg Transcoding (H.264 / H.265 / AV1 / VP9 / MKV / AVI / WMV)' : 'FFmpeg Transcoding (H.264 / H.265 / AV1 / VP9)'}
        description={
          language === 'tr'
            ? 'Tam format/codec dönüştürme, 480p–4K profil transcoding, altyazı muxlama ve logo/filigran video render işlemleri Windows .NET 10 / FFmpeg sürümünde çalışır. Aşağıdaki araçlar tarayıcıda gerçek çıktı üretir.'
            : 'Full codec transcoding, 480p–4K encoding, subtitle muxing, and video watermarking run in the Windows .NET 10 / FFmpeg build. The tools below generate real downloadable files directly in your browser.'
        }
      />

      {!file ? (
        <DropZone
          compact
          multiple={false}
          accept="video/*"
          title={language === 'tr' ? 'Video dosyasını bırakın' : 'Drop a video file here'}
          subtitle="MP4 · WEBM · MOV · OGV · MKV"
          buttonLabel={t.common.chooseFile}
          onFilesSelected={(selected) => setFile(selected[0] || null)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Video Player & Metadata */}
          <div className="lg:col-span-7 space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-[#1E2C45]">
              {previewUrl && (
                <video
                  ref={videoRef}
                  src={previewUrl}
                  controls
                  className="max-h-[400px] w-full object-contain"
                  onTimeUpdate={(e) => setFrameTime(e.currentTarget.currentTime)}
                />
              )}
            </div>

            {meta && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
                  <div className="text-[11px] text-slate-500">{language === 'tr' ? 'Çözünürlük' : 'Resolution'}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {meta.width}×{meta.height}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
                  <div className="text-[11px] text-slate-500">{t.common.duration}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatMediaTime(meta.duration)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
                  <div className="text-[11px] text-slate-500">{language === 'tr' ? 'En/Boy' : 'Aspect'}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {meta.aspectRatio}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
                  <div className="text-[11px] text-slate-500">{t.common.size}</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatBytes(meta.fileSize)}
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setFile(null);
                setResult(null);
                setError(null);
              }}
              className="cursor-pointer text-xs font-medium text-slate-600 hover:text-[#2563EB] dark:text-slate-400 dark:hover:text-[#22D3EE]"
            >
              {language === 'tr' ? '← Farklı video seç' : '← Choose another video'}
            </button>
          </div>

          {/* Extraction Actions */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            <div className="space-y-3">
              <div className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'tr' ? 'Kare Çıkarma (Fotoğraf)' : 'Frame Extraction'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">{t.common.format}</label>
                  <select
                    value={frameFormat}
                    onChange={(e) => setFrameFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPG</option>
                    <option value="webp">WEBP</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">
                    {language === 'tr' ? 'Çoklu Kare Adedi' : 'Batch Frame Count'}
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={frameCount}
                    onChange={(e) => setFrameCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={handleSingleFrame}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{language === 'tr' ? 'Anlık Kare' : 'Grab Frame'}</span>
                </button>
                <button
                  disabled={busy}
                  onClick={handleMultiFrames}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-[#182338] disabled:opacity-50"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{frameCount} Kare ZIP</span>
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3 dark:border-[#1E2C45]">
              <div className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {language === 'tr' ? 'Video → Animasyonlu GIF' : 'Video → Animated GIF'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500">{language === 'tr' ? 'Süre (sn)' : 'Dur (s)'}</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={gifDuration}
                    onChange={(e) => setGifDuration(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">FPS</label>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={gifFps}
                    onChange={(e) => setGifFps(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">{language === 'tr' ? 'Genişlik' : 'Width'}</label>
                  <input
                    type="number"
                    min={160}
                    max={640}
                    step={20}
                    value={gifWidth}
                    onChange={(e) => setGifWidth(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
              </div>
              <button
                disabled={busy}
                onClick={handleVideoToGif}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-50"
              >
                <Film className="h-3.5 w-3.5" />
                <span>
                  {busy && progress > 0
                    ? `${t.common.processing} ${progress}%`
                    : language === 'tr'
                      ? `GIF Oluştur (${formatMediaTime(frameTime)} noktasından)`
                      : `Create GIF from ${formatMediaTime(frameTime)}`}
                </span>
              </button>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-[#1E2C45]">
              <button
                disabled={busy}
                onClick={handleExtractAudio}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#2563EB] px-4 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB]/10 dark:text-[#38BDF8] disabled:opacity-50"
              >
                <Music className="h-3.5 w-3.5" />
                <span>{language === 'tr' ? 'Videodan Ses Çıkar (WAV)' : 'Extract Audio (WAV)'}</span>
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div className="space-y-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                  <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  <span className="truncate">{result.name}</span>
                </div>
                {(result.type.startsWith('image/')) && (
                  <img
                    src={result.url}
                    alt={result.name}
                    referrerPolicy="no-referrer"
                    className="max-h-40 w-full rounded-lg object-contain bg-[#0B1120]"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                    {formatBytes(result.blob.size)} · {formatDuration(result.ms)}
                  </span>
                  <button
                    onClick={() => triggerDownload(result.blob, result.name)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.common.download}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
