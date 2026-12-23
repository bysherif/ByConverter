import React, { useEffect, useState } from 'react';
import {
  FileText,
  Merge,
  Scissors,
  RotateCw,
  Image as ImageIcon,
  Download,
  CheckCircle2,
  AlertCircle,
  Minimize2,
  Trash2,
  Stamp,
  Hash,
  Tag,
  Images,
  FileMinus,
  AlertTriangle,
  FileType2,
} from 'lucide-react';
import { AppSettings, HistoryRecord, Language } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { DropZone } from '../components/DropZone';
import { DesktopBoundaryNotice } from '../components/DesktopBoundaryNotice';
import { docxToPdf, pdfToDocx } from '../engines/wordEngine';
import {
  addPageNumbersToPdf,
  compressPdf,
  editPdfMetadata,
  extractKeepPagesPdf,
  imagesToPdf,
  inspectPdf,
  mergePdfs,
  pdfToImagesZip,
  rotatePdfPages,
  splitPdfToZip,
  textToPdfTurkishSafe,
  watermarkPdf,
} from '../engines/pdfEngine';
import {
  buildOutputFileName,
  formatBytes,
  formatDuration,
  generateId,
  percentSaved,
  triggerDownload,
} from '../utils/format';

interface PdfViewProps {
  language: Language;
  settings: AppSettings;
  initialFiles: File[];
  onRecordHistory: (record: HistoryRecord) => void;
}

type PdfTab =
  | 'compress'
  | 'word2pdf'
  | 'pdf2word'
  | 'img2pdf'
  | 'pdf2img'
  | 'merge'
  | 'split'
  | 'keep'
  | 'rotate'
  | 'watermark'
  | 'pagenums'
  | 'metadata'
  | 'txt2pdf';

