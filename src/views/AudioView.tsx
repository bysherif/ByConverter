import React, { useEffect, useState } from 'react';
import { Play, Download, Merge, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { AppSettings, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { DesktopBoundaryNotice } from '../components/DesktopBoundaryNotice';
import {
  AudioInfo,
  decodeAudioMetadata,
  mergeAudioFilesToWav,
  processAudioToWav,
} from '../engines/audioEngine';
import {
  buildOutputFileName,
  formatBytes,
  formatDuration,
  formatMediaTime,
  generateId,
  triggerDownload,
} from '../utils/format';

interface AudioViewProps {
  language: Language;
  settings: AppSettings;
  initialFiles: File[];
  onRecordHistory: (record: HistoryRecord) => void;
}

export const AudioView: React.FC<AudioViewProps> = ({
  language,
  settings,
  initialFiles,
  onRecordHistory,
}) => {
  const t = getT(language);
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [info, setInfo] = useState<AudioInfo | null>(null);

  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [gainPercent, setGainPercent] = useState(100);
  const [normalize, setNormalize] = useState(true);
  const [channels, setChannels] = useState<1 | 2>(settings.defaultAudioChannels);
  const [sampleRate, setSampleRate] = useState<22050 | 44100 | 48000>(settings.defaultAudioSampleRate);
  const [bitDepth, setBitDepth] = useState<16 | 24>(16);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{ blob: Blob; name: string; duration: number; ms: number; srcSize: number } | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      setFiles((prev) => {
        const names = new Set(prev.map((f) => f.name + f.size));
        return [...prev, ...initialFiles.filter((f) => !names.has(f.name + f.size))];
      });
    }
  }, [initialFiles]);

  const activeFile = files[selectedIdx];

  useEffect(() => {
    let cancelled = false;
    if (!activeFile) {
      setInfo(null);
      return;
    }
    setError(null);
    decodeAudioMetadata(activeFile)
      .then((res) => {
        if (cancelled) return;
        setInfo(res);
        setTrimStart(0);
        setTrimEnd(Number(res.duration.toFixed(2)));
      })
      .catch((err) => {
        if (cancelled) return;
        setInfo(null);
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const handleProcessSingle = async () => {
    if (!activeFile) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const res = await processAudioToWav(activeFile, {
        trimStart,
        trimEnd,
        gainPercent,
        normalize,
        channels,
        bitDepth,
        sampleRate,
      });
      const ms = performance.now() - start;
      const outName = buildOutputFileName(activeFile.name, 'wav', settings.outputSuffix);
      setOutput({ blob: res.blob, name: outName, duration: res.duration, ms, srcSize: activeFile.size });
      onRecordHistory({
        id: generateId(),
        fileName: activeFile.name,
        outputName: outName,
        category: 'audio',
        operation: language === 'tr' ? 'Ses İşleme (WAV)' : 'Audio Processing (WAV)',
        targetFormat: 'wav',
        sourceSize: activeFile.size,
        outputSize: res.blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'Web Audio CPU',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async () => {
    if (files.length < 2) return;
    setBusy(true);
    setError(null);
    const start = performance.now();
    try {
      const res = await mergeAudioFilesToWav(
        files,
        sampleRate === 22050 ? 44100 : sampleRate,
        channels,
        bitDepth
      );
      const ms = performance.now() - start;
      const totalSrc = files.reduce((s, f) => s + f.size, 0);
      const outName = `birlesik_ses${settings.outputSuffix}.wav`;
      setOutput({ blob: res.blob, name: outName, duration: res.duration, ms, srcSize: totalSrc });
      onRecordHistory({
        id: generateId(),
        fileName: `${files.length} audio files`,
        outputName: outName,
        category: 'audio',
        operation: language === 'tr' ? 'Ses Birleştirme' : 'Audio Merge',
        targetFormat: 'wav',
        sourceSize: totalSrc,
        outputSize: res.blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'Web Audio CPU',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-surface-enter">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Ses İşleme ve WAV Dönüştürme Motoru' : 'Audio Processing & WAV Engine'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'Ses kesme, birleştirme, seviye ayarlama, peak normalizasyon, Mono/Stereo dönüşüm ve videodan ses çıkarma. '
            : 'Trim, merge, gain adjustment, peak normalization, Mono/Stereo mix, and video-to-audio extraction. '}
          <span className="text-[#059669] dark:text-[#10B981]">{t.common.webReadyNote}</span>
        </p>
      </div>

      <DesktopBoundaryNotice
        title={language === 'tr' ? 'MP3 / FLAC / AC3 / WMA / OPUS Kodlama Bilgisi' : 'MP3 / FLAC / AC3 / WMA / OPUS Encoding'}
        description={
          language === 'tr'
            ? 'Tarayıcıda tüm desteklenen ses ve video dosyaları kayıpsız PCM WAV (16/24-bit) olarak işlenir ve indirilir. MP3, FLAC, AAC, AC3 ve WMA çıktıları Windows .NET 10 / FFmpeg sürümünde çalışır.'
            : 'In the browser, supported audio and video files are decoded and exported as lossless PCM WAV (16/24-bit). MP3, FLAC, AAC, AC3, and WMA encoders run in the Windows .NET 10 / FFmpeg build.'
        }
      />

      <DropZone
        compact
        accept="audio/*,video/*"
        title={language === 'tr' ? 'Ses veya video dosyası bırakın' : 'Drop audio or video files here'}
        subtitle="MP3 · WAV · OGG · M4A · FLAC · WEBM · MP4"
        buttonLabel={t.common.addFiles}
        onFilesSelected={(selected) => setFiles((prev) => [...prev, ...selected])}
      />

      {files.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
            {info && (
              <div className="grid grid-cols-2 gap-3 border-b border-slate-100 pb-4 dark:border-[#1E2C45]">
                <div>
                  <label className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'tr' ? 'Başlangıç (sn)' : 'Start (s)'}
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={info.duration}
                    value={trimStart}
                    onChange={(e) => setTrimStart(Math.max(0, Number(e.target.value)))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'tr' ? 'Bitiş (sn)' : 'End (s)'}
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={info.duration}
                    value={trimEnd}
                    onChange={(e) => setTrimEnd(Math.min(info.duration, Number(e.target.value)))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {language === 'tr' ? 'Ses Seviyesi (Gain)' : 'Volume Gain'}
                </span>
                <span className="font-mono tabular-nums text-[#0891B2] dark:text-[#22D3EE]">{gainPercent}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={250}
                value={gainPercent}
                onChange={(e) => setGainPercent(Number(e.target.value))}
                className="w-full accent-[#06B6D4]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={normalize}
                onChange={(e) => setNormalize(e.target.checked)}
                className="accent-[#06B6D4]"
              />
              {language === 'tr' ? 'Otomatik Peak Normalizasyon (-0.3 dBFS)' : 'Auto Peak Normalization (-0.3 dBFS)'}
            </label>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {language === 'tr' ? 'Kanal' : 'Channels'}
                </label>
                <select
                  value={channels}
                  onChange={(e) => setChannels(Number(e.target.value) as 1 | 2)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                >
                  <option value={2}>Stereo</option>
                  <option value={1}>Mono</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Örnekleme</label>
                <select
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value) as 22050 | 44100 | 48000)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                >
                  <option value={22050}>22.05 kHz</option>
                  <option value={44100}>44.1 kHz</option>
                  <option value={48000}>48 kHz</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Bit</label>
                <select
                  value={bitDepth}
                  onChange={(e) => setBitDepth(Number(e.target.value) as 16 | 24)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                >
                  <option value={16}>16-bit</option>
                  <option value={24}>24-bit</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                disabled={busy || !activeFile}
                onClick={handleProcessSingle}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{busy ? t.common.processing : language === 'tr' ? 'WAV Olarak Kaydet' : 'Export WAV'}</span>
              </button>
              {files.length >= 2 && (
                <button
                  disabled={busy}
                  onClick={handleMerge}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#06B6D4] px-3.5 py-2.5 text-xs font-semibold text-[#0891B2] hover:bg-[#06B6D4]/10 dark:text-[#22D3EE] disabled:opacity-50 whitespace-nowrap"
                >
                  <Merge className="h-3.5 w-3.5" />
                  <span>{language === 'tr' ? 'Tümünü Birleştir' : 'Merge All'}</span>
                </button>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 text-xs text-[#DC2626] dark:text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Waveform + Playlist */}
          <div className="lg:col-span-7 space-y-4">
            {info && activeFile && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-[#1E2C45] dark:bg-[#131C2E]">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {activeFile.name}
                  </div>
                  <div className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {formatMediaTime(info.duration)} · {(info.sampleRate / 1000).toFixed(1)} kHz · {info.channels}ch
                  </div>
                </div>
                <div className="flex h-24 items-end gap-[2px] rounded-lg bg-slate-100 px-3 py-3 dark:bg-[#0B1120]">
                  {info.peaks.map((p, idx) => {
                    const sec = (idx / info.peaks.length) * info.duration;
                    const inRange = sec >= trimStart && sec <= trimEnd;
                    return (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(6, Math.round(p * 100))}%` }}
                        className={`flex-1 rounded-sm transition-colors ${
                          inRange
                            ? 'bg-gradient-to-t from-[#2563EB] to-[#06B6D4]'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-[#1E2C45] dark:bg-[#131C2E]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E2C45]">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {language === 'tr' ? 'Ses Dosyaları' : 'Audio Files'} ({files.length})
                </span>
                <button
                  onClick={() => {
                    setFiles([]);
                    setSelectedIdx(0);
                    setOutput(null);
                  }}
                  className="cursor-pointer text-xs text-slate-500 hover:text-[#DC2626]"
                >
                  {t.common.clear}
                </button>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}_${i}`}
                    onClick={() => setSelectedIdx(i)}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 ${
                      i === selectedIdx ? 'bg-[#2563EB]/8 dark:bg-[#2563EB]/14' : 'hover:bg-slate-50 dark:hover:bg-[#182338]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-white">{f.name}</div>
                      <div className="font-mono text-xs tabular-nums text-slate-500">{formatBytes(f.size)}</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setFiles((prev) => prev.filter((_, idx) => idx !== i));
                        setSelectedIdx(0);
                      }}
                      className="cursor-pointer p-1 text-slate-400 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {output && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                    <span>{output.name}</span>
                  </div>
                  <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {formatMediaTime(output.duration)} · {formatBytes(output.blob.size)} · {formatDuration(output.ms)}
                  </div>
                </div>
                <button
                  onClick={() => triggerDownload(output.blob, output.name)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-white hover:bg-[#059669] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.common.download}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
