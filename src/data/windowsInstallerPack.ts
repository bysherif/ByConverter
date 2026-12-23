import JSZip from 'jszip';
import { licenseNoticesText } from './solutionBlueprint';
import pythonLauncherRaw from '../../desktop/ByConverter_Launcher.py?raw';
import wixPyMsiRaw from '../../desktop/ByConverter.wxs?raw';

export const pythonLauncherPy = pythonLauncherRaw;
export const wixPyMsiWxs = wixPyMsiRaw;

export const buildWindowsPs1 = `# ByConverter Windows x64 Derleme ve Paketleme Betigi (.NET 10 LTS)
# Gelistirici: MUHAMMED SERIF OZBAYSAR
# Kullanim: PowerShell icinde ./installer/build-windows.ps1

$ErrorActionPreference = "Stop"
$ProjectPath = "..\\src\\ByConverter.App\\ByConverter.App.csproj"
$OutputDir   = ".\\publish\\win-x64"

Write-Host "ByConverter (.NET 10 win-x64) yayinlaniyor..." -ForegroundColor Cyan

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw ".NET 10 SDK bulunamadi. Lutfen https://dotnet.microsoft.com/download adresinden yukleyin."
}

if (-not (Test-Path $ProjectPath)) {
    throw "WPF proje dosyasi bulunamadi: $ProjectPath"
}

dotnet restore $ProjectPath
dotnet publish $ProjectPath \`
    -c Release \`
    -r win-x64 \`
    --self-contained true \`
    -p:PublishSingleFile=false \`
    -p:IncludeNativeLibrariesForSelfExtract=true \`
    -o $OutputDir

Copy-Item -Path "..\\LICENSE_NOTICES.md" -Destination $OutputDir -Force
Write-Host "Tamamlandi! Cikti klasoru: $OutputDir" -ForegroundColor Green
`;

export const innoSetupIss = `; ByConverter Inno Setup (.exe) Kurulum Betigi
; Gelistirici: MUHAMMED SERIF OZBAYSAR
; Inno Setup 6 ile derleyerek gercek Windows x64 Setup EXE uretebilirsiniz.

#define MyAppName "ByConverter"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "MUHAMMED SERIF OZBAYSAR"
#define MyAppExeName "ByConverter.App.exe"

[Setup]
AppId={{8D6B4F9A-74C2-4B7E-9A55-BYCONVERTER01}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\\{#MyAppName}
DefaultGroupName={#MyAppName}
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=.\\output
OutputBaseFilename=ByConverter-Setup-x64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\\Turkish.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: ".\\publish\\win-x64\\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\\{#MyAppName}"; Filename: "{app}\\{#MyAppExeName}"
Name: "{autodesktop}\\{#MyAppName}"; Filename: "{app}\\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
`;

export const wixProductWxs = `<?xml version="1.0" encoding="UTF-8"?>
<!-- ByConverter WiX Toolset v4 MSI Kurulum Tanimi -->
<!-- Gelistirici: MUHAMMED SERIF OZBAYSAR -->
<Wix xmlns="http://wixtoolset.org/schemas/v4/wxs">
  <Package
    Name="ByConverter"
    Manufacturer="MUHAMMED SERIF OZBAYSAR"
    Version="1.0.0.0"
    UpgradeCode="8D6B4F9A-74C2-4B7E-9A55-1234567890AB"
    Language="1055"
    Compressed="yes">

    <MajorUpgrade DowngradeErrorMessage="Daha yeni bir ByConverter surumu zaten kurulu." />
    <MediaTemplate EmbedCab="yes" />

    <StandardDirectory Id="ProgramFiles64Folder">
      <Directory Id="INSTALLFOLDER" Name="ByConverter" />
    </StandardDirectory>

    <ComponentGroup Id="ProductComponents" Directory="INSTALLFOLDER">
      <Component Id="MainExecutable" Guid="3F2C4C11-9D3E-4A92-B7E2-111122223333">
        <File Id="ByConverterExe" Source="publish\\win-x64\\ByConverter.App.exe" KeyPath="yes" />
      </Component>
      <Component Id="LicenseNotices" Guid="5A1D7B22-1F4A-4C81-9E3B-444455556666">
        <File Id="LicenseFile" Source="publish\\win-x64\\LICENSE_NOTICES.md" KeyPath="yes" />
      </Component>
    </ComponentGroup>

    <Feature Id="ProductFeature" Title="ByConverter" Level="1">
      <ComponentGroupRef Id="ProductComponents" />
    </Feature>
  </Package>
</Wix>
`;

