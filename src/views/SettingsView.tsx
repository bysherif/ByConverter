import React, { useState } from 'react';
import { RotateCcw, Check, Download, Monitor, FileCode2, Package, Info, Zap } from 'lucide-react';
import { AppSettings, GpuPreference, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import {
  buildOneClickInstallerBat,
  buildWindowsPs1,
  generateWindowsInstallerPackZip,
  innoSetupIss,
  installGuideMd,
  pythonLauncherPy,
  wixProductWxs,
  wixPyMsiWxs,
} from '../data/windowsInstallerPack';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { triggerDownload } from '../utils/format';

interface SettingsViewProps {
  language: Language;
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onReset: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  language,
  settings,
  onUpdate,
  onReset,
}) => {
  const t = getT(language);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [savedNotice, setSavedNotice] = useState(false);
  const [packingZip, setPackingZip] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  const patch = (next: Partial<AppSettings>) => {
    onUpdate(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleDownloadPack = async () => {
    setPackingZip(true);
    try {
      const appUrl = typeof window !== 'undefined' ? new URL('./', window.location.href).href : '';
      const blob = await generateWindowsInstallerPackZip(appUrl);
      triggerDownload(blob, 'ByConverter_Windows_Kurulum_Paketi.zip');
    } finally {
      setPackingZip(false);
    }
  };

  const handleOneClickInstall = async () => {
    if (isInstalled) {
      setInstallFeedback(
        language === 'tr'
          ? 'ByConverter zaten uygulama olarak kurulu.'
          : 'ByConverter is already installed as an app.'
      );
      return;
    }
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setInstallFeedback(
          language === 'tr'
            ? 'Kurulum başlatıldı! ByConverter masaüstü / başlat menüsüne ekleniyor.'
            : 'Installation started! ByConverter is being added to your Desktop / Start Menu.'
        );
      }
      return;
    }
    // Fallback: immediately download the one-click Windows automatic installer .bat
    const appUrl = typeof window !== 'undefined' ? new URL('./', window.location.href).href : '';
    const batContent = buildOneClickInstallerBat(appUrl);
    triggerDownload(
      new Blob([batContent], { type: 'application/octet-stream' }),
      'ByConverter_Tek_Tikla_Kur.bat'
    );
    setInstallFeedback(
      language === 'tr'
        ? 'ByConverter_Tek_Tikla_Kur.bat indirildi! Çift tıkladığınızda Windows masaüstü ve başlat menüsü kısayolunuz otomatik oluşturulup tek pencere modunda açılır.'
        : 'Downloaded ByConverter_Tek_Tikla_Kur.bat! Double-click it on Windows to automatically create Desktop & Start Menu shortcuts and launch in standalone app mode.'
    );
  };

  return (
    <div className="space-y-6 animate-surface-enter max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {t.nav.settings}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {language === 'tr'
              ? 'Tüm tercihler yerel olarak otomatik kaydedilir.'
              : 'All preferences are saved automatically in local storage.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] dark:text-[#10B981]">
              <Check className="h-3.5 w-3.5" /> {t.common.saved}
            </span>
          )}
          <button
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#243450] dark:bg-[#131C2E] dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.common.reset}</span>
          </button>
        </div>
      </div>

      {/* Appearance & Language */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Görünüm ve Dil' : 'Appearance & Language'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1.5">
              {language === 'tr' ? 'Tema' : 'Theme'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => patch({ theme: mode })}
                  className={`cursor-pointer rounded-lg py-2 text-xs font-semibold border ${
                    settings.theme === mode
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300'
                  }`}
                >
                  {mode === 'dark' ? t.topbar.darkTheme : t.topbar.lightTheme}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1.5">
              {language === 'tr' ? 'Uygulama Dili' : 'Language'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['tr', 'en'] as const).map((lng) => (
                <button
                  key={lng}
                  onClick={() => patch({ language: lng })}
                  className={`cursor-pointer rounded-lg py-2 text-xs font-semibold border ${
                    settings.language === lng
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300'
                  }`}
                >
                  {lng === 'tr' ? 'Türkçe' : 'English'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* GPU Mode */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {language === 'tr' ? 'GPU Hızlandırma Tercihi' : 'GPU Acceleration Preference'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(['auto', 'cpu', 'amd', 'nvidia', 'intel'] as GpuPreference[]).map((opt) => (
            <button
              key={opt}
              onClick={() => patch({ gpuPreference: opt })}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold border ${
                settings.gpuPreference === opt
                  ? 'border-[#06B6D4] bg-[#06B6D4] text-[#080D19]'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300'
              }`}
            >
              {t.gpu[opt]}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.gpu.fallbackInfo}</p>
      </section>

      {/* Output Naming & Defaults */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          {language === 'tr' ? 'Dosya Yönetimi ve Varsayılan Profiller' : 'File Management & Default Presets'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">
              {language === 'tr' ? 'Çıktı Dosya Eki' : 'Output Filename Suffix'}
            </label>
            <input
              type="text"
              value={settings.outputSuffix}
              onChange={(e) => patch({ outputSuffix: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {language === 'tr' ? 'Masaüstü Çıktı Klasörü (planlanan)' : 'Desktop Output Folder (planned)'}
            </label>
            <input
              type="text"
              value={settings.desktopOutputDir}
              onChange={(e) => patch({ desktopOutputDir: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {language === 'tr' ? 'Varsayılan Görsel Formatı' : 'Default Image Format'}
            </label>
            <select
              value={settings.defaultImageFormat}
              onChange={(e) => patch({ defaultImageFormat: e.target.value as AppSettings['defaultImageFormat'] })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            >
              <option value="webp">WEBP</option>
              <option value="jpeg">JPG</option>
              <option value="png">PNG</option>
              <option value="bmp">BMP</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">
              {language === 'tr' ? 'Varsayılan Video Profili (.NET 10)' : 'Default Video Profile (.NET 10)'}
            </label>
            <select
              value={settings.defaultVideoProfile}
              onChange={(e) => patch({ defaultVideoProfile: e.target.value as AppSettings['defaultVideoProfile'] })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            >
              <option value="480p">480p</option>
              <option value="720p">720p</option>
              <option value="1080p">1080p</option>
              <option value="1440p">1440p</option>
              <option value="4k">4K</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#1E2C45] text-xs">
          <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.preventOverwrite}
              onChange={(e) => patch({ preventOverwrite: e.target.checked })}
              className="accent-[#2563EB]"
            />
            {language === 'tr'
              ? 'Aynı isimli dosyaların üzerine yazılmasını önle (orijinali koru)'
              : 'Prevent overwriting existing filenames (protect originals)'}
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.preserveTransparency}
              onChange={(e) => patch({ preserveTransparency: e.target.checked })}
              className="accent-[#2563EB]"
            />
            {language === 'tr'
              ? 'Desteklenen görsel formatlarda şeffaflığı koru'
              : 'Preserve transparency for supported image formats'}
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.saveHistory}
              onChange={(e) => patch({ saveHistory: e.target.checked })}
              className="accent-[#2563EB]"
            />
            {language === 'tr' ? 'İşlem geçmişini yerel olarak kaydet' : 'Save processing history locally'}
          </label>
        </div>
      </section>

      {/* Windows Installation Files & Download Options */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Monitor className="h-5 w-5 text-[#2563EB] dark:text-[#22D3EE]" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {language === 'tr'
                ? 'Windows Kurulum Dosyaları ve Paketleme (x64)'
                : 'Windows Installation Files & Packaging (x64)'}
            </h3>
          </div>
          <button
            disabled={packingZip}
            onClick={handleDownloadPack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
          >
            <Package className="h-3.5 w-3.5" />
            <span>
              {packingZip
                ? t.common.processing
                : language === 'tr'
                  ? 'Tüm Kurulum Paketini İndir (.zip)'
                  : 'Download Full Pack (.zip)'}
            </span>
          </button>
        </div>

        {/* One-Click Automatic Install Card */}
        <div className="rounded-xl border border-[#2563EB]/35 bg-[#2563EB]/8 p-4 space-y-3 dark:border-[#06B6D4]/35 dark:bg-[#06B6D4]/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
                <Zap className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]" />
                <span>
                  {language === 'tr'
                    ? 'Tek Tuşla Otomatik Windows Kurulumu'
                    : 'One-Click Automatic Windows Install'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {language === 'tr'
                  ? 'Hiçbir ayarla uğraşmayın: Masaüstüne ve Başlat Menüsüne tek pencere ByConverter uygulamasını otomatik kurar.'
                  : 'Zero hassle: automatically installs ByConverter as a standalone window on your Desktop & Start Menu.'}
              </p>
            </div>
            <button
              onClick={handleOneClickInstall}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-[#06B6D4] dark:text-[#080D19] dark:hover:bg-[#22D3EE] whitespace-nowrap shrink-0"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>
                {isInstalled
                  ? language === 'tr'
                    ? 'Kurulu'
                    : 'Installed'
                  : language === 'tr'
                    ? "Windows'a Tek Tuşla Kur"
                    : 'One-Click Install'}
              </span>
            </button>
          </div>

          {installFeedback && (
            <div className="rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-800 dark:bg-[#0B1120]/80 dark:text-slate-200">
              {installFeedback}
            </div>
          )}
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-400">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#2563EB] dark:text-[#22D3EE]" />
          <span>
            {language === 'tr'
              ? 'Tarayıcı güvenliği gereği sessiz arka plan kurulumu doğrudan yapılamaz; üstteki buton doğrudan Windows uygulama kurulumunu başlatır veya çift tıklayıp bitireceğiniz ByConverter_Tek_Tikla_Kur.bat dosyasını indirir.'
              : 'For browser security, silent installs cannot bypass user confirmation. The button above launches native app installation or downloads ByConverter_Tek_Tikla_Kur.bat for one-double-click setup.'}
          </span>
        </div>

        {/* Downloadable Scripts */}
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100 dark:divide-[#1E2C45]/70 dark:border-[#1E2C45]">
          {[
            {
              name: 'ByConverter_Tek_Tikla_Kur.bat',
              desc:
                language === 'tr'
                  ? 'Tüm tarayıcılarla uyumlu (Edge/Chrome/Brave/Opera/Vivaldi/Yandex/Firefox) + adres kontrolü'
                  : 'Universal browser support (Edge/Chrome/Brave/Opera/Vivaldi/Yandex/Firefox) + URL check',
              onClick: () =>
                triggerDownload(
                  new Blob([buildOneClickInstallerBat(new URL('./', window.location.href).href)], {
                    type: 'application/octet-stream',
                  }),
                  'ByConverter_Tek_Tikla_Kur.bat'
                ),
            },
            {
              name: 'ByConverter_Launcher.py',
              desc:
                language === 'tr'
                  ? 'Python masaüstü / tarayıcı başlatıcısı (çevrimdışı dist + Tkinter arayüz + pywebview)'
                  : 'Python desktop / browser launcher (offline dist + Tkinter UI + pywebview)',
              onClick: () =>
                triggerDownload(
                  new Blob([pythonLauncherPy], { type: 'text/x-python;charset=utf-8' }),
                  'ByConverter_Launcher.py'
                ),
            },
            {
              name: 'ByConverter.wxs',
              desc:
                language === 'tr'
                  ? 'WiX Toolset v4 (.exe → gerçek kullanıcı bazlı .msi kurulum tanımı)'
                  : 'WiX Toolset v4 (.exe → per-user .msi installer definition)',
              onClick: () =>
                triggerDownload(
                  new Blob([wixPyMsiWxs], { type: 'application/xml;charset=utf-8' }),
                  'ByConverter.wxs'
                ),
            },
            {
              name: 'ByConverter.iss',
              desc:
                language === 'tr'
                  ? 'Inno Setup 6 (.exe kurulum oluşturma betiği, TR/EN)'
                  : 'Inno Setup 6 (.exe installer script, TR/EN)',
              onClick: () =>
                triggerDownload(
                  new Blob([innoSetupIss], { type: 'text/plain;charset=utf-8' }),
                  'ByConverter.iss'
                ),
            },
            {
              name: 'Product.wxs',
              desc:
                language === 'tr'
                  ? 'WiX Toolset v4 (.NET 10 .msi kurulum paketi tanımı)'
                  : 'WiX Toolset v4 (.NET 10 .msi installer definition)',
              onClick: () =>
                triggerDownload(
                  new Blob([wixProductWxs], { type: 'application/xml;charset=utf-8' }),
                  'Product.wxs'
                ),
            },
            {
              name: 'build-windows.ps1',
              desc:
                language === 'tr'
                  ? 'PowerShell .NET 10 win-x64 publish betiği'
                  : 'PowerShell .NET 10 win-x64 publish script',
              onClick: () =>
                triggerDownload(
                  new Blob([buildWindowsPs1], { type: 'text/plain;charset=utf-8' }),
                  'build-windows.ps1'
                ),
            },
            {
              name: 'KURULUM_KILAVUZU.md',
              desc:
                language === 'tr'
                  ? 'Adım adım Windows kurulum ve derleme rehberi'
                  : 'Step-by-step Windows setup and build guide',
              onClick: () =>
                triggerDownload(
                  new Blob([installGuideMd], { type: 'text/markdown;charset=utf-8' }),
                  'KURULUM_KILAVUZU.md'
                ),
            },
          ].map((item) => (
            <li key={item.name} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileCode2 className="h-4 w-4 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" />
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white">{item.name}</div>
                  <div className="text-slate-500 dark:text-slate-400">{item.desc}</div>
                </div>
              </div>
              <button
                onClick={item.onClick}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200 dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.common.download}</span>
              </button>
            </li>
          ))}
        </ul>

        {/* Planned Binary Slots (honest unavailable state) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 px-3.5 py-2.5 dark:border-[#283856]">
            <div>
              <div className="font-mono font-medium text-slate-700 dark:text-slate-300">
                ByConverter-Setup-x64.exe
              </div>
              <div className="text-[11px] text-slate-500">
                {language === 'tr' ? 'Windows derlemesi gerekli (Inno Setup)' : 'Requires Windows build (Inno Setup)'}
              </div>
            </div>
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
              {language === 'tr' ? 'Hazır değil' : 'Not built'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 px-3.5 py-2.5 dark:border-[#283856]">
            <div>
              <div className="font-mono font-medium text-slate-700 dark:text-slate-300">
                ByConverter-x64.msi
              </div>
              <div className="text-[11px] text-slate-500">
                {language === 'tr' ? 'Windows derlemesi gerekli (WiX v4)' : 'Requires Windows build (WiX v4)'}
              </div>
            </div>
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
              {language === 'tr' ? 'Hazır değil' : 'Not built'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
