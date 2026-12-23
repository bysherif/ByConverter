import React, { useEffect, useRef, useState } from 'react';
import {
  MonitorPlay,
  Square,
  Download,
  Cpu,
  RefreshCw,
  Film,
  CheckCircle2,
  AlertCircle,
  Disc3,
  Subtitles,
} from 'lucide-react';
import { AppSettings, GpuInfo, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { imagesToAnimatedGif } from '../engines/videoEngine';
import { formatBytes, formatDuration, formatMediaTime, generateId, triggerDownload } from '../utils/format';

interface ToolsViewProps {
  language: Language;
  settings: AppSettings;
  gpuInfo: GpuInfo | null;
  onRefreshGpu: () => void;
  onRecordHistory: (record: HistoryRecord) => void;
}

export const ToolsView: React.FC<ToolsViewProps> = ({
  language,
  settings,
  gpuInfo,
  onRefreshGpu,
  onRecordHistory,
}) => {
  const t = getT(language);

  // Screen Recorder state
  const [recActive, setRecActive] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recIncludeAudio, setRecIncludeAudio] = useState(true);
  const [recFps, setRecFps] = useState<30 | 60>(30);
  const [recError, setRecError] = useState<string | null>(null);
  const [recBlob, setRecBlob] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Image -> GIF Maker state
  const [gifFiles, setGifFiles] = useState<File[]>([]);
  const [gifDelay, setGifDelay] = useState(350);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifBusy, setGifBusy] = useState(false);
  const [gifError, setGifError] = useState<string | null>(null);
  const [gifOut, setGifOut] = useState<{ blob: Blob; url: string; name: string; ms: number } | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    setRecError(null);
    setRecBlob(null);
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error(
          language === 'tr'
            ? 'Bu tarayıcı ekran kaydını (getDisplayMedia) desteklemiyor.'
            : 'Screen recording (getDisplayMedia) is not supported in this browser.'
        );
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: recFps },
        audio: recIncludeAudio,
      });

      const mimeOptions = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const chosenMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(stream, chosenMime ? { mimeType: chosenMime } : undefined);
      chunksRef.current = [];
      setRecSeconds(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: chosenMime || 'video/webm' });
        const name = `ekran_kaydi_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.webm`;
        const url = URL.createObjectURL(blob);
        setRecBlob({ blob, url, name });
        setRecActive(false);
        onRecordHistory({
          id: generateId(),
          fileName: 'Ekran Kaydı',
          outputName: name,
          category: 'video',
          operation: 'Screen Recorder',
          targetFormat: 'webm',
          sourceSize: 0,
          outputSize: blob.size,
          durationMs: recSeconds * 1000,
          status: 'completed',
          timestamp: Date.now(),
          gpuMode: 'MediaRecorder',
        });
      };

      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      });

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecActive(true);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : String(err));
      setRecActive(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleBuildGif = async () => {
    if (gifFiles.length === 0) return;
    setGifBusy(true);
    setGifError(null);
    const start = performance.now();
    try {
      const blob = await imagesToAnimatedGif(gifFiles, gifWidth, gifDelay);
      const ms = performance.now() - start;
      const name = `animasyon${settings.outputSuffix}.gif`;
      setGifOut({ blob, url: URL.createObjectURL(blob), name, ms });
      onRecordHistory({
        id: generateId(),
        fileName: `${gifFiles.length} images`,
        outputName: name,
        category: 'image',
        operation: 'Image → GIF',
        targetFormat: 'gif',
        sourceSize: gifFiles.reduce((s, f) => s + f.size, 0),
        outputSize: blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'Canvas GIF89a',
      });
    } catch (err) {
      setGifError(err instanceof Error ? err.message : String(err));
    } finally {
      setGifBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Gelişmiş Medya Araçları ve GPU Algılama' : 'Advanced Media Tools & GPU Detection'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'Gerçek ekran kaydedici, görsellerden animasyonlu GIF oluşturucu ve canlı donanım / WebCodecs algılama.'
            : 'Live screen recorder, animated GIF maker from images, and real hardware / WebCodecs detection.'}
        </p>
      </div>

      {/* Screen Recorder + GIF Maker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Screen Recorder */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div className="flex items-center gap-2.5">
            <MonitorPlay className="h-5 w-5 text-[#2563EB] dark:text-[#22D3EE]" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {language === 'tr' ? 'Ekran Kaydedici (WebM)' : 'Screen Recorder (WebM)'}
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Ekranınızı, pencerenizi veya tarayıcı sekmenizi seçtiğiniz FPS ve ses kaynağı ile kaydedip indirin.'
              : 'Record your screen, window, or browser tab with selectable FPS and audio, exported as WebM.'}
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={recIncludeAudio}
                onChange={(e) => setRecIncludeAudio(e.target.checked)}
                disabled={recActive}
                className="accent-[#2563EB]"
              />
              {language === 'tr' ? 'Ses dahil et' : 'Include audio'}
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">FPS:</span>
              {([30, 60] as const).map((f) => (
                <button
                  key={f}
                  disabled={recActive}
                  onClick={() => setRecFps(f)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-xs border ${
                    recFps === f
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 dark:border-[#243450] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!recActive ? (
              <button
                onClick={startRecording}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <MonitorPlay className="h-4 w-4" />
                <span>{language === 'tr' ? 'Kaydı Başlat' : 'Start Recording'}</span>
              </button>
            ) : (
              <button
                onClick={stopRecording}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626]"
              >
                <Square className="h-3.5 w-3.5" />
                <span>
                  {language === 'tr' ? 'Kaydı Durdur' : 'Stop'} ({formatMediaTime(recSeconds)})
                </span>
              </button>
            )}
          </div>

          {recError && (
            <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{recError}</span>
            </div>
          )}

          {recBlob && (
            <div className="space-y-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-3.5">
              <video src={recBlob.url} controls className="max-h-44 w-full rounded-lg bg-black" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                  {recBlob.name} · {formatBytes(recBlob.blob.size)}
                </span>
                <button
                  onClick={() => triggerDownload(recBlob.blob, recBlob.name)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.common.download}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Image -> GIF Maker */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-[#0891B2] dark:text-[#22D3EE]" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {language === 'tr' ? 'Görsel → Animasyonlu GIF' : 'Images → Animated GIF'}
            </h3>
          </div>

          <DropZone
            compact
            accept="image/*"
            title={language === 'tr' ? 'GIF karelerini seçin' : 'Select GIF frames'}
            subtitle="PNG · JPG · WEBP"
            buttonLabel={t.common.addFiles}
            onFilesSelected={(selected) => setGifFiles((prev) => [...prev, ...selected])}
          />

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-500">{language === 'tr' ? 'Kare Gecikmesi (ms)' : 'Frame Delay (ms)'}</label>
              <input
                type="number"
                min={80}
                max={2000}
                step={20}
                value={gifDelay}
                onChange={(e) => setGifDelay(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
              />
            </div>
            <div>
              <label className="text-slate-500">{language === 'tr' ? 'Genişlik (px)' : 'Width (px)'}</label>
              <input
                type="number"
                min={160}
                max={800}
                step={20}
                value={gifWidth}
                onChange={(e) => setGifWidth(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-slate-500">
              {gifFiles.length} {language === 'tr' ? 'kare seçili' : 'frames staged'}
            </span>
            <div className="flex items-center gap-2">
              {gifFiles.length > 0 && (
                <button onClick={() => setGifFiles([])} className="cursor-pointer text-xs text-slate-500 hover:text-[#DC2626]">
                  {t.common.clear}
                </button>
              )}
              <button
                disabled={gifBusy || gifFiles.length === 0}
                onClick={handleBuildGif}
                className="cursor-pointer rounded-lg bg-[#0891B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E7490] disabled:opacity-50"
              >
                {gifBusy ? t.common.processing : language === 'tr' ? 'GIF Oluştur' : 'Build GIF'}
              </button>
            </div>
          </div>

          {gifError && (
            <div className="text-xs text-[#DC2626] dark:text-[#FCA5A5]">{gifError}</div>
          )}

          {gifOut && (
            <div className="space-y-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-3.5">
              <img
                src={gifOut.url}
                alt="GIF output"
                referrerPolicy="no-referrer"
                className="max-h-48 w-full rounded-lg object-contain bg-[#0B1120]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                  {gifOut.name} · {formatBytes(gifOut.blob.size)} · {formatDuration(gifOut.ms)}
                </span>
                <button
                  onClick={() => triggerDownload(gifOut.blob, gifOut.name)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.common.download}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* GPU Detection Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-[#2563EB] dark:text-[#22D3EE]" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.gpu.title}
            </h3>
          </div>
          <button
            onClick={onRefreshGpu}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{language === 'tr' ? 'Yeniden Tara' : 'Re-scan'}</span>
          </button>
        </div>

        {gpuInfo && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-[#0B1120]">
                <div className="text-slate-500">GPU Renderer</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white truncate" title={gpuInfo.renderer}>
                  {gpuInfo.renderer}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-[#0B1120]">
                <div className="text-slate-500">{language === 'tr' ? 'Algılanan Üretici' : 'Detected Vendor'}</div>
                <div className="mt-0.5 font-mono font-semibold text-[#2563EB] dark:text-[#22D3EE]">
                  {gpuInfo.detectedBrand.toUpperCase()}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-[#0B1120]">
                <div className="text-slate-500">CPU Çekirdek / Bellek</div>
                <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {gpuInfo.cpuCores} core {gpuInfo.deviceMemoryGb ? `· ${gpuInfo.deviceMemoryGb} GB` : ''}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 dark:bg-[#0B1120]">
                <div className="text-slate-500">Fallback</div>
                <div className="mt-0.5 font-semibold text-[#059669] dark:text-[#10B981]">
                  {gpuInfo.fallbackActive ? 'CPU Fallback Aktif' : 'HW Hızlandırma Hazır'}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1E2C45]">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Codec</th>
                    <th className="py-2 pr-4 font-medium">Profil</th>
                    <th className="py-2 pr-4 font-medium">{language === 'tr' ? 'Destek' : 'Support'}</th>
                    <th className="py-2 font-medium">{language === 'tr' ? 'Donanım Hızlandırma' : 'HW Acceleration'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                  {gpuInfo.supportedCodecs.map((c) => (
                    <tr key={c.codec}>
                      <td className="py-2 pr-4 font-medium text-slate-900 dark:text-white">{c.label}</td>
                      <td className="py-2 pr-4 font-mono text-slate-500">{c.codec}</td>
                      <td className="py-2 pr-4">
                        <span className={c.supported ? 'text-[#059669] dark:text-[#10B981]' : 'text-slate-500'}>
                          {c.supported ? (language === 'tr' ? 'Destekleniyor' : 'Supported') : (language === 'tr' ? 'Yok (CPU/FFmpeg)' : 'N/A (FFmpeg)')}
                        </span>
                      </td>
                      <td className="py-2">
                        {c.hardwareAccelerated ? (
                          <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#10B981]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> HW
                          </span>
                        ) : (
                          <span className="text-slate-500">CPU</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
              {gpuInfo.notes.map((n, i) => (
                <li key={i}>• {n}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Desktop-only modules transparency cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <Disc3 className="h-4 w-4 text-slate-500" />
              DVD Ripper
            </span>
            <span className="text-[11px] font-medium text-slate-500">{t.common.desktopOnlyNote}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Optik sürücü erişimi ve donanım kontrolü gerektirdiği için Windows .NET 10 sürümünde etkinleşir.'
              : 'Requires optical drive access and hardware checks; enabled in the Windows .NET 10 build.'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
              <Subtitles className="h-4 w-4 text-slate-500" />
              {language === 'tr' ? 'Altyazı Muxer / Çıkarıcı & Metadata' : 'Subtitle Muxer / Extractor & Metadata'}
            </span>
            <span className="text-[11px] font-medium text-slate-500">{t.common.desktopOnlyNote}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'MKV/MP4 SRT/ASS gömme ve çıkarma işlemleri FFmpeg CLI motoruyla Windows sürümünde çalışır.'
              : 'MKV/MP4 SRT/ASS muxing and extraction run via the FFmpeg CLI engine in the Windows build.'}
          </p>
        </div>
      </section>
    </div>
  );
};
