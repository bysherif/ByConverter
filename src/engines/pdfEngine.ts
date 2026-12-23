import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfInfo {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  keywords: string;
}

export interface PdfCompressOptions {
  mode: 'light' | 'balanced' | 'strong' | 'custom';
  dpiScale: number; // e.g. 1.0 (~72dpi), 1.5 (~108dpi), 2.0 (~144dpi)
  jpegQuality: number; // 0.25 .. 0.92
  grayscale: boolean;
  stripMetadata: boolean;
}

export async function inspectPdf(file: File): Promise<PdfInfo> {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return {
    pageCount: doc.getPageCount(),
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
  };
}

export async function imagesToPdf(files: File[], marginPt = 24): Promise<Blob> {
  if (files.length === 0) throw new Error('En az bir görsel seçin.');
  const pdfDoc = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    let embedded;
    if (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
      embedded = await pdfDoc.embedPng(arrayBuffer);
    } else if (
      file.type === 'image/jpeg' ||
      file.type === 'image/jpg' ||
      /\.jpe?g$/i.test(file.name)
    ) {
      embedded = await pdfDoc.embedJpg(arrayBuffer);
    } else {
      const pngBytes = await convertFileToPngBytes(file);
      embedded = await pdfDoc.embedPng(pngBytes);
    }

    const pageW = 595.28; // A4 width pt
    const pageH = 841.89; // A4 height pt
    const availW = pageW - marginPt * 2;
    const availH = pageH - marginPt * 2;
    const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const out = await pdfDoc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

function convertFileToPngBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas oluşturulamadı.');
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(async (b) => {
          URL.revokeObjectURL(url);
          if (!b) return reject(new Error('PNG dönüştürme başarısız.'));
          resolve(new Uint8Array(await b.arrayBuffer()));
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Görsel okunamadı: ${file.name}`));
    };
    img.src = url;
  });
}

export async function mergePdfs(files: File[]): Promise<Blob> {
  if (files.length < 2) throw new Error('Birleştirmek için en az 2 PDF seçin.');
  const merged = await PDFDocument.create();
  for (const file of files) {
    const src = await PDFDocument.load(await file.arrayBuffer());
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    copied.forEach((p) => merged.addPage(p));
  }
  const out = await merged.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function rotatePdfPages(file: File, angle: 90 | 180 | 270): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  doc.getPages().forEach((page) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  });
  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function splitPdfToZip(file: File, rangeText?: string): Promise<{ blob: Blob; count: number }> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const total = src.getPageCount();
  const pages = parsePageRange(rangeText || `1-${total}`, total);
  if (pages.length === 0) throw new Error('Geçerli sayfa aralığı girin.');

  const zip = new JSZip();
  const baseName = file.name.replace(/\.pdf$/i, '');

  for (const pNum of pages) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(src, [pNum - 1]);
    single.addPage(copied);
    const bytes = await single.save({ useObjectStreams: true });
    zip.file(`${baseName}_sayfa_${pNum}.pdf`, bytes);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob: zipBlob, count: pages.length };
}

export async function extractKeepPagesPdf(
  file: File,
  rangeText: string
): Promise<{ blob: Blob; keptCount: number; totalCount: number }> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const total = src.getPageCount();
  const keepPages = parsePageRange(rangeText, total);
  if (keepPages.length === 0) throw new Error(`Geçerli sayfa aralığı girin (1-${total}).`);

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(
    src,
    keepPages.map((p) => p - 1)
  );
  copied.forEach((p) => outDoc.addPage(p));
  const out = await outDoc.save({ useObjectStreams: true });
  return {
    blob: new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' }),
    keptCount: keepPages.length,
    totalCount: total,
  };
}

/**
 * Real PDF Compressor:
 * - "light": Structural optimization with object streams (keeps selectable vector text sharp).
 * - "balanced" / "strong" / "custom": Re-renders pages using pdf.js into compressed JPEG streams
 *   with optional grayscale conversion for dramatic real size reduction on scanned/heavy PDFs.
 */
export async function compressPdf(
  file: File,
  options: PdfCompressOptions,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; pageCount: number; rasterized: boolean; largerThanSource: boolean }> {
  const rawBytes = await file.arrayBuffer();

  if (options.mode === 'light') {
    onProgress?.(40);
    const src = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
    if (options.stripMetadata) {
      src.setTitle('');
      src.setAuthor('');
      src.setSubject('');
      src.setKeywords([]);
      src.setCreator('');
      src.setProducer('ByConverter');
    }
    const out = await src.save({ useObjectStreams: true, addDefaultPage: false });
    const blob = new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
    onProgress?.(100);
    return {
      blob,
      pageCount: src.getPageCount(),
      rasterized: false,
      largerThanSource: blob.size >= file.size,
    };
  }

  let scale = options.dpiScale;
  let quality = options.jpegQuality;
  if (options.mode === 'balanced') {
    scale = 1.5; // ~108 DPI
    quality = 0.65;
  } else if (options.mode === 'strong') {
    scale = 1.1; // ~80 DPI
    quality = 0.45;
  }

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(rawBytes.slice(0)) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const outDoc = await PDFDocument.create();
  if (options.stripMetadata) {
    outDoc.setProducer('ByConverter');
    outDoc.setCreator('ByConverter');
  }

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale: Math.max(0.6, Math.min(2.5, scale)) });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(renderViewport.width));
    canvas.height = Math.max(1, Math.round(renderViewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas oluşturulamadı.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;

    if (options.grayscale) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
        d[i] = lum;
        d[i + 1] = lum;
        d[i + 2] = lum;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const jpgBlob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Sayfa ${p} sıkıştırılamadı.`))),
        'image/jpeg',
        Math.max(0.2, Math.min(0.92, quality))
      )
    );
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const embedded = await outDoc.embedJpg(jpgBytes);
    const newPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
    newPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });

    page.cleanup();
    onProgress?.(Math.round((p / pageCount) * 92));
  }

  await loadingTask.destroy();
  const outBytes = await outDoc.save({ useObjectStreams: true });
  const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  onProgress?.(100);

  return {
    blob,
    pageCount,
    rasterized: true,
    largerThanSource: blob.size >= file.size,
  };
}

