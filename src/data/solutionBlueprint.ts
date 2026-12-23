export interface BlueprintNode {
  name: string;
  type: 'folder' | 'file';
  roleTr: string;
  roleEn: string;
  children?: BlueprintNode[];
}

export const solutionBlueprint: BlueprintNode[] = [
  {
    name: 'ByConverter.sln',
    type: 'file',
    roleTr: '.NET 10 LTS ana çözüm dosyası',
    roleEn: '.NET 10 LTS master solution file',
  },
  {
    name: 'src',
    type: 'folder',
    roleTr: 'Modüler uygulama katmanları',
    roleEn: 'Modular application layers',
    children: [
      {
        name: 'ByConverter.App',
        type: 'folder',
        roleTr: 'WPF + MVVM masaüstü arayüzü (Yüksek DPI, Açık/Koyu tema, TR/EN kaynaklar)',
        roleEn: 'WPF + MVVM desktop shell (High DPI, Light/Dark themes, TR/EN resources)',
        children: [
          { name: 'Views', type: 'folder', roleTr: 'Ana pencere ve araç görünümleri (XAML)', roleEn: 'Main window and module views (XAML)' },
          { name: 'ViewModels', type: 'folder', roleTr: 'Komut ve durum bağlama katmanı', roleEn: 'Command and state binding layer' },
          { name: 'Themes', type: 'folder', roleTr: 'Koyu Lacivert, Antrasit, Elektrik Mavi & Açık tema sözlükleri', roleEn: 'Dark Navy, Anthracite, Electric Blue & Light resource dictionaries' },
          { name: 'Localization', type: 'folder', roleTr: 'Strings.tr-TR.xaml ve Strings.en-US.xaml', roleEn: 'Strings.tr-TR.xaml and Strings.en-US.xaml' },
        ],
      },
      {
        name: 'ByConverter.Core',
        type: 'folder',
        roleTr: 'Arayüzler, modeller, profil şemaları ve ortak yardımcılar',
        roleEn: 'Interfaces, models, preset schemas, and shared helpers',
      },
      {
        name: 'ByConverter.Engines.FFmpeg',
        type: 'folder',
        roleTr: 'Bağımsız FFmpeg & FFprobe video/ses motoru (H.264, H.265, AV1, VP9)',
        roleEn: 'Independent FFmpeg & FFprobe video/audio engine (H.264, H.265, AV1, VP9)',
      },
      {
        name: 'ByConverter.Engines.GpuDetection',
        type: 'folder',
        roleTr: 'AMD AMF, NVIDIA NVENC, Intel QSV algılama ve otomatik CPU fallback',
        roleEn: 'AMD AMF, NVIDIA NVENC, Intel QSV detection and auto CPU fallback',
      },
      {
        name: 'ByConverter.Engines.Image',
        type: 'folder',
        roleTr: 'Görsel dönüştürme, EXIF düzenleme, sıkıştırma ve HEIC desteği',
        roleEn: 'Image conversion, EXIF editing, compression, and HEIC support',
      },
      {
        name: 'ByConverter.Engines.Document',
        type: 'folder',
        roleTr: 'PDF birleştirme/bölme, Türkçe OCR (Tesseract) ve LibreOffice köprüsü',
        roleEn: 'PDF merge/split, Turkish OCR (Tesseract), and LibreOffice bridge',
      },
      {
        name: 'ByConverter.Engines.Archive',
        type: 'folder',
        roleTr: '7-Zip entegrasyonu ve Path Traversal korumalı arşiv yönetimi',
        roleEn: '7-Zip integration and path-traversal protected archive manager',
      },
      {
        name: 'ByConverter.Queue',
        type: 'folder',
        roleTr: 'Kalıcı işlem kuyruğu, öncelik, duraklatma/devam ve kurtarma yöneticisi',
        roleEn: 'Persistent queue manager with priority, pause/resume, and recovery',
      },
      {
        name: 'ByConverter.Data',
        type: 'folder',
        roleTr: 'SQLite veritabanı (geçmiş, ayarlar, profiller, GPU kayıtları, hatalar)',
        roleEn: 'SQLite repository (history, preferences, presets, GPU settings, errors)',
      },
      {
        name: 'ByConverter.Repair',
        type: 'folder',
        roleTr: 'Container, codec ve bozuk metadata analiz/kurtarma modülü',
        roleEn: 'Container, codec, and corrupted metadata analyzer/recovery module',
      },
      {
        name: 'ByConverter.Security',
        type: 'folder',
        roleTr: 'Dijital imza doğrulama, güvenli geçici klasör ve lisans denetimi',
        roleEn: 'Signature verification, safe temp workspace, and license audit',
      },
    ],
  },
  {
    name: 'tests',
    type: 'folder',
    roleTr: 'Birim ve entegrasyon test projeleri (Video, Ses, Görsel, PDF, GPU, Kuyruk)',
    roleEn: 'Unit and integration test suites (Video, Audio, Image, PDF, GPU, Queue)',
  },
  {
    name: 'installer',
    type: 'folder',
    roleTr: 'Windows x64 EXE / MSI paketleme (WiX / Inno Setup) ve lisans bildirimleri',
    roleEn: 'Windows x64 EXE / MSI packaging (WiX / Inno Setup) and license notices',
  },
];