export const installGuideMd = `# ByConverter — Windows Kurulum ve Derleme Kılavuzu

Geliştirici: **MUHAMMED ŞERİF ÖZBAYSAR**

## Önemli Bilgi
Bu web arayüzü tarayıcı içinde çalıştığından doğrudan imzalı Windows \`.exe\` veya \`.msi\` ikili dosyası burada derlenmez.
Sahte veya çalışmayan bir \`.exe\`/\`.msi\` vermek yerine gerçek Windows kurulum betikleri sunulmaktadır.

## Gereksinimler (Windows 10 / 11 x64)
1. **.NET 10 LTS SDK** (dotnet.microsoft.com)
2. **Inno Setup 6** (.exe kurulum paketi üretmek için) veya **WiX Toolset v4** (.msi paketi için)
3. **FFmpeg & FFprobe** (LGPL/GPL lisansına uygun derleme)
4. İsteğe bağlı: **7-Zip**, **LibreOffice**, **Tesseract OCR (tur)**

## Kurulum Paketi Üretme Adımları
1. \`ByConverter_Windows_Kurulum_Paketi.zip\` arşivini bilgisayarınızda bir klasöre çıkarın.
2. \`src/ByConverter.App\` projeniz hazır olduğunda PowerShell'i açın ve çalıştırın:
   \`./installer/build-windows.ps1\`
3. **.exe Setup için:** \`installer/ByConverter.iss\` dosyasını Inno Setup Compiler ile açıp **Build → Compile** seçin.
   Çıktı: \`installer/output/ByConverter-Setup-x64.exe\`
4. **.msi paketi için:** WiX v4 ile çalıştırın:
   \`wix build installer/Product.wxs -o installer/output/ByConverter-x64.msi\`
`;

export const sqliteSchemaSql = `CREATE TABLE IF NOT EXISTS conversion_history (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  output_name TEXT NOT NULL,
  category TEXT NOT NULL,
  target_format TEXT NOT NULL,
  source_size INTEGER,
  output_size INTEGER,
  duration_ms INTEGER,
  status TEXT NOT NULL,
  gpu_mode TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS queue_items (
  id TEXT PRIMARY KEY,
  source_path TEXT NOT NULL,
  target_format TEXT NOT NULL,
  priority INTEGER DEFAULT 1,
  status TEXT NOT NULL,
  progress REAL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export const localServerPs1 = `# ByConverter Yerel Cevrimdisi Sunucu (Her Tarayici Ile Uyumlu MIME Destegi)
# Gelistirici: MUHAMMED SERIF OZBAYSAR
param(
  [string]$DistDir = (Join-Path $PSScriptRoot "dist"),
  [int]$Port = 4173
)

$ErrorActionPreference = "Stop"
$MimeTypes = @{
  ".html"        = "text/html; charset=utf-8"
  ".htm"         = "text/html; charset=utf-8"
  ".js"          = "application/javascript; charset=utf-8"
  ".mjs"         = "application/javascript; charset=utf-8"
  ".css"         = "text/css; charset=utf-8"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".png"         = "image/png"
  ".jpg"         = "image/jpeg"
  ".jpeg"        = "image/jpeg"
  ".webp"        = "image/webp"
  ".gif"         = "image/gif"
  ".ico"         = "image/x-icon"
  ".wasm"        = "application/wasm"
  ".woff"        = "font/woff"
  ".woff2"       = "font/woff2"
  ".txt"         = "text/plain; charset=utf-8"
}

$prefix = "http://127.0.0.1:$Port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()

