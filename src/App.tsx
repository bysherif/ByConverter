import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppSettings,
  GpuInfo,
  HistoryRecord,
  JobPriority,
  NavSection,
  QueueItem,
  StagedFile,
} from './types/byconverter';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeView } from './views/HomeView';
import { ImageView } from './views/ImageView';
import { AudioView } from './views/AudioView';
import { VideoView } from './views/VideoView';
import { PdfView } from './views/PdfView';
import { ToolsView } from './views/ToolsView';
import { ArchiveView } from './views/ArchiveView';
import { RepairView } from './views/RepairView';
import { QueueView } from './views/QueueView';
import { HistoryView } from './views/HistoryView';
import { ArchitectureView } from './views/ArchitectureView';
import { SettingsView } from './views/SettingsView';
import { getT } from './i18n/translations';
import { buildOutputFileName, detectCategory, generateId, triggerDownload } from './utils/format';
import { convertImage, OutputImageFormat } from './engines/imageEngine';
import { detectHardwareCapabilities } from './engines/gpuDetection';
import { usePWAInstall } from './hooks/usePWAInstall';
import { buildOneClickInstallerBat } from './data/windowsInstallerPack';

const STORAGE_KEYS = {
  settings: 'byconverter_settings_v1',
  history: 'byconverter_history_v1',
  queue: 'byconverter_queue_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  language: 'tr',
  theme: 'dark',
  outputSuffix: '_byc',
  preventOverwrite: true,
  preserveTransparency: true,
  gpuPreference: 'auto',
  defaultImageFormat: 'webp',
  defaultImageQuality: 85,
  defaultVideoProfile: '1080p',
  defaultAudioSampleRate: 44100,
  defaultAudioChannels: 2,
  defaultZipLevel: 6,
  autoStartQueue: false,
  saveHistory: true,
  desktopOutputDir: 'C:\\ByConverter\\Outputs',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [routedFiles, setRoutedFiles] = useState<Record<string, File[]>>({});

  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    loadJson<HistoryRecord[]>(STORAGE_KEYS.history, [])
  );

  // Restore queue safely: incomplete jobs from prior sessions become "interrupted"
  const [queue, setQueue] = useState<QueueItem[]>(() => {
    const saved = loadJson<QueueItem[]>(STORAGE_KEYS.queue, []);
    return saved.map((item) => {
      if (item.status === 'pending' || item.status === 'processing' || item.status === 'paused') {
        return {
          ...item,
          status: 'interrupted',
          hasFileHandle: false,
          outputUrl: undefined,
        };
      }
      return {
        ...item,
        hasFileHandle: false,
        outputUrl: undefined,
      };
    });
  });

  const fileMapRef = useRef<Map<string, File>>(new Map());
  const pausedRef = useRef(false);
  const cancelledSetRef = useRef<Set<string>>(new Set());
  const [isQueueRunning, setIsQueueRunning] = useState(false);
  const [isQueuePaused, setIsQueuePaused] = useState(false);
  const [gpuInfo, setGpuInfo] = useState<GpuInfo | null>(null);
  const [installToast, setInstallToast] = useState<string | null>(null);

  const { isInstalled, isInstallable, install: triggerPwaInstall } = usePWAInstall();
  const showManagement = isInstalled;

  const t = getT(settings.language);

  // Guard management routes so external browser visitors never reach them
  useEffect(() => {
    const managementRoutes: NavSection[] = ['queue', 'history', 'architecture', 'settings'];
    if (!showManagement && managementRoutes.includes(activeSection)) {
      setActiveSection('home');
    }
  }, [showManagement, activeSection]);

  const handleQuickInstall = async () => {
    if (isInstallable) {
      const outcome = await triggerPwaInstall();
      if (outcome === 'accepted') {
        setInstallToast(
          settings.language === 'tr'
            ? 'Kurulum başlatıldı! ByConverter masaüstü / başlat menüsünden açıldığında Yönetim ve Ayarlar alanı aktif olur.'
            : 'Install started! Management & Settings unlock when opened from your Desktop / Start Menu.'
        );
        window.setTimeout(() => setInstallToast(null), 6000);
      }
      return;
    }
    const appUrl = typeof window !== 'undefined' ? new URL('./', window.location.href).href : '';
    triggerDownload(
      new Blob([buildOneClickInstallerBat(appUrl)], { type: 'application/octet-stream' }),
      'ByConverter_Tek_Tikla_Kur.bat'
    );
    setInstallToast(
      settings.language === 'tr'
        ? 'ByConverter_Tek_Tikla_Kur.bat indirildi! Edge, Chrome, Brave, Opera, Vivaldi, Yandex, Firefox ve varsayılan tarayıcılarla uyumludur; adresi doğrulayıp masaüstü kısayolu oluşturur.'
        : 'Downloaded ByConverter_Tek_Tikla_Kur.bat! Supports Edge, Chrome, Brave, Opera, Vivaldi, Yandex, Firefox, and your default browser; verifies the URL before creating shortcuts.'
    );
    window.setTimeout(() => setInstallToast(null), 6500);
  };

  // Sync Tailwind dark class and <html lang>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = settings.language;
  }, [settings.theme, settings.language]);

  // Persist settings, history, and queue metadata safely
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 200)));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      const serializable = queue.slice(0, 100).map(({ outputUrl: _drop, ...rest }) => rest);
      window.localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(serializable));
    } catch {
      // Ignore quota errors
    }
  }, [queue]);

  const refreshGpu = useCallback(() => {
    detectHardwareCapabilities()
      .then(setGpuInfo)
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshGpu();
  }, [refreshGpu]);

  const recordHistory = useCallback(
    (entry: HistoryRecord) => {
      if (!settings.saveHistory) return;
      setHistory((prev) => [entry, ...prev].slice(0, 200));
    },
    [settings.saveHistory]
  );

  const handleHomeFiles = (files: File[]) => {
    const added: StagedFile[] = files.map((file) => {
      const category = detectCategory(file);
      return {
        id: generateId(),
        file,
        category,
        previewUrl: category === 'image' ? URL.createObjectURL(file) : undefined,
        addedAt: Date.now(),
      };
    });
    setStagedFiles((prev) => [...added, ...prev]);
  };

  const handleRemoveStaged = (id: string) => {
    setStagedFiles((prev) => {
      const hit = prev.find((s) => s.id === id);
      if (hit?.previewUrl) URL.revokeObjectURL(hit.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  };

  const handleClearStaged = () => {
    stagedFiles.forEach((s) => {
      if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
    });
    setStagedFiles([]);
  };

  const handleRouteStagedFile = (sf: StagedFile) => {
    const dest: NavSection =
      sf.category === 'image'
        ? 'image'
        : sf.category === 'audio'
          ? 'audio'
          : sf.category === 'video'
            ? 'video'
            : sf.category === 'pdf' || sf.category === 'text'
              ? 'pdf'
              : sf.category === 'archive'
                ? 'archive'
                : 'repair';
    setRoutedFiles((prev) => ({ ...prev, [dest]: [sf.file] }));
    setActiveSection(dest);
  };

  const handleAddBatchFiles = (files: File[], targetFormat: string, quality: number) => {
    const items: QueueItem[] = files.map((f) => {
      const id = generateId();
      fileMapRef.current.set(id, f);
      return {
        id,
        fileName: f.name,
        sourceSize: f.size,
        sourceType: f.type,
        category: detectCategory(f),
        operation: `Batch → ${targetFormat.toUpperCase()}`,
        targetFormat,
        status: 'pending',
        priority: 'normal',
        progress: 0,
        createdAt: Date.now(),
        hasFileHandle: true,
        params: { quality },
      };
    });
    setQueue((prev) => [...prev, ...items]);
  };

  const startQueue = async () => {
    if (isQueueRunning) return;
    setIsQueueRunning(true);
    setIsQueuePaused(false);
    pausedRef.current = false;

    const priorityWeight: Record<JobPriority, number> = { high: 3, normal: 2, low: 1 };

    while (true) {
      if (pausedRef.current) {
        await new Promise((r) => window.setTimeout(r, 250));
        continue;
      }

      let nextItem: QueueItem | undefined;
      setQueue((current) => {
        const candidates = current
          .filter((q) => q.status === 'pending' && !cancelledSetRef.current.has(q.id))
          .sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority] || a.createdAt - b.createdAt);
        nextItem = candidates[0];
        return current;
      });

      await new Promise((r) => window.setTimeout(r, 20));
      if (!nextItem) break;

      const job = nextItem;
      const file = fileMapRef.current.get(job.id);
      if (!file) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === job.id
              ? {
                  ...q,
                  status: 'interrupted',
                  errorMessage:
                    settings.language === 'tr'
                      ? 'Kaynak dosya oturumda bulunamadı.'
                      : 'Source file handle unavailable.',
                }
              : q
          )
        );
        continue;
      }

      const start = performance.now();
      setQueue((prev) =>
        prev.map((q) => (q.id === job.id ? { ...q, status: 'processing', startedAt: Date.now(), progress: 35 } : q))
      );

      try {
        const fmt = (job.targetFormat || 'webp') as OutputImageFormat;
        const qual = Number(job.params?.quality ?? 82) / 100;
        const res = await convertImage(file, {
          format: fmt,
          quality: qual,
          keepAspect: true,
          rotate: 0,
          flipHorizontal: false,
          flipVertical: false,
          preserveTransparency: settings.preserveTransparency,
          backgroundColor: '#FFFFFF',
        });

        if (cancelledSetRef.current.has(job.id)) {
          setQueue((prev) =>
            prev.map((q) => (q.id === job.id ? { ...q, status: 'cancelled', progress: 0 } : q))
          );
          continue;
        }

        const elapsedMs = performance.now() - start;
        const outName = buildOutputFileName(file.name, fmt === 'jpeg' ? 'jpg' : fmt, settings.outputSuffix);
        const url = URL.createObjectURL(res.blob);

        setQueue((prev) =>
          prev.map((q) =>
            q.id === job.id
              ? {
                  ...q,
                  status: 'completed',
                  progress: 100,
                  completedAt: Date.now(),
                  elapsedMs,
                  outputName: outName,
                  outputSize: res.blob.size,
                  outputUrl: url,
                }
              : q
          )
        );
        recordHistory({
          id: generateId(),
          fileName: file.name,
          outputName: outName,
          category: 'image',
          operation: job.operation,
          targetFormat: fmt,
          sourceSize: file.size,
          outputSize: res.blob.size,
          durationMs: elapsedMs,
          status: 'completed',
          timestamp: Date.now(),
          gpuMode: 'Queue / Canvas 2D',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const elapsedMs = performance.now() - start;
        setQueue((prev) =>
          prev.map((q) =>
            q.id === job.id
              ? { ...q, status: 'failed', progress: 0, elapsedMs, errorMessage: msg }
              : q
          )
        );
        recordHistory({
          id: generateId(),
          fileName: file.name,
          outputName: '',
          category: 'image',
          operation: job.operation,
          targetFormat: job.targetFormat,
          sourceSize: file.size,
          outputSize: 0,
          durationMs: elapsedMs,
          status: 'failed',
          timestamp: Date.now(),
          errorMessage: msg,
          gpuMode: 'Queue / Canvas 2D',
        });
      }
    }

    setIsQueueRunning(false);
    setIsQueuePaused(false);
    pausedRef.current = false;
  };

  const pendingQueueCount = queue.filter((q) => q.status === 'pending' || q.status === 'processing').length;

  return (
    <div className="relative min-h-screen flex bg-[#F4F7FB] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* Architectural Background Layer */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="./src/assets/images/byconverter_bg_backdrop_1797949262964.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-right opacity-[0.06] invert dark:invert-0 dark:opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#F4F7FB]/90 via-[#F4F7FB]/85 to-[#E2ECF9]/75 dark:from-[#0B1120]/70 dark:via-[#0B1120]/50 dark:to-transparent" />
      </div>

      <div className="relative z-10 flex w-full min-h-screen">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          language={settings.language}
          pendingQueueCount={pendingQueueCount}
          showManagement={showManagement}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          <TopBar
            activeSection={activeSection}
            language={settings.language}
            theme={settings.theme}
            pendingQueueCount={pendingQueueCount}
            showManagement={showManagement}
            onToggleTheme={() =>
              setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
            }
            onToggleLanguage={() =>
              setSettings((prev) => ({ ...prev, language: prev.language === 'tr' ? 'en' : 'tr' }))
            }
            onOpenQueue={() => setActiveSection('queue')}
            onQuickInstall={handleQuickInstall}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />

          {installToast && (
            <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-xl border border-[#2563EB]/35 bg-[#2563EB]/10 px-4 py-2.5 text-xs text-slate-900 dark:border-[#06B6D4]/40 dark:bg-[#06B6D4]/12 dark:text-slate-100">
              {installToast}
            </div>
          )}

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
          {activeSection === 'home' && (
            <HomeView
              language={settings.language}
              stagedFiles={stagedFiles}
              history={history}
              pendingQueueCount={pendingQueueCount}
              showManagement={showManagement}
              gpuInfo={gpuInfo}
              onFilesSelected={handleHomeFiles}
              onRemoveStaged={handleRemoveStaged}
              onClearStaged={handleClearStaged}
              onNavigate={setActiveSection}
              onRouteStagedFile={handleRouteStagedFile}
            />
          )}
          {activeSection === 'image' && (
            <ImageView
              language={settings.language}
              settings={settings}
              initialFiles={routedFiles.image || []}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'audio' && (
            <AudioView
              language={settings.language}
              settings={settings}
              initialFiles={routedFiles.audio || []}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'video' && (
            <VideoView
              language={settings.language}
              settings={settings}
              initialFiles={routedFiles.video || []}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'pdf' && (
            <PdfView
              language={settings.language}
              settings={settings}
              initialFiles={routedFiles.pdf || []}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'tools' && (
            <ToolsView
              language={settings.language}
              settings={settings}
              gpuInfo={gpuInfo}
              onRefreshGpu={refreshGpu}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'archive' && (
            <ArchiveView
              language={settings.language}
              settings={settings}
              initialFiles={routedFiles.archive || []}
              onRecordHistory={recordHistory}
            />
          )}
          {activeSection === 'repair' && <RepairView language={settings.language} />}
          {showManagement && activeSection === 'queue' && (
            <QueueView
              language={settings.language}
              queue={queue}
              isRunning={isQueueRunning}
              isPaused={isQueuePaused}
              onAddBatchFiles={handleAddBatchFiles}
              onStartQueue={startQueue}
              onTogglePause={() => {
                pausedRef.current = !pausedRef.current;
                setIsQueuePaused(pausedRef.current);
              }}
              onCancelItem={(id) => {
                cancelledSetRef.current.add(id);
                setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, status: 'cancelled' } : q)));
              }}
              onRetryItem={(id) => {
                cancelledSetRef.current.delete(id);
                setQueue((prev) =>
                  prev.map((q) =>
                    q.id === id ? { ...q, status: 'pending', progress: 0, errorMessage: undefined } : q
                  )
                );
              }}
              onRemoveItem={(id) => {
                fileMapRef.current.delete(id);
                setQueue((prev) => prev.filter((q) => q.id !== id));
              }}
              onPriorityChange={(id, priority) => {
                setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, priority } : q)));
              }}
              onClearFinished={() => {
                setQueue((prev) => prev.filter((q) => ['pending', 'processing', 'paused'].includes(q.status)));
              }}
            />
          )}
          {showManagement && activeSection === 'history' && (
            <HistoryView
              language={settings.language}
              history={history}
              onClearHistory={() => setHistory([])}
            />
          )}
          {showManagement && activeSection === 'architecture' && <ArchitectureView language={settings.language} />}
          {showManagement && activeSection === 'settings' && (
            <SettingsView
              language={settings.language}
              settings={settings}
              onUpdate={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onReset={() => setSettings(DEFAULT_SETTINGS)}
            />
          )}
        </main>

        {/* Bottom Footer with exact requested developer credit on the right */}
        <footer className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white/95 px-4 sm:px-6 py-2.5 text-xs backdrop-blur-md dark:border-[#1E2C45] dark:bg-[#0D1526]/95">
          <span className="text-slate-500 dark:text-slate-400 truncate">
            {t.footer.notice}
          </span>
          <span className="ml-auto font-display font-semibold tracking-wide text-slate-800 dark:text-slate-100 whitespace-nowrap">
            Geliştirici: MUHAMMED ŞERİF ÖZBAYSAR
          </span>
        </footer>
      </div>
      </div>
    </div>
  );
}
