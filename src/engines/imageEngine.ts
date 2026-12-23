export type OutputImageFormat = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';

export interface ImageConvertOptions {
  format: OutputImageFormat;
  quality: number; // 0.1 to 1.0
  width?: number;
  height?: number;
  keepAspect: boolean;
  rotate: 0 | 90 | 180 | 270;
  flipHorizontal: boolean;
  flipVertical: boolean;
  preserveTransparency: boolean;
  backgroundColor: string;
  watermarkText?: string;
  watermarkOpacity?: number;
  cropPercent?: number; // 0..40 inset crop from each edge
}

function loadImage(file: File): Promise<{ img: HTMLImageElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Görsel açılamadı / Failed to decode image: ${file.name}`));
    };
    img.src = url;
  });
}

function encodeBmp(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // bottom-up
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  let pos = 54;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      view.setUint8(pos++, data[i + 2]); // B
      view.setUint8(pos++, data[i + 1]); // G
      view.setUint8(pos++, data[i]); // R
    }
    const pad = rowSize - width * 3;
    for (let p = 0; p < pad; p++) {
      view.setUint8(pos++, 0);
    }
  }
  return new Blob([buffer], { type: 'image/bmp' });
}

function encodeIcoFromPng(pngBytes: Uint8Array, size: number): Blob {
  const wByte = size >= 256 ? 0 : size;
  const hByte = size >= 256 ? 0 : size;
  const buffer = new ArrayBuffer(6 + 16 + pngBytes.length);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // ICONDIR
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true); // type = icon
  view.setUint16(4, 1, true); // count = 1

  // ICONDIRENTRY
  view.setUint8(6, wByte);
  view.setUint8(7, hByte);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true);

  out.set(pngBytes, 22);
  return new Blob([buffer], { type: 'image/x-icon' });
}

export async function inspectImageFile(file: File): Promise<{ width: number; height: number; format: string }> {
  const { img, url } = await loadImage(file);
  try {
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      format: file.type || file.name.split('.').pop()?.toUpperCase() || 'IMAGE',
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function convertImage(
  file: File,
  options: ImageConvertOptions
): Promise<{ blob: Blob; width: number; height: number; mime: string }> {
  const { img, url } = await loadImage(file);
  try {
    const cropPct = Math.min(40, Math.max(0, options.cropPercent ?? 0)) / 100;
    const sx = Math.round(img.naturalWidth * cropPct);
    const sy = Math.round(img.naturalHeight * cropPct);
    const sw = Math.max(1, Math.round(img.naturalWidth * (1 - cropPct * 2)));
    const sh = Math.max(1, Math.round(img.naturalHeight * (1 - cropPct * 2)));

    let targetW = options.width && options.width > 0 ? Math.round(options.width) : sw;
    let targetH = options.height && options.height > 0 ? Math.round(options.height) : sh;

    if (options.keepAspect) {
      if (options.width && !options.height) {
        targetH = Math.max(1, Math.round((sh / sw) * targetW));
      } else if (options.height && !options.width) {
        targetW = Math.max(1, Math.round((sw / sh) * targetH));
      } else if (options.width && options.height) {
        const scale = Math.min(options.width / sw, options.height / sh);
        targetW = Math.max(1, Math.round(sw * scale));
        targetH = Math.max(1, Math.round(sh * scale));
      }
    }

    if (options.format === 'ico') {
      const icoSize = Math.min(256, Math.max(16, targetW));
      targetW = icoSize;
      targetH = icoSize;
    }

    const swapDims = options.rotate === 90 || options.rotate === 270;
    const canvasW = swapDims ? targetH : targetW;
    const canvasH = swapDims ? targetW : targetH;

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context oluşturulamadı.');

    const supportsAlpha = options.format === 'png' || options.format === 'webp' || options.format === 'ico';
    if (!options.preserveTransparency || !supportsAlpha) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    ctx.save();
    ctx.translate(canvasW / 2, canvasH / 2);
    ctx.rotate((options.rotate * Math.PI) / 180);
    ctx.scale(options.flipHorizontal ? -1 : 1, options.flipVertical ? -1 : 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();

    if (options.watermarkText && options.watermarkText.trim().length > 0) {
      const fontSize = Math.max(14, Math.round(Math.min(canvasW, canvasH) * 0.045));
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0.1, options.watermarkOpacity ?? 0.55));
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#000000';
      ctx.fillText(options.watermarkText.trim(), canvasW - fontSize * 0.8 + 1.5, canvasH - fontSize * 0.7 + 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(options.watermarkText.trim(), canvasW - fontSize * 0.8, canvasH - fontSize * 0.7);
      ctx.restore();
    }

    if (options.format === 'bmp') {
      const imgData = ctx.getImageData(0, 0, canvasW, canvasH);
      return { blob: encodeBmp(imgData), width: canvasW, height: canvasH, mime: 'image/bmp' };
    }

    if (options.format === 'ico') {
      const pngBlob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('ICO PNG encode failed'))), 'image/png')
      );
      const buf = new Uint8Array(await pngBlob.arrayBuffer());
      return { blob: encodeIcoFromPng(buf, canvasW), width: canvasW, height: canvasH, mime: 'image/x-icon' };
    }

    const mime = `image/${options.format}`;
    const q = Math.min(1, Math.max(0.1, options.quality));
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Format desteklenmedi: ${mime}`))),
        mime,
        options.format === 'png' ? undefined : q
      );
    });
    return { blob, width: canvasW, height: canvasH, mime };
  } finally {
    URL.revokeObjectURL(url);
  }
}