export interface RoadmapPhase {
  phase: number;
  titleTr: string;
  titleEn: string;
  webStatus: 'ready' | 'partial' | 'desktop';
  desktopStatus: 'planned' | 'blueprint';
  summaryTr: string;
  summaryEn: string;
}

export const roadmapPhases: RoadmapPhase[] = [
  {
    phase: 1,
    titleTr: 'Proje altyapısı, klasör mimarisi ve ana arayüz',
    titleEn: 'Project foundation, folder architecture, and main UI',
    webStatus: 'ready',
    desktopStatus: 'blueprint',
    summaryTr: 'Koyu lacivert/antrasit tema, Açık/Koyu mod, TR/EN dil desteği, sürükle-bırak alanı ve modüler mimari hazır.',
    summaryEn: 'Dark navy/anthracite palette, Light/Dark modes, TR/EN switch, dropzone, and modular layout complete.',
  },
  {
    phase: 2,
    titleTr: 'FFmpeg entegrasyonu, video ve ses dönüştürme',
    titleEn: 'FFmpeg integration, video and audio conversion',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'Tarayıcıda gerçek ses kesme/normalizasyon/WAV, video metadata, kare ve ses çıkarma çalışıyor. Native H.265/AV1 CLI masaüstü gerektirir.',
    summaryEn: 'Browser audio trim/normalize/WAV, video metadata, frame & audio extraction work natively. Native H.265/AV1 CLI requires desktop.',
  },
  {
    phase: 3,
    titleTr: 'GPU algılama ve donanım hızlandırma',
    titleEn: 'GPU detection and hardware acceleration',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'WebGL GPU algılama ve WebCodecs donanım testi aktif; NVENC/AMF/QSV CLI sürücü denetimi Windows sürümündedir.',
    summaryEn: 'WebGL GPU detection and WebCodecs probe active; NVENC/AMF/QSV driver control targets Windows desktop.',
  },
  {
    phase: 4,
    titleTr: 'Resim dönüştürme ve sıkıştırma',
    titleEn: 'Image conversion and compression',
    webStatus: 'ready',
    desktopStatus: 'planned',
    summaryTr: 'PNG, JPG, WEBP, BMP, ICO dönüştürme, kalite, boyutlandırma, kırpma, döndürme ve filigran tamamen gerçek çalışır.',
    summaryEn: 'Real PNG, JPG, WEBP, BMP, ICO conversion, quality, resize, crop, rotate, and watermark ready.',
  },
  {
    phase: 5,
    titleTr: 'PDF, OCR ve Office işlemleri',
    titleEn: 'PDF, OCR, and Office processing',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'Görselden PDF, birleştirme, bölme, döndürme ve TXT/HTML→PDF çalışıyor. LibreOffice Office ve Türkçe OCR masaüstü modülüdür.',
    summaryEn: 'Image-to-PDF, merge, split, rotate, and TXT/HTML→PDF work locally. LibreOffice & Turkish OCR require desktop.',
  },
  {
    phase: 6,
    titleTr: 'Video ve ses düzenleme',
    titleEn: 'Video and audio editing',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'Ses kesme/birleştirme/normalizasyon çalışıyor. Video kesme/filigran/altyazı muxlama FFmpeg CLI aşamasında.',
    summaryEn: 'Audio trim/normalize/merge available. Video trim/watermark/subtitle muxing targets FFmpeg CLI.',
  },
  {
    phase: 7,
    titleTr: 'GIF, ekran kaydı ve DVD',
    titleEn: 'GIF, screen recording, and DVD',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'Gerçek animasyonlu GIF üretimi ve gerçek WebM ekran kaydedici hazır. DVD Ripper donanım erişimi gerektirir.',
    summaryEn: 'Real animated GIF maker and WebM screen recorder active. DVD Ripper requires optical drive access.',
  },
  {
    phase: 8,
    titleTr: 'Arşiv ve dosya onarma',
    titleEn: 'Archive and file repair',
    webStatus: 'partial',
    desktopStatus: 'planned',
    summaryTr: 'Zip Slip korumalı ZIP oluşturma/çıkarma ve gerçek ikili başlık (magic bytes) analizi aktif. 7Z/RAR CLI masaüstündedir.',
    summaryEn: 'Zip-Slip protected ZIP creation/extraction and magic-byte inspection ready. 7Z/RAR CLI targets desktop.',
  },
  {
    phase: 9,
    titleTr: 'İşlem kuyruğu, SQLite ve geçmiş',
    titleEn: 'Processing queue, SQLite, and history',
    webStatus: 'ready',
    desktopStatus: 'planned',
    summaryTr: 'Tarayıcıda kalıcı kuyruk ve geçmiş (yarım kalan işlem algılama ile); masaüstünde SQLite deposu planlandı.',
    summaryEn: 'Persistent browser queue and history with interrupted job recovery; SQLite repository planned for desktop.',
  },
  {
    phase: 10,
    titleTr: 'Güvenlik, test, optimizasyon ve kurulum',
    titleEn: 'Security, testing, optimization, and installer',
    webStatus: 'desktop',
    desktopStatus: 'planned',
    summaryTr: 'Kod imzalama, LGPL/GPL FFmpeg lisans paketlemesi ve Windows EXE/MSI kurulum derlemesi.',
    summaryEn: 'Code signing, LGPL/GPL FFmpeg license packaging, and Windows EXE/MSI installer builds.',
  },
];

export const licenseNoticesText = `ByConverter - Third-Party License Notices
=========================================

Web Workbench Dependencies:
- React (MIT License)
- Lucide Icons (ISC License)
- Tailwind CSS (MIT License)
- JSZip (MIT / GPLv3 dual license - used under MIT)
- pdf-lib (MIT License)

Planned Windows (.NET 10 LTS) Desktop Dependencies:
- .NET 10 Runtime & WPF (MIT License)
- Microsoft.Data.Sqlite / SQLite (MIT / Public Domain)
- FFmpeg & FFprobe (LGPLv2.1+ or GPLv2+/v3 depending on build configuration)
  * Note: When bundling GPL-enabled codecs (e.g. libx264, libx265), GPL obligations apply.
  * When targeting LGPL compliance, distribute an LGPL-only FFmpeg build dynamically linked.
- Tesseract OCR & Turkish language data (Apache License 2.0)
- 7-Zip (GNU LGPL with unRAR restriction)
- LibreOffice (MPLv2.0) - external integration recommended
- RAR creation requires WinRAR / proprietary license authorization from RARLAB.
`;