/**
 * Extracts PDF pages to PNG or JPEG images packaged into a ZIP archive.
 */
export async function pdfToImagesZip(
  file: File,
  options: { format: 'png' | 'jpeg'; scale: number; rangeText?: string },
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; count: number; previews: string[] }> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: rawBytes });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const pages = parsePageRange(options.rangeText || `1-${total}`, total);
  if (pages.length === 0) throw new Error(`Geçerli sayfa aralığı girin (1-${total}).`);

  const zip = new JSZip();
  const baseName = file.name.replace(/\.pdf$/i, '');
  const previews: string[] = [];

  for (let i = 0; i < pages.length; i++) {
    const pNum = pages[i];
    const page = await pdf.getPage(pNum);
    const viewport = page.getViewport({ scale: Math.max(0.8, Math.min(3.0, options.scale)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = options.format === 'jpeg' ? 'jpg' : 'png';
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Görsel oluşturulamadı.'))), mime, 0.9)
    );
    zip.file(`${baseName}_sayfa_${String(pNum).padStart(2, '0')}.${ext}`, blob);

    if (previews.length < 4) {
      previews.push(URL.createObjectURL(blob));
    }

    page.cleanup();
    onProgress?.(Math.round(((i + 1) / pages.length) * 90));
  }

  await loadingTask.destroy();
  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  onProgress?.(100);
  return { blob: zipBlob, count: pages.length, previews };
}

/**
 * Stamps Turkish-character-safe angled watermark text on every PDF page using an embedded PNG canvas stamp.
 */
export async function watermarkPdf(
  file: File,
  text: string,
  opacity = 0.25,
  fontSize = 44
): Promise<Blob> {
  const cleanText = text.trim();
  if (!cleanText) throw new Error('Filigran metni girin.');

  const stampCanvas = document.createElement('canvas');
  stampCanvas.width = 900;
  stampCanvas.height = 900;
  const sctx = stampCanvas.getContext('2d')!;
  sctx.clearRect(0, 0, 900, 900);
  sctx.save();
  sctx.translate(450, 450);
  sctx.rotate(-Math.PI / 5);
  sctx.globalAlpha = Math.max(0.08, Math.min(0.85, opacity));
  sctx.fillStyle = '#1E293B';
  sctx.font = `700 ${Math.max(24, Math.min(96, fontSize * 1.6))}px "Plus Jakarta Sans", sans-serif`;
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText(cleanText, 0, 0);
  sctx.restore();

  const pngBlob = await new Promise<Blob>((resolve, reject) =>
    stampCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Filigran katmanı üretilemedi.'))), 'image/png')
  );
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  const doc = await PDFDocument.load(await file.arrayBuffer());
  const embeddedStamp = await doc.embedPng(pngBytes);

  doc.getPages().forEach((page) => {
    const { width, height } = page.getSize();
    const dim = Math.min(width, height) * 0.92;
    page.drawImage(embeddedStamp, {
      x: (width - dim) / 2,
      y: (height - dim) / 2,
      width: dim,
      height: dim,
    });
  });

  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function addPageNumbersToPdf(
  file: File,
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' = 'bottom-center'
): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, i) => {
    const label = `${i + 1} / ${total}`;
    const size = 10;
    const textW = font.widthOfTextAtSize(label, size);
    const { width } = page.getSize();
    let x = (width - textW) / 2;
    if (position === 'bottom-right') x = width - textW - 28;
    if (position === 'bottom-left') x = 28;
    page.drawText(label, {
      x,
      y: 18,
      size,
      font,
      color: rgb(0.32, 0.37, 0.45),
    });
  });

  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export async function editPdfMetadata(
  file: File,
  meta: { title: string; author: string; subject: string; keywords: string }
): Promise<Blob> {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(
    meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  doc.setProducer('ByConverter');
  doc.setCreator('ByConverter');
  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

function parsePageRange(input: string, maxPage: number): number[] {
  const result = new Set<number>();
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPage, parseInt(bStr, 10) || maxPage);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) result.add(i);
    } else {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= maxPage) result.add(n);
    }
  }
  return Array.from(result).sort((x, y) => x - y);
}

