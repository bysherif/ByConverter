import mammoth from 'mammoth';
import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface StyledRun {
  text: string;
  bold: boolean;
  italic: boolean;
}

interface DocBlock {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'table';
  runs?: StyledRun[];
  rows?: string[][];
}

function collectRuns(node: Node, bold = false, italic = false): StyledRun[] {
  const out: StyledRun[] = [];
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent || '';
      if (text) out.push({ text, bold, italic });
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') {
        out.push({ text: '\n', bold, italic });
      } else {
        out.push(
          ...collectRuns(
            el,
            bold || tag === 'strong' || tag === 'b',
            italic || tag === 'em' || tag === 'i'
          )
        );
      }
    }
  });
  return out;
}

function parseHtmlToBlocks(html: string): DocBlock[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: DocBlock[] = [];

  const walk = (container: Element) => {
    container.childNodes.forEach((node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        const runs = collectRuns(el);
        if (runs.some((r) => r.text.trim())) blocks.push({ kind: tag, runs });
      } else if (tag === 'p') {
        const runs = collectRuns(el);
        blocks.push({ kind: 'p', runs });
      } else if (tag === 'ul' || tag === 'ol') {
        const ordered = tag === 'ol';
        let idx = 1;
        Array.from(el.children).forEach((li) => {
          if (li.tagName.toLowerCase() === 'li') {
            const prefix = ordered ? `${idx++}. ` : '• ';
            blocks.push({
              kind: 'li',
              runs: [{ text: prefix, bold: true, italic: false }, ...collectRuns(li)],
            });
          }
        });
      } else if (tag === 'table') {
        const rows: string[][] = [];
        el.querySelectorAll('tr').forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td')).map((c) =>
            (c.textContent || '').trim().replace(/\s+/g, ' ')
          );
          if (cells.length > 0) rows.push(cells);
        });
        if (rows.length > 0) blocks.push({ kind: 'table', rows });
      } else if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'blockquote') {
        walk(el);
      }
    });
  };

  walk(doc.body);
  return blocks;
}

function wrapRuns(
  ctx: CanvasRenderingContext2D,
  runs: StyledRun[],
  maxWidth: number,
  fontSize: number,
  fontFamily: string
): StyledRun[][] {
  const lines: StyledRun[][] = [];
  let currentLine: StyledRun[] = [];
  let currentWidth = 0;

  const setFont = (bold: boolean, italic: boolean) => {
    const style = `${italic ? 'italic ' : ''}${bold ? '700' : '400'}`;
    ctx.font = `${style} ${fontSize}px ${fontFamily}`;
  };

  for (const run of runs) {
    const parts = run.text.split(/(\n|\s+)/);
    for (const part of parts) {
      if (part === '\n') {
        lines.push(currentLine);
        currentLine = [];
        currentWidth = 0;
        continue;
      }
      if (!part) continue;
      setFont(run.bold, run.italic);
      const w = ctx.measureText(part).width;
      const isSpace = /^\s+$/.test(part);
      if (currentWidth + w > maxWidth && currentLine.length > 0 && !isSpace) {
        lines.push(currentLine);
        currentLine = [{ text: part, bold: run.bold, italic: run.italic }];
        currentWidth = w;
      } else {
        if (currentLine.length === 0 && isSpace) continue;
        currentLine.push({ text: part, bold: run.bold, italic: run.italic });
        currentWidth += w;
      }
    }
  }
  if (currentLine.length > 0) lines.push(currentLine);
  return lines;
}

/**
 * Real Word (.docx) -> A4 multi-page PDF converter.
 * Uses mammoth to read OpenXML structure and high-DPI canvas pages into pdf-lib
 * so headings, bold/italic, lists, tables, and Turkish characters render cleanly.
 */