while ($listener.IsListening) {
  $context = $listener.GetContext()
  try {
    $rawPath = [System.Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart("/")
    if ([string]::IsNullOrWhiteSpace($rawPath)) { $rawPath = "index.html" }
    $filePath = Join-Path $DistDir ($rawPath -replace "/", "\\")
    if (-not (Test-Path $filePath -PathType Leaf)) {
      $filePath = Join-Path $DistDir "index.html"
    }
    $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
    if ($MimeTypes.ContainsKey($ext)) {
      $context.Response.ContentType = $MimeTypes[$ext]
    } else {
      $context.Response.ContentType = "application/octet-stream"
    }
    $bytes = [System.IO.File]::ReadAllBytes($filePath)
    $context.Response.ContentLength64 = $bytes.Length
    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } finally {
    $context.Response.OutputStream.Close()
  }
}
`;

function sanitizeBatUrl(url: string): string {
  return (url || '')
    .trim()
    .replace(/[\r\n"<>|&^%]/g, '');
}

export function buildOneClickInstallerBat(appUrl: string): string {
  const rawUrl = sanitizeBatUrl(appUrl);
  const isPrivateDev = rawUrl.includes('ais-dev-');
  const fallbackPublicUrl = 'https://bysherif.github.io/ByConverter/';
  const targetUrl = !isPrivateDev && rawUrl ? rawUrl : fallbackPublicUrl;
  const devUrl = isPrivateDev ? rawUrl : '';

  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    'title ByConverter - Windows Kurulumu',
    'color 0B',
    '',
    'echo ========================================================',
    'echo   ByConverter - Evrensel Windows Kurulumu',
    'echo   Tum Tarayicilar Uyumlu (Edge, Chrome, Brave, Opera,',
    'echo   Vivaldi, Yandex, Firefox ve Varsayilan Tarayici)',
    'echo   Gelistirici: MUHAMMED SERIF OZBAYSAR',
    'echo ========================================================',
    'echo.',
    '',
    'if exist "%~dp0src\\ByConverter.App\\ByConverter.App.csproj" goto DOTNET_MODE',
    'if exist "%~dp0ByConverter_Launcher.py" goto TRY_PYTHON',
    'goto CHECK_SOURCE',
    '',
    ':TRY_PYTHON',
    'where py >nul 2>nul',
    'if not errorlevel 1 start "" py "%~dp0ByConverter_Launcher.py"',
    'if not errorlevel 1 exit /b 0',
    'where python >nul 2>nul',
    'if not errorlevel 1 start "" python "%~dp0ByConverter_Launcher.py"',
    'if not errorlevel 1 exit /b 0',
    'goto CHECK_SOURCE',
    '',
    ':DOTNET_MODE',
    'echo [1/3] .NET 10 SDK kontrol ediliyor...',
    'where dotnet >nul 2>nul',
    'if errorlevel 1 winget install --id Microsoft.DotNet.SDK.10 -e --silent --accept-package-agreements --accept-source-agreements',
    'echo [2/3] ByConverter derleniyor...',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\\build-windows.ps1"',
    'if not exist "%~dp0installer\\ByConverter.iss" goto DOTNET_DONE',
    'where iscc >nul 2>nul',
    'if errorlevel 1 winget install --id JRSoftware.InnoSetup -e --silent --accept-package-agreements --accept-source-agreements',
    'echo [3/3] Setup derleniyor ve sessiz kuruluyor...',
    'if exist "C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe" "C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe" "%~dp0installer\\ByConverter.iss"',
    'if exist "%~dp0installer\\output\\ByConverter-Setup-x64.exe" "%~dp0installer\\output\\ByConverter-Setup-x64.exe" /VERYSILENT /NORESTART',
    ':DOTNET_DONE',
    'echo.',
    'echo Tamamlandi!',
    'pause',
    'exit /b 0',
    '',
    ':CHECK_SOURCE',
    'set "TARGET_URL=' + targetUrl + '"',
    'set "DEV_URL=' + devUrl + '"',
    'if exist "%~dp0dist\\index.html" set "TARGET_URL=http://127.0.0.1:4173/"',
    'if exist "%~dp0dist\\index.html" goto START_LOCAL',
    'echo [1/3] Uygulama adresi kontrol ediliyor...',
    'echo       %TARGET_URL%',
    'set "CHECK_URL=%TARGET_URL%"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r=[System.Net.WebRequest]::Create($env:CHECK_URL); $r.Method=\'GET\'; $r.Timeout=7000; $r.AllowAutoRedirect=$true; $resp=$r.GetResponse(); $code=[int]$resp.StatusCode; $resp.Close(); if($code -ge 200 -and $code -lt 400){ exit 0 } else { exit 1 } } catch { exit 1 }"',
    'if not errorlevel 1 goto FIND_BROWSER',
    'goto URL_NOT_READY',
    '',
    ':URL_NOT_READY',
    'echo.',
    'echo [UYARI] Paylasilan uygulama adresi su an erisilebilir degil (HTTP 404 veya cevrimdisi).',
    'echo GitHub Pages henuz aktif edilmemis olabilir.',
    'echo.',
    'echo Ne yapmak istersiniz?',
    'echo   [1] Kendi yayinladiginiz URL adresini girin (Netlify, Vercel, GitHub Pages vb.)',
    'if defined DEV_URL echo   [2] Gelistirme onizleme adresini ac (Google girisi isteyebilir)',
    'echo   [3] GitHub Actions sayfasini ac (Windows .EXE / .MSI indir)',
    'echo   [4] Cikis (bozuk kisayol olusturulmaz)',
    'echo.',
    'set "USER_CHOICE="',
    'set /p "USER_CHOICE=Seciminiz (1/2/3/4): "',
    'if "%USER_CHOICE%"=="1" goto ASK_CUSTOM_URL',
    'if "%USER_CHOICE%"=="2" if defined DEV_URL goto USE_DEV_URL',
    'if "%USER_CHOICE%"=="3" start "" "https://github.com/bysherif/ByConverter/actions"',
    'if "%USER_CHOICE%"=="3" exit /b 0',
    'if "%USER_CHOICE%"=="4" goto CANCEL_EXIT',
    'echo Gecersiz secim. Kurulum iptal edildi.',
    'pause',
    'exit /b 1',
    '',
    ':ASK_CUSTOM_URL',
    'echo.',
    'set "CUSTOM_URL="',
    'set /p "CUSTOM_URL=Calisan web adresini yapistirin (ornek https://siteniz.pages.dev): "',
    'if not defined CUSTOM_URL goto CANCEL_EXIT',
    'set "TARGET_URL=%CUSTOM_URL%"',
    'goto FIND_BROWSER',
    '',
    ':USE_DEV_URL',
    'set "TARGET_URL=%DEV_URL%"',
    'goto FIND_BROWSER',
    '',
    ':CANCEL_EXIT',
    'echo Kurulum iptal edildi. Bozuk kisayol olusturulmadi.',
    'pause',
    'exit /b 0',
    '',
    ':START_LOCAL',
    'echo [1/3] Yerel cevrimdisi sunucu baslatiliyor (http://127.0.0.1:4173/)...',
    'set "DIST_DIR=%~dp0dist"',
    'if exist "%~dp0ByConverter_Server.ps1" start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0ByConverter_Server.ps1" -DistDir "%DIST_DIR%" -Port 4173',
    'if not exist "%~dp0ByConverter_Server.ps1" start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$d=$env:DIST_DIR; $m=@{\'.html\'=\'text/html; charset=utf-8\';\'.js\'=\'application/javascript; charset=utf-8\';\'.mjs\'=\'application/javascript; charset=utf-8\';\'.css\'=\'text/css; charset=utf-8\';\'.json\'=\'application/json\';\'.webmanifest\'=\'application/manifest+json\';\'.svg\'=\'image/svg+xml\';\'.png\'=\'image/png\';\'.jpg\'=\'image/jpeg\';\'.jpeg\'=\'image/jpeg\';\'.webp\'=\'image/webp\';\'.ico\'=\'image/x-icon\';\'.wasm\'=\'application/wasm\';\'.woff2\'=\'font/woff2\'}; $l=New-Object System.Net.HttpListener; $l.Prefixes.Add(\'http://127.0.0.1:4173/\'); $l.Start(); while($l.IsListening){ $c=$l.GetContext(); $p=[Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart(\'/\'); if(-not $p){$p=\'index.html\'}; $f=Join-Path $d ($p -replace \'/\',\'\\\'); if(-not (Test-Path $f -PathType Leaf)){$f=Join-Path $d \'index.html\'}; $e=[IO.Path]::GetExtension($f).ToLower(); if($m.ContainsKey($e)){$c.Response.ContentType=$m[$e]}else{$c.Response.ContentType=\'application/octet-stream\'}; $b=[IO.File]::ReadAllBytes($f); $c.Response.ContentLength64=$b.Length; $c.Response.OutputStream.Write($b,0,$b.Length); $c.Response.OutputStream.Close() }"',
    'timeout /t 1 /nobreak >nul',
    'goto FIND_BROWSER',
    '',
    ':FIND_BROWSER',
    'set "BROWSER="',
    'set "MODE=DEFAULT"',
    'set "BNAME=Varsayilan Tarayici"',
    'set "DEF_ID="',
    'for /f "tokens=3" %%A in (\'reg query "HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice" /v ProgId 2^>nul ^| find /i "ProgId"\') do set "DEF_ID=%%A"',
    '',
    'if /i "%DEF_ID%"=="ChromeHTML" call :CHECK_CHROME',
    'if not defined BROWSER if /i "%DEF_ID%"=="BraveHTML" call :CHECK_BRAVE',
    'if not defined BROWSER if /i "%DEF_ID%"=="MSEdgeHTM" call :CHECK_EDGE',
    'if not defined BROWSER if /i "%DEF_ID%"=="OperaStable" call :CHECK_OPERA',
    'if not defined BROWSER if /i "%DEF_ID%"=="OperaGXStable" call :CHECK_OPERAGX',
    'if not defined BROWSER if /i "%DEF_ID%"=="VivaldiHTM" call :CHECK_VIVALDI',
    'if not defined BROWSER if /i "%DEF_ID%"=="YandexHTML" call :CHECK_YANDEX',
    'if not defined BROWSER if defined DEF_ID if /i "%DEF_ID:~0,7%"=="Firefox" call :CHECK_FIREFOX',
    '',
    'if not defined BROWSER call :CHECK_EDGE',
    'if not defined BROWSER call :CHECK_CHROME',
    'if not defined BROWSER call :CHECK_BRAVE',
    'if not defined BROWSER call :CHECK_VIVALDI',
    'if not defined BROWSER call :CHECK_OPERA',
    'if not defined BROWSER call :CHECK_OPERAGX',
    'if not defined BROWSER call :CHECK_YANDEX',
    'if not defined BROWSER call :CHECK_FIREFOX',
    'goto CREATE_SHORTCUT',
    '',
    ':CHECK_EDGE',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Microsoft Edge"',
    'exit /b 0',
    '',
    ':CHECK_CHROME',
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Google Chrome"',
    'exit /b 0',
    '',
    ':CHECK_BRAVE',
    'if exist "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" set "BROWSER=%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" set "BROWSER=%ProgramFiles(x86)%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
    'if not defined BROWSER if exist "%LocalAppData%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" set "BROWSER=%LocalAppData%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Brave"',
    'exit /b 0',
    '',
    ':CHECK_VIVALDI',
    'if exist "%LocalAppData%\\Vivaldi\\Application\\vivaldi.exe" set "BROWSER=%LocalAppData%\\Vivaldi\\Application\\vivaldi.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Vivaldi\\Application\\vivaldi.exe" set "BROWSER=%ProgramFiles%\\Vivaldi\\Application\\vivaldi.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Vivaldi\\Application\\vivaldi.exe" set "BROWSER=%ProgramFiles(x86)%\\Vivaldi\\Application\\vivaldi.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Vivaldi"',
    'exit /b 0',
    '',
    ':CHECK_OPERA',
    'if exist "%LocalAppData%\\Programs\\Opera\\opera.exe" set "BROWSER=%LocalAppData%\\Programs\\Opera\\opera.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Opera\\opera.exe" set "BROWSER=%ProgramFiles%\\Opera\\opera.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Opera\\opera.exe" set "BROWSER=%ProgramFiles(x86)%\\Opera\\opera.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Opera"',
    'exit /b 0',
    '',
    ':CHECK_OPERAGX',
    'if exist "%LocalAppData%\\Programs\\Opera GX\\opera.exe" set "BROWSER=%LocalAppData%\\Programs\\Opera GX\\opera.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Opera GX\\opera.exe" set "BROWSER=%ProgramFiles%\\Opera GX\\opera.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Opera GX"',
    'exit /b 0',
    '',
    ':CHECK_YANDEX',
    'if exist "%LocalAppData%\\Yandex\\YandexBrowser\\Application\\browser.exe" set "BROWSER=%LocalAppData%\\Yandex\\YandexBrowser\\Application\\browser.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Yandex\\YandexBrowser\\Application\\browser.exe" set "BROWSER=%ProgramFiles%\\Yandex\\YandexBrowser\\Application\\browser.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Yandex\\YandexBrowser\\Application\\browser.exe" set "BROWSER=%ProgramFiles(x86)%\\Yandex\\YandexBrowser\\Application\\browser.exe"',
    'if defined BROWSER set "MODE=APP"',
    'if defined BROWSER set "BNAME=Yandex Browser"',
    'exit /b 0',
    '',
    ':CHECK_FIREFOX',
    'if exist "%ProgramFiles%\\Mozilla Firefox\\firefox.exe" set "BROWSER=%ProgramFiles%\\Mozilla Firefox\\firefox.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Mozilla Firefox\\firefox.exe" set "BROWSER=%ProgramFiles(x86)%\\Mozilla Firefox\\firefox.exe"',
    'if not defined BROWSER if exist "%LocalAppData%\\Mozilla Firefox\\firefox.exe" set "BROWSER=%LocalAppData%\\Mozilla Firefox\\firefox.exe"',
    'if defined BROWSER set "MODE=FF"',
    'if defined BROWSER set "BNAME=Mozilla Firefox"',
    'exit /b 0',
    '',
    ':CREATE_SHORTCUT',
    'echo [2/3] Secilen tarayici: %BNAME%',
    'echo [3/3] Masaustu ve Baslat Menusu kisayolu olusturuluyor...',
    'if "%MODE%"=="DEFAULT" goto CREATE_URL_SHORTCUT',
    'if "%MODE%"=="FF" set "APP_ARGS=-new-window %TARGET_URL%"',
    'if "%MODE%"=="APP" set "APP_ARGS=--app=%TARGET_URL%"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws=New-Object -ComObject WScript.Shell; $d=[Environment]::GetFolderPath(\'Desktop\'); $sm=[Environment]::GetFolderPath(\'Programs\'); foreach($dir in @($d,$sm)){ $s=$ws.CreateShortcut((Join-Path $dir \'ByConverter.lnk\')); $s.TargetPath=$env:BROWSER; $s.Arguments=$env:APP_ARGS; $s.Description=\'ByConverter\'; $s.IconLocation=$env:BROWSER + \',0\'; $s.Save() }"',
    'if errorlevel 1 goto CREATE_URL_SHORTCUT',
    'if "%MODE%"=="FF" start "" "%BROWSER%" -new-window "%TARGET_URL%"',
    'if "%MODE%"=="APP" start "" "%BROWSER%" "--app=%TARGET_URL%"',
    'echo.',
    'echo KURULUM TAMAMLANDI! (%BNAME%)',
    'echo Masaustu ve Baslat Menusunde ByConverter kisayolu olusturuldu.',
    'timeout /t 2 >nul',
    'exit /b 0',
    '',
    ':CREATE_URL_SHORTCUT',
    'echo Evrensel web kisayolu (.url) olusturuluyor (tum tarayicilar ile acilir)...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$nl=[Environment]::NewLine; $c=\'[InternetShortcut]\' + $nl + \'URL=\' + $env:TARGET_URL + $nl; foreach($dir in @([Environment]::GetFolderPath(\'Desktop\'),[Environment]::GetFolderPath(\'Programs\'))){ [IO.File]::WriteAllText((Join-Path $dir \'ByConverter.url\'), $c) }"',
    'start "" "%TARGET_URL%"',
    'echo.',
    'echo KURULUM TAMAMLANDI! Varsayilan tarayicinizda acildi.',
    'timeout /t 2 >nul',
    'exit /b 0',
    '',
  ];

  return lines.join('\r\n');
}

export async function generateWindowsInstallerPackZip(appUrl = ''): Promise<Blob> {
  const zip = new JSZip();
  zip.file('ByConverter_Tek_Tikla_Kur.bat', buildOneClickInstallerBat(appUrl));
  zip.file('ByConverter_Launcher.py', pythonLauncherPy);
  zip.file('ByConverter_Server.ps1', localServerPs1);
  zip.file('KURULUM_KILAVUZU.md', installGuideMd);
  zip.file('LICENSE_NOTICES.md', licenseNoticesText);
  zip.file('desktop/ByConverter.wxs', wixPyMsiWxs);
  zip.file('installer/build-windows.ps1', buildWindowsPs1);
  zip.file('installer/ByConverter.iss', innoSetupIss);
  zip.file('installer/Product.wxs', wixProductWxs);
  zip.file('src/ByConverter.Data/schema.sql', sqliteSchemaSql);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