/**
 * Converts UTF-8 text (full Turkish character support: ç ğ ı İ ö ş ü) into a clean A4 PDF.
 */
export async function textToPdfTurkishSafe(text: string, title = 'ByConverter Belge'): Promise<Blob> {
  const safeText = text.trim();
  if (!safeText) throw new Error('PDF oluşturmak için metin girin veya bir TXT/HTML dosyası yükleyin.');

  const dpiScale = 2;
  const width = 595 * dpiScale;
  const height = 842 * dpiScale;
  const padX = 56 * dpiScale;
  const padY = 64 * dpiScale;
  const fontSize = 12.5 * dpiScale;
  const lineHeight = 19 * dpiScale;
  const maxWidth = width - padX * 2;

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = height;
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = `400 ${fontSize}px "Manrope", system-ui, sans-serif`;

  const lines: string[] = [];
  for (const paragraph of safeText.replace(/\r\n/g, '\n').split('\n')) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    const words = paragraph.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (mctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }

  const linesPerPage = Math.max(1, Math.floor((height - padY * 2 - 28 * dpiScale) / lineHeight));
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(title);

  for (let i = 0; i < lines.length; i += linesPerPage) {
    const chunk = lines.slice(i, i + linesPerPage);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    if (i === 0) {
      ctx.fillStyle = '#0B1120';
      ctx.font = `700 ${16 * dpiScale}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(title, padX, padY);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(padX, padY + 10 * dpiScale, maxWidth, 1 * dpiScale);
    }

    ctx.fillStyle = '#1E293B';
    ctx.font = `400 ${fontSize}px "Manrope", system-ui, sans-serif`;
    let y = padY + (i === 0 ? 36 * dpiScale : 10 * dpiScale);
    for (const line of chunk) {
      ctx.fillText(line, padX, y);
      y += lineHeight;
    }

    const pageIdx = Math.floor(i / linesPerPage) + 1;
    const totalPages = Math.ceil(lines.length / linesPerPage);
    ctx.fillStyle = '#64748B';
    ctx.font = `400 ${9.5 * dpiScale}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(`${pageIdx} / ${totalPages}`, width - padX, height - 28 * dpiScale);

    const pngBlob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Sayfa oluşturulamadı'))), 'image/png')
    );
    const img = await pdfDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }

  const out = await pdfDoc.save({ useObjectStreams: true });
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}