export async function docxToPdf(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; pageCount: number; blockCount: number; warnings: string[] }> {
  const ext = file.name.toLowerCase().split('.').pop();
  if (ext === 'doc') {
    throw new Error(
      'Eski ikili .doc formatı tarayıcıda desteklenmez. Dosyayı .docx olarak kaydedin veya Windows .NET 10 (LibreOffice) sürümünü kullanın.'
    );
  }

  onProgress?.(10);
  const arrayBuffer = await file.arrayBuffer();
  const res = await mammoth.convertToHtml({ arrayBuffer });
  const warnings = res.messages.map((m) => m.message).filter(Boolean);
  const blocks = parseHtmlToBlocks(res.value);

  if (blocks.length === 0) {
    throw new Error('Word belgesi içinde dönüştürülebilir metin bulunamadı.');
  }

  onProgress?.(30);

  const scale = 2;
  const pageW = 595.28;
  const pageH = 841.89;
  const cw = Math.round(pageW * scale);
  const ch = Math.round(pageH * scale);
  const padX = 52 * scale;
  const padTop = 52 * scale;
  const padBottom = 50 * scale;
  const contentW = cw - padX * 2;
  const fontFamily = '"Manrope", "Plus Jakarta Sans", system-ui, sans-serif';

  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cw, ch);
    ctx.textBaseline = 'top';
    return { c, ctx };
  };

  const pages: HTMLCanvasElement[] = [];
  let { c: curCanvas, ctx: curCtx } = makeCanvas();
  pages.push(curCanvas);
  let y = padTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > ch - padBottom) {
      const next = makeCanvas();
      curCanvas = next.c;
      curCtx = next.ctx;
      pages.push(curCanvas);
      y = padTop;
    }
  };

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx];

    if (block.kind === 'table' && block.rows) {
      const cols = Math.max(...block.rows.map((r) => r.length), 1);
      const colW = contentW / cols;
      const cellFont = 9.5 * scale;
      const rowH = 22 * scale;

      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        ensureSpace(rowH + 4 * scale);
        const row = block.rows[rIdx];
        const isHeader = rIdx === 0;
        curCtx.fillStyle = isHeader ? '#F1F5F9' : '#FFFFFF';
        curCtx.fillRect(padX, y, contentW, rowH);
        curCtx.strokeStyle = '#CBD5E1';
        curCtx.lineWidth = 0.9 * scale;
        curCtx.strokeRect(padX, y, contentW, rowH);

        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const x = padX + cIdx * colW;
          if (cIdx > 0) {
            curCtx.beginPath();
            curCtx.moveTo(x, y);
            curCtx.lineTo(x, y + rowH);
            curCtx.stroke();
          }
          const cellText = row[cIdx] || '';
          curCtx.fillStyle = '#0F172A';
          curCtx.font = `${isHeader ? 700 : 400} ${cellFont}px ${fontFamily}`;
          const maxCellW = colW - 10 * scale;
          let drawTxt = cellText;
          while (drawTxt.length > 1 && curCtx.measureText(drawTxt).width > maxCellW) {
            drawTxt = drawTxt.slice(0, -2) + '…';
          }
          curCtx.fillText(drawTxt, x + 5 * scale, y + 5.5 * scale);
        }
        y += rowH;
      }
      y += 12 * scale;
      continue;
    }

    const fontSize =
      block.kind === 'h1'
        ? 19 * scale
        : block.kind === 'h2'
          ? 14.5 * scale
          : block.kind === 'h3'
            ? 12 * scale
            : 10.5 * scale;
    const lineHeight = fontSize * 1.48;
    const indent = block.kind === 'li' ? 14 * scale : 0;
    const gapAfter =
      block.kind === 'h1'
        ? 10 * scale
        : block.kind === 'h2' || block.kind === 'h3'
          ? 7 * scale
          : block.kind === 'li'
            ? 4 * scale
            : 8 * scale;

    if (block.kind === 'h1' && bIdx > 0) y += 8 * scale;
    if (block.kind === 'h2' && bIdx > 0) y += 6 * scale;

    const runs = (block.runs || []).map((r) => ({
      ...r,
      bold: r.bold || block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3',
    }));

    if (runs.every((r) => !r.text.trim())) {
      y += lineHeight * 0.55;
      continue;
    }

    const lines = wrapRuns(curCtx, runs, contentW - indent, fontSize, fontFamily);
    for (const line of lines) {
      ensureSpace(lineHeight);
      let x = padX + indent;
      for (const seg of line) {
        const style = `${seg.italic ? 'italic ' : ''}${seg.bold ? '700' : '400'}`;
        curCtx.font = `${style} ${fontSize}px ${fontFamily}`;
        curCtx.fillStyle = block.kind === 'h1' || block.kind === 'h2' ? '#0B1120' : '#1E293B';
        curCtx.fillText(seg.text, x, y);
        x += curCtx.measureText(seg.text).width;
      }
      y += lineHeight;
    }
    y += gapAfter;
    onProgress?.(30 + Math.round(((bIdx + 1) / blocks.length) * 40));
  }

  // Embed pages into pdf-lib
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(file.name.replace(/\.docx$/i, ''));
  pdfDoc.setProducer('ByConverter');
  pdfDoc.setCreator('ByConverter');

  const totalPages = pages.length;
  for (let i = 0; i < totalPages; i++) {
    const canvas = pages[i];
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#64748B';
    ctx.font = `400 ${9 * scale}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${i + 1} / ${totalPages}`, cw - padX, ch - 22 * scale);

    const jpgBlob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PDF sayfası oluşturulamadı.'))), 'image/jpeg', 0.9)
    );
    const embedded = await pdfDoc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
    onProgress?.(70 + Math.round(((i + 1) / totalPages) * 28));
  }

  const outBytes = await pdfDoc.save({ useObjectStreams: true });
  onProgress?.(100);
  return {
    blob: new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
    pageCount: totalPages,
    blockCount: blocks.length,
    warnings,
  };
}

