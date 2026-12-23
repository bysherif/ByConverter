import JSZip from 'jszip';

export interface VideoMetadata {
  width: number;
  height: number;
  duration: number;
  aspectRatio: string;
  fileSize: number;
  mimeType: string;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function openVideo(file: File): Promise<{ video: HTMLVideoElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.onloadedmetadata = () => resolve({ video, url });
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Bu video codec/konteyneri tarayıcı tarafından çözülemedi. Masaüstü sürümü FFmpeg kullanır.'));
    };
    video.src = url;
  });
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const target = Math.max(0, Math.min(video.duration || 0, timeSec));
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onErr);
      resolve();
    };
    const onErr = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onErr);
      reject(new Error('Video karesine ulaşılamadı.'));
    };
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onErr);
    video.currentTime = target;
  });
}

export async function inspectVideoFile(file: File): Promise<VideoMetadata> {
  const { video, url } = await openVideo(file);
  try {
    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    const div = w && h ? gcd(w, h) : 1;
    return {
      width: w,
      height: h,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      aspectRatio: w && h ? `${w / div}:${h / div}` : '—',
      fileSize: file.size,
      mimeType: file.type || 'video/*',
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFrame(
  file: File,
  timeSec: number,
  format: 'png' | 'jpeg' | 'webp' = 'png',
  quality = 0.92
): Promise<Blob> {
  const { video, url } = await openVideo(file);
  try {
    await seekVideo(video, timeSec);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const mime = `image/${format}`;
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Kare çıkarılamadı.'))), mime, quality)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFramesZip(
  file: File,
  frameCount: number,
  format: 'png' | 'jpeg' | 'webp' = 'png'
): Promise<Blob> {
  const { video, url } = await openVideo(file);
  try {
    const count = Math.max(2, Math.min(20, frameCount));
    const zip = new JSZip();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext('2d')!;
    const duration = Math.max(0.2, video.duration || 1);

    for (let i = 0; i < count; i++) {
      const t = (duration * i) / Math.max(1, count - 1);
      await seekVideo(video, Math.min(t, Math.max(0, duration - 0.05)));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Kare yazılamadı.'))), `image/${format}`, 0.9)
      );
      zip.file(`kare_${String(i + 1).padStart(2, '0')}.${format === 'jpeg' ? 'jpg' : format}`, blob);
    }

    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ============================================================================
 * Pure TypeScript Animated GIF89a Encoder (3-3-2 RGB Quantized + LZW)
 * Produces real, valid, browser-playable animated .gif files without servers
 * ============================================================================ */

function buildRgb332Palette(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const r = ((i >> 5) & 0x07) * 36;
    const g = ((i >> 2) & 0x07) * 36;
    const b = (i & 0x03) * 85;
    pal[i * 3] = Math.min(255, r);
    pal[i * 3 + 1] = Math.min(255, g);
    pal[i * 3 + 2] = Math.min(255, b);
  }
  return pal;
}

function quantizeRgbaToIndices(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    const r = rgba[p] >> 5;
    const g = rgba[p + 1] >> 5;
    const b = rgba[p + 2] >> 6;
    out[i] = (r << 5) | (g << 2) | b;
  }
  return out;
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  const dict = new Map<number, number>();

  const outBytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emitCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  emitCode(clearCode);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const hit = dict.get(key);
    if (hit !== undefined) {
      prefix = hit;
    } else {
      emitCode(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode === (1 << codeSize) + 1 && codeSize < 12) {
          codeSize++;
        }
      } else {
        emitCode(clearCode);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emitCode(prefix);
  emitCode(eoiCode);
  if (bitCount > 0) outBytes.push(bitBuf & 0xff);
  return outBytes;
}

export async function encodeAnimatedGif(
  frames: ImageData[],
  delayMs = 200
): Promise<Blob> {
  if (frames.length === 0) throw new Error('GIF oluşturmak için en az 1 kare gerekli.');
  const width = frames[0].width;
  const height = frames[0].height;
  const bytes: number[] = [];
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header GIF89a
  pushStr('GIF89a');
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7, 0x00, 0x00); // Global color table flag (256 colors), bg=0, aspect=0
  const pal = buildRgb332Palette();
  for (let i = 0; i < pal.length; i++) bytes.push(pal[i]);

  // NETSCAPE2.0 loop forever
  bytes.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  const delayCs = Math.max(2, Math.round(delayMs / 10));

  for (const frame of frames) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    pushU16(delayCs);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00);

    // Image Data
    const indices = quantizeRgbaToIndices(frame.data, width, height);
    const lzw = lzwEncode(indices, 8);
    bytes.push(8); // min code size
    for (let i = 0; i < lzw.length; i += 255) {
      const chunk = lzw.slice(i, i + 255);
      bytes.push(chunk.length);
      for (const b of chunk) bytes.push(b);
    }
    bytes.push(0x00); // block terminator
  }

  bytes.push(0x3b); // Trailer
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

export async function imagesToAnimatedGif(
  files: File[],
  width = 480,
  delayMs = 400
): Promise<Blob> {
  if (files.length === 0) throw new Error('En az bir görsel seçin.');
  const load = (file: File) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Görsel okunamadı: ${file.name}`));
      };
      img.src = url;
    });

  const first = await load(files[0]);
  const targetW = Math.max(64, Math.min(800, width));
  const targetH = Math.max(64, Math.round((first.naturalHeight / first.naturalWidth) * targetW));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d')!;

  const frames: ImageData[] = [];
  for (let i = 0; i < files.length; i++) {
    const img = i === 0 ? first : await load(files[i]);
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(0, 0, targetW, targetH);
    const scale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
    frames.push(ctx.getImageData(0, 0, targetW, targetH));
  }

  return encodeAnimatedGif(frames, delayMs);
}

export async function videoToAnimatedGif(
  file: File,
  options: { startSec: number; durationSec: number; fps: number; width: number },
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const { video, url } = await openVideo(file);
  try {
    const fps = Math.max(2, Math.min(10, options.fps));
    const maxDur = Math.max(0.5, (video.duration || 3) - options.startSec);
    const dur = Math.max(0.5, Math.min(8, Math.min(options.durationSec, maxDur)));
    const totalFrames = Math.max(2, Math.min(40, Math.round(dur * fps)));

    const vw = video.videoWidth || 480;
    const vh = video.videoHeight || 270;
    const targetW = Math.max(120, Math.min(640, options.width));
    const targetH = Math.max(80, Math.round((vh / vw) * targetW));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d')!;

    const frames: ImageData[] = [];
    for (let i = 0; i < totalFrames; i++) {
      const t = options.startSec + (i / totalFrames) * dur;
      await seekVideo(video, t);
      ctx.drawImage(video, 0, 0, targetW, targetH);
      frames.push(ctx.getImageData(0, 0, targetW, targetH));
      onProgress?.(Math.round(((i + 1) / totalFrames) * 90));
    }
    const blob = await encodeAnimatedGif(frames, Math.round(1000 / fps));
    onProgress?.(100);
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