export const PdfView: React.FC<PdfViewProps> = ({
  language,
  settings,
  initialFiles,
  onRecordHistory,
}) => {
  const t = getT(language);
  const [tab, setTab] = useState<PdfTab>('compress');
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});

  // Compress settings
  const [compressMode, setCompressMode] = useState<'light' | 'balanced' | 'strong' | 'custom'>('balanced');
  const [customDpiScale, setCustomDpiScale] = useState(1.4);
  const [customQuality, setCustomQuality] = useState(65);
  const [grayscale, setGrayscale] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(true);

  // PDF -> Images settings
  const [imgOutFormat, setImgOutFormat] = useState<'png' | 'jpeg'>('jpeg');
  const [imgOutScale, setImgOutScale] = useState(1.8);

  // PDF -> Word settings
  const [wordPageBreaks, setWordPageBreaks] = useState(true);
  const [wordFont, setWordFont] = useState('Calibri');

  // Range / Rotate / Watermark / PageNums / Metadata
  const [rangeText, setRangeText] = useState('1-2');
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [wmText, setWmText] = useState('GİZLİ');
  const [wmOpacity, setWmOpacity] = useState(25);
  const [wmFontSize, setWmFontSize] = useState(44);
  const [pageNumPos, setPageNumPos] = useState<'bottom-center' | 'bottom-right' | 'bottom-left'>('bottom-center');

  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaSubject, setMetaSubject] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');

  // TXT/HTML -> PDF
  const [docTitle, setDocTitle] = useState('ByConverter Belge');
  const [docText, setDocText] = useState('');

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    name: string;
    ms: number;
    srcSize: number;
    note?: string;
    warning?: string;
    previews?: string[];
  } | null>(null);

  useEffect(() => {
    if (initialFiles.length > 0) {
      const first = initialFiles[0];
      const lower = first.name.toLowerCase();
      if (lower.endsWith('.docx') || lower.endsWith('.doc')) setTab('word2pdf');
      else if (lower.endsWith('.pdf')) setTab('compress');
      else if (first.type.startsWith('text/') || /\.(txt|html|md)$/i.test(lower)) {
        setTab('txt2pdf');
        first.text().then((txt) => setDocText(txt)).catch(() => {});
      } else {
        setTab('img2pdf');
      }
      setFiles(initialFiles);
    }
  }, [initialFiles]);

  useEffect(() => {
    files.forEach((f) => {
      if (f.name.toLowerCase().endsWith('.pdf')) {
        const key = `${f.name}_${f.size}`;
        if (pageCounts[key] === undefined) {
          inspectPdf(f)
            .then((info) => {
              setPageCounts((prev) => ({ ...prev, [key]: info.pageCount }));
              if (tab === 'metadata' && f === files[0]) {
                setMetaTitle(info.title);
                setMetaAuthor(info.author);
                setMetaSubject(info.subject);
                setMetaKeywords(info.keywords);
              }
            })
            .catch(() => {});
        }
      }
    });
  }, [files, pageCounts, tab]);

  // Load existing metadata when switching to metadata tab
  useEffect(() => {
    if (tab === 'metadata' && files[0]?.name.toLowerCase().endsWith('.pdf')) {
      inspectPdf(files[0])
        .then((info) => {
          setMetaTitle(info.title);
          setMetaAuthor(info.author);
          setMetaSubject(info.subject);
          setMetaKeywords(info.keywords);
        })
        .catch(() => {});
    }
  }, [tab, files]);

  const tabs: Array<{ id: PdfTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'compress', label: language === 'tr' ? 'PDF Küçült' : 'Compress PDF', icon: Minimize2 },
    { id: 'word2pdf', label: language === 'tr' ? 'Word → PDF' : 'Word → PDF', icon: FileType2 },
    { id: 'pdf2word', label: language === 'tr' ? 'PDF → Word' : 'PDF → Word', icon: FileText },
    { id: 'img2pdf', label: language === 'tr' ? 'Görsel → PDF' : 'Image → PDF', icon: ImageIcon },
    { id: 'pdf2img', label: language === 'tr' ? 'PDF → Görsel' : 'PDF → Image', icon: Images },
    { id: 'merge', label: language === 'tr' ? 'Birleştir' : 'Merge', icon: Merge },
    { id: 'split', label: language === 'tr' ? 'Böl (ZIP)' : 'Split (ZIP)', icon: Scissors },
    { id: 'keep', label: language === 'tr' ? 'Sayfa Sil/Tut' : 'Keep Pages', icon: FileMinus },
    { id: 'rotate', label: language === 'tr' ? 'Döndür' : 'Rotate', icon: RotateCw },
    { id: 'watermark', label: language === 'tr' ? 'Filigran' : 'Watermark', icon: Stamp },
    { id: 'pagenums', label: language === 'tr' ? 'Sayfa No' : 'Page #', icon: Hash },
    { id: 'metadata', label: 'Metadata', icon: Tag },
    { id: 'txt2pdf', label: language === 'tr' ? 'TXT/HTML → PDF' : 'TXT/HTML → PDF', icon: FileText },
  ];

  const multiFileTab = tab === 'img2pdf' || tab === 'merge';
  const showRangeInput = tab === 'split' || tab === 'keep' || tab === 'pdf2img';

  const runAction = async () => {
    setBusy(true);
    setProgress(0);
    setError(null);
    setResult(null);
    const start = performance.now();
    try {
      let blob: Blob;
      let outName = `byconverter${settings.outputSuffix}.pdf`;
      let srcSize = files.reduce((s, f) => s + f.size, 0);
      let op = '';
      let note = '';
      let warning = '';
      let targetFormat = 'pdf';
      let previews: string[] | undefined;

      if (tab === 'compress') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        const res = await compressPdf(
          files[0],
          {
            mode: compressMode,
            dpiScale: customDpiScale,
            jpegQuality: customQuality / 100,
            grayscale,
            stripMetadata,
          },
          setProgress
        );
        blob = res.blob;
        outName = buildOutputFileName(files[0].name, 'pdf', '_kucultulmus');
        op = `PDF Küçült (${compressMode})`;
        note = `${res.pageCount} ${language === 'tr' ? 'sayfa' : 'pages'} · ${
          res.rasterized
            ? language === 'tr'
              ? 'Görüntü sıkıştırma uygulandı'
              : 'Image stream compression'
            : language === 'tr'
              ? 'Vektör/yapısal optimizasyon'
              : 'Structural optimization'
        }`;
        if (res.largerThanSource) {
          warning =
            language === 'tr'
              ? 'Bu PDF zaten çok hafif (çoğunlukla metin tabanlı) olduğu için sıkıştırılan çıktı orijinalden daha büyük çıktı. "Hafif (Yapısal)" modu veya orijinal dosyayı kullanmanız önerilir.'
              : 'This PDF is already very compact (mostly vector text), so re-encoding did not reduce its size. Try Light (Structural) mode or keep the original file.';
        }
      } else if (tab === 'word2pdf') {
        if (!files[0]) throw new Error('Lütfen bir Word (.docx) dosyası seçin.');
        srcSize = files[0].size;
        const res = await docxToPdf(files[0], setProgress);
        blob = res.blob;
        outName = buildOutputFileName(files[0].name, 'pdf', settings.outputSuffix);
        op = 'Word (.docx) → PDF';
        note = `${res.pageCount} ${language === 'tr' ? 'sayfa' : 'pages'} · ${res.blockCount} ${language === 'tr' ? 'blok' : 'blocks'}`;
        if (res.warnings.length > 0) {
          warning =
            language === 'tr'
              ? 'Bazı özel Word stilleri/nesneleri basitleştirilerek aktarıldı. Birebir karmaşık düzenler için Windows .NET 10 (LibreOffice) sürümü önerilir.'
              : 'Some complex Word styles/objects were simplified. For exact complex layouts, LibreOffice in the Windows .NET 10 build is recommended.';
        }
      } else if (tab === 'pdf2word') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        const res = await pdfToDocx(
          files[0],
          { preservePageBreaks: wordPageBreaks, fontFamily: wordFont },
          setProgress
        );
        blob = res.blob;
        targetFormat = 'docx';
        outName = buildOutputFileName(files[0].name, 'docx', settings.outputSuffix);
        op = 'PDF → Word (.docx)';
        note = `${res.pageCount} ${language === 'tr' ? 'sayfa' : 'pages'} · ${res.extractedChars.toLocaleString()} ${language === 'tr' ? 'karakter' : 'chars'}`;
        if (res.isLikelyScanned) {
          warning =
            language === 'tr'
              ? 'Bu PDF çok az seçilebilir metin içeriyor (taranmış görsel PDF olabilir). Görseldeki yazıları Word’e aktarmak için Windows .NET 10 sürümündeki Türkçe OCR (Tesseract) gerekir.'
              : 'This PDF contains almost no selectable text (likely scanned images). Use Tesseract OCR in the Windows .NET 10 build for scanned PDFs.';
        }
      } else if (tab === 'img2pdf') {
        blob = await imagesToPdf(files);
        outName = `gorseller${settings.outputSuffix}.pdf`;
        op = 'Image → PDF';
      } else if (tab === 'pdf2img') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        const res = await pdfToImagesZip(
          files[0],
          { format: imgOutFormat, scale: imgOutScale, rangeText: rangeText.trim() || undefined },
          setProgress
        );
        blob = res.blob;
        previews = res.previews;
        targetFormat = 'zip';
        outName = buildOutputFileName(files[0].name, 'zip', '_gorseller');
        op = `PDF → ${imgOutFormat.toUpperCase()} ZIP`;
        note = `${res.count} ${language === 'tr' ? 'sayfa görsel olarak çıkarıldı' : 'pages exported as images'}`;
      } else if (tab === 'merge') {
        blob = await mergePdfs(files);
        outName = `birlesik${settings.outputSuffix}.pdf`;
        op = 'PDF Merge';
      } else if (tab === 'split') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        const res = await splitPdfToZip(files[0], rangeText);
        blob = res.blob;
        outName = buildOutputFileName(files[0].name, 'zip', '_sayfalar');
        op = 'PDF Split';
        targetFormat = 'zip';
        note = `${res.count} ${language === 'tr' ? 'sayfa ayrı PDF olarak ZIP içine ayrıldı' : 'pages split to ZIP'}`;
      } else if (tab === 'keep') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        const res = await extractKeepPagesPdf(files[0], rangeText);
        blob = res.blob;
        outName = buildOutputFileName(files[0].name, 'pdf', '_secili');
        op = 'PDF Keep Pages';
        note = `${res.keptCount} / ${res.totalCount} ${language === 'tr' ? 'sayfa korundu' : 'pages kept'}`;
      } else if (tab === 'rotate') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        blob = await rotatePdfPages(files[0], rotateAngle);
        outName = buildOutputFileName(files[0].name, 'pdf', `_rot${rotateAngle}`);
        op = `PDF Rotate ${rotateAngle}°`;
      } else if (tab === 'watermark') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        blob = await watermarkPdf(files[0], wmText, wmOpacity / 100, wmFontSize);
        outName = buildOutputFileName(files[0].name, 'pdf', '_filigran');
        op = 'PDF Watermark';
      } else if (tab === 'pagenums') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        blob = await addPageNumbersToPdf(files[0], pageNumPos);
        outName = buildOutputFileName(files[0].name, 'pdf', '_sayfano');
        op = 'PDF Page Numbers';
      } else if (tab === 'metadata') {
        if (!files[0]) throw new Error('Lütfen bir PDF dosyası seçin.');
        srcSize = files[0].size;
        blob = await editPdfMetadata(files[0], {
          title: metaTitle,
          author: metaAuthor,
          subject: metaSubject,
          keywords: metaKeywords,
        });
        outName = buildOutputFileName(files[0].name, 'pdf', '_meta');
        op = 'PDF Metadata';
      } else {
        const cleanText =
          docText.includes('<') && docText.includes('>')
            ? new DOMParser().parseFromString(docText, 'text/html').body.innerText
            : docText;
        srcSize = new Blob([cleanText]).size;
        blob = await textToPdfTurkishSafe(cleanText, docTitle);
        outName = `${docTitle.replace(/[^a-zA-Z0-9ğüşöçıİĞÜŞÖÇ_-]/g, '_') || 'belge'}.pdf`;
        op = 'TXT/HTML → PDF';
      }

      const ms = performance.now() - start;
      setResult({ blob, name: outName, ms, srcSize, note, warning, previews });
      onRecordHistory({
        id: generateId(),
        fileName: files[0]?.name || docTitle,
        outputName: outName,
        category: 'pdf',
        operation: op,
        targetFormat,
        sourceSize: srcSize,
        outputSize: blob.size,
        durationMs: ms,
        status: 'completed',
        timestamp: Date.now(),
        gpuMode: 'pdf-lib / pdf.js',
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
          {language === 'tr' ? 'PDF Küçültme ve Belge İşleme Merkezi' : 'PDF Compressor & Document Center'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {language === 'tr'
            ? 'PDF küçültme, Word (.docx) ↔ PDF, PDF→görsel, birleştirme, bölme, sayfa silme, döndürme, filigran, sayfa no, metadata ve Türkçe TXT→PDF. '
            : 'PDF compression, Word (.docx) ↔ PDF, PDF-to-image, merge, split, page removal, rotate, watermark, page numbers, metadata, and Turkish TXT-to-PDF. '}
          <span className="text-[#059669] dark:text-[#10B981]">{t.common.webReadyNote}</span>
        </p>
      </div>

      <DesktopBoundaryNotice
        title={language === 'tr' ? 'Excel / PowerPoint, Eski .DOC ve Türkçe OCR Modülü' : 'Excel / PowerPoint, Legacy .DOC & Turkish OCR'}
        description={
          language === 'tr'
            ? 'Word (.docx) ↔ PDF doğrudan tarayıcıda gerçek çıktı üretir. XLSX/PPTX dönüştürme, eski ikili .doc dosyaları ve taranmış belgeler için Türkçe OCR Windows .NET 10 sürümünde LibreOffice / Tesseract ile çalışır.'
            : 'Word (.docx) ↔ PDF runs natively in your browser with real downloadable files. XLSX/PPTX, legacy binary .doc files, and scanned-document OCR use LibreOffice / Tesseract in the Windows .NET 10 build.'
        }
      />

      {/* Tool Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-[#1E2C45] dark:bg-[#131C2E]">
        {tabs.map((tb) => {
          const Icon = tb.icon;
          const active = tab === tb.id;
          return (
            <button
              key={tb.id}
              onClick={() => {
                setTab(tb.id);
                setError(null);
                setResult(null);
                setProgress(0);
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#182338] dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'txt2pdf' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2C45] dark:bg-[#131C2E]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder={language === 'tr' ? 'Belge başlığı' : 'Document title'}
              className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
            />
            <label className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-200">
              {language === 'tr' ? 'TXT / HTML Yükle' : 'Load TXT / HTML'}
              <input
                type="file"
                accept=".txt,.html,.htm,.md"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setDocTitle(f.name.replace(/\.[^.]+$/, ''));
                    setDocText(await f.text());
                  }
                }}
              />
            </label>
          </div>
          <textarea
            rows={9}
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            placeholder={
              language === 'tr'
                ? 'Buraya metin veya HTML yapıştırın. Türkçe karakterler (ç, ğ, ı, İ, ö, ş, ü) tam desteklenir.'
                : 'Paste plain text or HTML here. Full Turkish & UTF-8 characters are supported.'
            }
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-[#2563EB] focus:outline-none dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
          />
          <button
            disabled={busy || !docText.trim()}
            onClick={runAction}
            className="cursor-pointer rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {busy ? t.common.processing : language === 'tr' ? 'PDF Oluştur' : 'Generate PDF'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <DropZone
            compact
            multiple={multiFileTab}
            accept={
              tab === 'img2pdf'
                ? 'image/*'
                : tab === 'word2pdf'
                  ? '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                  : '.pdf,application/pdf'
            }
            title={
              tab === 'img2pdf'
                ? language === 'tr'
                  ? 'PDF yapılacak görselleri bırakın'
                  : 'Drop images to combine into PDF'
                : tab === 'word2pdf'
                  ? language === 'tr'
                    ? 'PDF’e dönüştürülecek Word (.docx) dosyasını bırakın'
                    : 'Drop a Word (.docx) file to convert to PDF'
                  : tab === 'pdf2word'
                    ? language === 'tr'
                      ? 'Word’e (.docx) dönüştürülecek PDF dosyasını bırakın'
                      : 'Drop a PDF file to convert to Word (.docx)'
                    : tab === 'compress'
                      ? language === 'tr'
                        ? 'Küçültülecek PDF dosyasını bırakın'
                        : 'Drop a PDF file to compress'
                      : language === 'tr'
                        ? 'PDF dosyası bırakın'
                        : 'Drop PDF file(s) here'
            }
            subtitle={
              tab === 'img2pdf'
                ? 'JPG · PNG · WEBP · BMP'
                : tab === 'word2pdf'
                  ? 'DOCX (Microsoft Word OpenXML)'
                  : 'PDF'
            }
            buttonLabel={t.common.addFiles}
            onFilesSelected={(selected) =>
              setFiles((prev) => (multiFileTab ? [...prev, ...selected] : [selected[0]]))
            }
          />

          {/* Selected Files & Tool Options */}
          {files.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-[#1E2C45] dark:bg-[#131C2E]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#1E2C45]">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {language === 'tr' ? 'Seçilen Dosyalar' : 'Selected Files'} ({files.length})
                </span>
                <button
                  onClick={() => setFiles([])}
                  className="cursor-pointer text-xs text-slate-500 hover:text-[#DC2626]"
                >
                  {t.common.clear}
                </button>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C45]/70">
                {files.map((f, idx) => {
                  const key = `${f.name}_${f.size}`;
                  const pc = pageCounts[key];
                  return (
                    <li key={`${key}_${idx}`} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900 dark:text-white">{f.name}</div>
                        <div className="font-mono text-xs tabular-nums text-slate-500">
                          {formatBytes(f.size)}{' '}
                          {pc !== undefined ? `· ${pc} ${language === 'tr' ? 'sayfa' : 'pages'}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="cursor-pointer p-1 text-slate-400 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Contextual Parameters */}
              <div className="space-y-4 border-t border-slate-200 px-4 py-4 dark:border-[#1E2C45]">
                {tab === 'compress' && (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        {language === 'tr' ? 'Sıkıştırma Seviyesi' : 'Compression Level'}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            {
                              id: 'light',
                              title: language === 'tr' ? 'Hafif (Yapısal)' : 'Light (Structural)',
                              desc: language === 'tr' ? 'Metin vektörleri korunur' : 'Keeps sharp vector text',
                            },
                            {
                              id: 'balanced',
                              title: language === 'tr' ? 'Dengeli (Önerilen)' : 'Balanced (Best)',
                              desc: '~108 DPI · JPEG %65',
                            },
                            {
                              id: 'strong',
                              title: language === 'tr' ? 'Güçlü Küçültme' : 'Strong Compress',
                              desc: '~80 DPI · JPEG %45',
                            },
                            {
                              id: 'custom',
                              title: language === 'tr' ? 'Özel Ayar' : 'Custom',
                              desc: language === 'tr' ? 'DPI ve kalite seç' : 'Pick DPI & quality',
                            },
                          ] as const
                        ).map((preset) => (
                          <button
                            key={preset.id}
                            onClick={() => setCompressMode(preset.id)}
                            className={`cursor-pointer rounded-lg border p-2.5 text-left transition-colors ${
                              compressMode === preset.id
                                ? 'border-[#2563EB] bg-[#2563EB]/10 dark:bg-[#2563EB]/18'
                                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-[#243450] dark:bg-[#0B1120] dark:hover:bg-[#182338]'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              {preset.title}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {preset.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {compressMode === 'custom' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-600 dark:text-slate-300">
                              {language === 'tr' ? 'Çözünürlük Ölçeği' : 'Render Scale (DPI)'}
                            </span>
                            <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#22D3EE]">
                              ~{Math.round(customDpiScale * 72)} DPI
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.8}
                            max={2.2}
                            step={0.1}
                            value={customDpiScale}
                            onChange={(e) => setCustomDpiScale(Number(e.target.value))}
                            className="w-full accent-[#2563EB]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-600 dark:text-slate-300">
                              {language === 'tr' ? 'JPEG Kalitesi' : 'JPEG Quality'}
                            </span>
                            <span className="font-mono tabular-nums text-[#2563EB] dark:text-[#22D3EE]">
                              {customQuality}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={25}
                            max={90}
                            value={customQuality}
                            onChange={(e) => setCustomQuality(Number(e.target.value))}
                            className="w-full accent-[#2563EB]"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-5 text-xs">
                      {compressMode !== 'light' && (
                        <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={grayscale}
                            onChange={(e) => setGrayscale(e.target.checked)}
                            className="accent-[#2563EB]"
                          />
                          {language === 'tr'
                            ? 'Gri tonlama (Siyah-Beyaz, ekstra küçültür)'
                            : 'Grayscale (Black & White, smaller file)'}
                        </label>
                      )}
                      <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={stripMetadata}
                          onChange={(e) => setStripMetadata(e.target.checked)}
                          className="accent-[#2563EB]"
                        />
                        {language === 'tr' ? 'Metadata bilgisini temizle' : 'Strip metadata'}
                      </label>
                    </div>
                  </div>
                )}

                {tab === 'pdf2word' && (
                  <div className="flex flex-wrap items-center gap-5 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={wordPageBreaks}
                        onChange={(e) => setWordPageBreaks(e.target.checked)}
                        className="accent-[#2563EB]"
                      />
                      {language === 'tr' ? 'PDF sayfa sonlarını koru' : 'Preserve PDF page breaks'}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">{language === 'tr' ? 'Yazı Tipi:' : 'Font:'}</span>
                      <select
                        value={wordFont}
                        onChange={(e) => setWordFont(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      >
                        <option value="Calibri">Calibri</option>
                        <option value="Arial">Arial</option>
                        <option value="Times New Roman">Times New Roman</option>
                        <option value="Segoe UI">Segoe UI</option>
                      </select>
                    </div>
                  </div>
                )}

                {tab === 'pdf2img' && (
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">{t.common.format}:</span>
                      <select
                        value={imgOutFormat}
                        onChange={(e) => setImgOutFormat(e.target.value as 'png' | 'jpeg')}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      >
                        <option value="jpeg">JPG</option>
                        <option value="png">PNG</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">{language === 'tr' ? 'Kalite (DPI):' : 'Resolution:'}</span>
                      <select
                        value={imgOutScale}
                        onChange={(e) => setImgOutScale(Number(e.target.value))}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      >
                        <option value={1.2}>Standart (~86 DPI)</option>
                        <option value={1.8}>Yüksek (~130 DPI)</option>
                        <option value={2.5}>Baskı (~180 DPI)</option>
                      </select>
                    </div>
                  </div>
                )}

                {showRangeInput && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      {tab === 'keep'
                        ? language === 'tr'
                          ? 'Korunacak Sayfalar (örn: 1, 3-5):'
                          : 'Pages to Keep (e.g. 1, 3-5):'
                        : language === 'tr'
                          ? 'Sayfa Aralığı (örn: 1-3, 5):'
                          : 'Page Range (e.g. 1-3, 5):'}
                    </span>
                    <input
                      type="text"
                      value={rangeText}
                      onChange={(e) => setRangeText(e.target.value)}
                      placeholder="1-3, 5"
                      className="w-36 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                    />
                  </div>
                )}

                {tab === 'rotate' && (
                  <div className="flex items-center gap-1.5">
                    {([90, 180, 270] as const).map((deg) => (
                      <button
                        key={deg}
                        onClick={() => setRotateAngle(deg)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-mono font-semibold border ${
                          rotateAngle === deg
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                )}

                {tab === 'watermark' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-slate-500">{language === 'tr' ? 'Filigran Metni' : 'Watermark Text'}</label>
                      <input
                        type="text"
                        value={wmText}
                        onChange={(e) => setWmText(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-500">
                        {language === 'tr' ? 'Opaklık' : 'Opacity'} ({wmOpacity}%)
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        value={wmOpacity}
                        onChange={(e) => setWmOpacity(Number(e.target.value))}
                        className="mt-2.5 w-full accent-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label className="text-slate-500">
                        {language === 'tr' ? 'Boyut' : 'Size'} ({wmFontSize}px)
                      </label>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        value={wmFontSize}
                        onChange={(e) => setWmFontSize(Number(e.target.value))}
                        className="mt-2.5 w-full accent-[#2563EB]"
                      />
                    </div>
                  </div>
                )}

                {tab === 'pagenums' && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">{language === 'tr' ? 'Konum:' : 'Position:'}</span>
                    {(
                      [
                        { id: 'bottom-left', label: language === 'tr' ? 'Alt Sol' : 'Bottom Left' },
                        { id: 'bottom-center', label: language === 'tr' ? 'Alt Orta' : 'Bottom Center' },
                        { id: 'bottom-right', label: language === 'tr' ? 'Alt Sağ' : 'Bottom Right' },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        onClick={() => setPageNumPos(pos.id)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 font-medium ${
                          pageNumPos === pos.id
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-[#243450] dark:bg-[#0B1120] dark:text-slate-300'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                )}

                {tab === 'metadata' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-500">{language === 'tr' ? 'Başlık' : 'Title'}</label>
                      <input
                        type="text"
                        value={metaTitle}
                        onChange={(e) => setMetaTitle(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-500">{language === 'tr' ? 'Yazar' : 'Author'}</label>
                      <input
                        type="text"
                        value={metaAuthor}
                        onChange={(e) => setMetaAuthor(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-500">{language === 'tr' ? 'Konu' : 'Subject'}</label>
                      <input
                        type="text"
                        value={metaSubject}
                        onChange={(e) => setMetaSubject(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-500">
                        {language === 'tr' ? 'Anahtar Kelimeler (virgülle)' : 'Keywords (comma-separated)'}
                      </label>
                      <input
                        type="text"
                        value={metaKeywords}
                        onChange={(e) => setMetaKeywords(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-[#243450] dark:bg-[#0B1120] dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 pt-1">
                  {busy && progress > 0 ? (
                    <div className="flex-1 max-w-xs h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#1E2C45]">
                      <div
                        className="h-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] transition-all duration-150"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">{t.common.localOnly}</span>
                  )}
                  <button
                    disabled={busy}
                    onClick={runAction}
                    className="cursor-pointer rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
                  >
                    {busy
                      ? progress > 0
                        ? `${t.common.processing} ${progress}%`
                        : t.common.processing
                      : tab === 'compress'
                        ? language === 'tr'
                          ? 'PDF Küçült'
                          : 'Compress PDF'
                        : t.common.process}
                  </button>
                </div>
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
        <div className="space-y-3 rounded-xl border border-[#10B981]/35 bg-[#10B981]/8 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                <span>{result.name}</span>
              </div>
              <div className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {formatBytes(result.srcSize)} → {formatBytes(result.blob.size)} ·{' '}
                <span
                  className={
                    result.blob.size <= result.srcSize
                      ? 'text-[#059669] dark:text-[#10B981] font-semibold'
                      : 'text-amber-600 dark:text-amber-400 font-semibold'
                  }
                >
                  {percentSaved(result.srcSize, result.blob.size)}
                </span>{' '}
                · {formatDuration(result.ms)} {result.note ? `· ${result.note}` : ''}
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

          {result.warning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{result.warning}</span>
            </div>
          )}

          {result.previews && result.previews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {result.previews.map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt={`PDF sayfa ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-28 w-full rounded-lg border border-slate-200 bg-white object-contain dark:border-[#243450]"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