interface TextItemLike {
  str: string;
  transform: number[];
  height?: number;
}

/**
 * Real PDF -> Microsoft Word (.docx) converter.
 * Extracts text content per page using pdf.js, groups glyphs into lines & paragraphs
 * by Y baseline, detects headings via relative font size, and writes valid OpenXML .docx.
 */
export async function pdfToDocx(
  file: File,
  options: { preservePageBreaks?: boolean; fontFamily?: string } = {},
  onProgress?: (pct: number) => void
): Promise<{
  blob: Blob;
  pageCount: number;
  extractedChars: number;
  isLikelyScanned: boolean;
}> {
  const preserveBreaks = options.preservePageBreaks ?? true;
  const fontFamily = options.fontFamily || 'Calibri';

  onProgress?.(10);
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: rawBytes });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const paragraphs: Paragraph[] = [];
  let extractedChars = 0;

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rawItems = (content.items as unknown as TextItemLike[]).filter(
      (it) => typeof it.str === 'string' && it.str.length > 0
    );

    // Group items into horizontal lines using transform[5] (Y coordinate)
    const lines: Array<{ y: number; avgSize: number; parts: Array<{ x: number; text: string; size: number }> }> = [];
    for (const item of rawItems) {
      const x = item.transform?.[4] ?? 0;
      const y = item.transform?.[5] ?? 0;
      const size = Math.abs(item.height || item.transform?.[0] || 11);
      const existing = lines.find((ln) => Math.abs(ln.y - y) <= Math.max(3, size * 0.45));
      if (existing) {
        existing.parts.push({ x, text: item.str, size });
        existing.avgSize =
          existing.parts.reduce((s, pt) => s + pt.size, 0) / existing.parts.length;
      } else {
        lines.push({ y, avgSize: size, parts: [{ x, text: item.str, size }] });
      }
    }

    // Sort top-to-bottom (higher Y first in PDF coordinates)
    lines.sort((a, b) => b.y - a.y);

    // Estimate median body font size on page for heading detection
    const sizes = lines.map((l) => l.avgSize).sort((a, b) => a - b);
    const medianSize = sizes.length > 0 ? sizes[Math.floor(sizes.length / 2)] : 11;

    let prevY: number | null = null;
    for (const line of lines) {
      line.parts.sort((a, b) => a.x - b.x);
      const text = line.parts
        .map((pt) => pt.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!text) continue;
      extractedChars += text.length;

      // Insert spacing when there is a large vertical gap between lines
      if (prevY !== null && prevY - line.y > Math.max(20, medianSize * 2.2)) {
        paragraphs.push(new Paragraph({ text: '' }));
      }
      prevY = line.y;

      const isH1 = medianSize > 0 && line.avgSize >= medianSize * 1.45 && text.length < 120;
      const isH2 = !isH1 && medianSize > 0 && line.avgSize >= medianSize * 1.2 && text.length < 120;

      if (isH1) {
        paragraphs.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 120 },
            children: [
              new TextRun({
                text,
                font: fontFamily,
                bold: true,
                size: 32,
              }),
            ],
          })
        );
      } else if (isH2) {
        paragraphs.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 80 },
            children: [
              new TextRun({
                text,
                font: fontFamily,
                bold: true,
                size: 26,
              }),
            ],
          })
        );
      } else {
        paragraphs.push(
          new Paragraph({
            spacing: { after: 90 },
            children: [
              new TextRun({
                text,
                font: fontFamily,
                size: 22,
              }),
            ],
          })
        );
      }
    }

    if (preserveBreaks && p < pageCount) {
      paragraphs.push(new Paragraph({ children: [new PageBreak()] }));
    }

    page.cleanup();
    onProgress?.(10 + Math.round((p / pageCount) * 78));
  }

  await loadingTask.destroy();

  const isLikelyScanned = extractedChars < 20;
  if (paragraphs.length === 0) {
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'Bu PDF belgesinde seçilebilir metin bulunamadı (taranmış görsel PDF olabilir). Türkçe OCR için Windows .NET 10 sürümündeki Tesseract OCR modülünü kullanın.',
            font: fontFamily,
            italics: true,
            size: 22,
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: 'ByConverter',
    title: file.name.replace(/\.pdf$/i, ''),
    sections: [{ children: paragraphs }],
  });

  const blob = await Packer.toBlob(doc);
  onProgress?.(100);

  return {
    blob,
    pageCount,
    extractedChars,
    isLikelyScanned,
  };
}
